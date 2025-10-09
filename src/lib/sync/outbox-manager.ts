import { db, OutboxItem } from '@/lib/db/dexie';
import { syncManager } from './sync-manager';

const MAX_BATCH_SIZE = 10;
const QUEUE_INTERVAL_MS = 5000;
const RETRY_INTERVAL_MS = 60000;
const COMPLETED_RETENTION_DAYS = 7;

export class OutboxManager {
  private isOnline: boolean = typeof window !== 'undefined' ? navigator.onLine : true;
  private isProcessing = false;
  private retryTimer: NodeJS.Timeout | null = null;
  private pushWorkerTimer: NodeJS.Timeout | null = null;
  private currentUserId: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
    }
  }

  setUserId(userId: string) {
    this.currentUserId = userId;
  }

  clearUserId() {
    this.currentUserId = null;
  }

  private handleOnline = () => {
    console.log('[outbox] Connection restored');
    this.isOnline = true;
    this.startPushWorker();
  };

  private handleOffline = () => {
    console.log('[outbox] Connection lost');
    this.isOnline = false;
    this.stopPushWorker();
  };

  private startPushWorker() {
    if (this.pushWorkerTimer) {
      clearInterval(this.pushWorkerTimer);
    }

    void this.processQueue();

    this.pushWorkerTimer = setInterval(() => {
      if (this.isOnline && !this.isProcessing) {
        void this.processQueue();
      }
    }, QUEUE_INTERVAL_MS);
  }

  private stopPushWorker() {
    if (this.pushWorkerTimer) {
      clearInterval(this.pushWorkerTimer);
      this.pushWorkerTimer = null;
    }
  }

  async enqueueChange(
    operation: 'create' | 'update' | 'delete',
    tableName: string,
    recordId: string,
    payload: unknown
  ): Promise<void> {
    if (!this.currentUserId) {
      console.error('[outbox] Cannot enqueue change: no user ID set');
      return;
    }

    await db.addToOutbox(operation, tableName, recordId, payload, this.currentUserId);
    console.log(`[outbox] Enqueued ${operation} for ${tableName}:${recordId}`);

    if (this.isOnline) {
      void this.processQueue();
    }
  }

  async processQueue(): Promise<void> {
    if (this.isProcessing || !this.isOnline || !this.currentUserId) {
      return;
    }

    this.isProcessing = true;
    console.log('[outbox] Processing queue');

    try {
      const allPending = await db.getPendingOutboxItems(this.currentUserId);
      const batch = allPending.slice(0, MAX_BATCH_SIZE);

      if (batch.length === 0) {
        console.log('[outbox] No pending items');
        return;
      }

      console.log(`[outbox] Processing ${batch.length} item(s)`);

      for (const item of batch) {
        try {
          await db.updateOutboxItemStatus(item.id, 'processing');

          const success = await this.pushToServer(item);

          if (success) {
            await db.updateOutboxItemStatus(item.id, 'completed');
            console.log(`[outbox] Successfully pushed ${item.operation} for ${item.table_name}:${item.record_id}`);
            
            // Emit event for UI to refresh
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('outbox:processed'));
            }
          } else {
            await db.incrementOutboxItemRetry(item.id);
            await db.updateOutboxItemStatus(item.id, 'pending');
            console.warn(`[outbox] Failed to push ${item.operation} for ${item.table_name}:${item.record_id}, will retry`);
          }
        } catch (error) {
          console.error(`[outbox] Error processing item ${item.id}:`, error);
          await db.updateOutboxItemStatus(
            item.id,
            'failed',
            error instanceof Error ? error.message : 'Unknown error'
          );
        }
      }

      await this.cleanupCompletedItems();
    } catch (error) {
      console.error('[outbox] Error processing queue:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  private async pushToServer(item: OutboxItem): Promise<boolean> {
    try {
      const syncMgr = syncManager();
      const accessToken = syncMgr.getAccessToken();
      const tenantId = syncMgr.getTenantId();

      if (!accessToken) {
        console.error('[outbox] Cannot push: missing access token');
        return false;
      }

      if (!tenantId) {
        console.error('[outbox] Cannot push: missing tenant ID');
        return false;
      }

      console.log('[outbox] Pushing change', {
        table: item.table_name,
        operation: item.operation,
        recordId: item.record_id,
        tenantId
      });

      const response = await fetch('/api/sync', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          tenantId,
          tableName: item.table_name,
          changes: [{
            operation: item.operation === 'create' ? 'upsert' : item.operation,
            payload: item.payload
          }]
        })
      });

      if (!response.ok) {
        let errorPayload: unknown;
        let errorMessage: string = 'Unknown server error';

        try {
          const errorData = await response.clone().json();
          errorPayload = errorData;
          
          // Extract the error message if it exists
          if (errorData && typeof errorData === 'object' && 'error' in errorData) {
            errorMessage = String(errorData.error);
          } else if (errorData && typeof errorData === 'string') {
            errorMessage = errorData;
          }
        } catch {
          try {
            const rawText = await response.text();
            errorPayload = rawText || '(empty response body)';
            errorMessage = rawText || 'Server returned empty response';
          } catch (bodyReadError) {
            console.error('[outbox] Failed to read error response body:', bodyReadError);
            errorPayload = '(failed to read error body)';
            errorMessage = 'Failed to read error response';
          }
        }

        console.error('[outbox] Server error:', errorMessage);
        console.error('[outbox] Server error payload:', errorPayload);
        console.error('[outbox] Server status code:', response.status);
        console.error('[outbox] Server status text:', response.statusText);
        return false;
      }

      const result = await response.json();
      console.log('[outbox] Server response', result);

      if (Array.isArray(result?.data) && result.data.length > 0) {
        return Boolean(result.data[0]?.success);
      }

      return Boolean(result?.success);
    } catch (error) {
      console.error('[outbox] Error pushing to server:', error);
      return false;
    }
  }

  private async cleanupCompletedItems(): Promise<void> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - COMPLETED_RETENTION_DAYS);
    const cutoffIso = cutoff.toISOString();

    await db.outbox
      .filter(item => item.status === 'completed' && item.client_timestamp < cutoffIso)
      .delete();
  }

  async retryFailedItems(): Promise<void> {
    if (!this.currentUserId) {
      return;
    }

    const failedItems = await db.outbox
      .filter(item => item.user_id === this.currentUserId && item.status === 'failed')
      .toArray();

    for (const item of failedItems) {
      const backoffMs = Math.min(1000 * Math.pow(2, item.retry_count), 30000);

      if (item.last_retry_at) {
        const lastAttempt = new Date(item.last_retry_at).getTime();
        const now = Date.now();

        if (now - lastAttempt < backoffMs) {
          continue;
        }
      }

      await db.incrementOutboxItemRetry(item.id);
      await db.updateOutboxItemStatus(item.id, 'pending');
      console.log(`[outbox] Retrying failed item ${item.id} (attempt ${item.retry_count + 1})`);
    }

    if (failedItems.length > 0) {
      void this.processQueue();
    }
  }

  async getPendingCount(): Promise<number> {
    if (!this.currentUserId) {
      return 0;
    }

    return db.outbox
      .filter(item => item.user_id === this.currentUserId && item.status === 'pending')
      .count();
  }

  async initialize(): Promise<void> {
    if (this.isOnline) {
      this.startPushWorker();
    }

    if (this.retryTimer) {
      clearInterval(this.retryTimer);
    }

    this.retryTimer = setInterval(() => {
      void this.retryFailedItems();
    }, RETRY_INTERVAL_MS);

    console.log('[outbox] Manager initialized');
  }

  destroy(): void {
    this.stopPushWorker();

    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }

    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
    }

    console.log('[outbox] Manager destroyed');
  }
}

export const outboxManager = new OutboxManager();
