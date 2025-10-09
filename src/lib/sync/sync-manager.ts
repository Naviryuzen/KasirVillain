import { db } from '@/lib/db/dexie';
import { supabaseClient, createSupabaseClientWithAuth } from '@/lib/db/supabase';
import { AppliedChange, Device } from '@/types';

export class SyncManager {
  private accessToken: string | null = null;
  private tenantId: string | null = null;
  private isOnline: boolean = typeof window !== 'undefined' ? navigator.onLine : true;
  private syncInProgress: boolean = false;
  private eventListenersAdded: boolean = false;

  constructor() {
    // Only add event listeners on the client side
    if (typeof window !== 'undefined' && !this.eventListenersAdded) {
      this.isOnline = navigator.onLine;
      
      // Listen for online/offline events
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
      
      this.eventListenersAdded = true;
    }
  }

  private handleOnline = () => {
    this.isOnline = true;
    this.attemptSync();
  };

  private handleOffline = () => {
    this.isOnline = false;
  };

  // Set authentication context
  setAuthContext(accessToken: string, tenantId: string) {
    this.accessToken = accessToken;
    this.tenantId = tenantId;
  }

  // Clear authentication context
  clearAuthContext() {
    this.accessToken = null;
    this.tenantId = null;
  }

  // Attempt to sync if online and authenticated
  async attemptSync(): Promise<boolean> {
    if (!this.isOnline) {
      console.warn('⚠️ Device is offline. Cannot sync with Supabase.');
      return false;
    }
    
    if (!this.accessToken) {
      console.warn('⚠️ No access token available. Please sign in again.');
      return false;
    }
    
    if (!this.tenantId) {
      console.warn('⚠️ No tenant ID available. Please complete role selection.');
      console.log('🔍 Debug - Available info:', {
        hasAccessToken: !!this.accessToken,
        accessTokenLength: this.accessToken?.length,
        tenantId: this.tenantId
      });
      return false;
    }
    
    if (this.syncInProgress) {
      console.warn('⚠️ Sync already in progress. Please wait for it to complete.');
      return false;
    }

    // Check if Supabase is configured
    const supabase = createSupabaseClientWithAuth(this.accessToken);
    if (!supabase) {
      console.error('❌ Supabase client not available. Check your environment variables:');
      console.error('   - NEXT_PUBLIC_SUPABASE_URL: ' +
        (process.env.NEXT_PUBLIC_SUPABASE_URL ? '✓ Set' : '✗ Missing'));
      console.error('   - NEXT_PUBLIC_SUPABASE_ANON_KEY: ' +
        (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? '✓ Set' : '✗ Missing'));
      console.error('   - SUPABASE_SERVICE_ROLE_KEY: ' +
        (process.env.SUPABASE_SERVICE_ROLE_KEY ? '✓ Set' : '✗ Missing'));
      console.error('   Visit /env-test to check your environment variables.');
      return false;
    }

    try {
      this.syncInProgress = true;
      console.log('🔄 Starting sync process...');
      
      // Debug: Log the access token length (not the token itself)
      console.log('🔑 Access token length:', this.accessToken.length);
      
      await this.performSync();
      console.log('✅ Sync completed successfully');
      
      // Emit sync complete event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sync:complete'));
      }
      
      return true;
    } catch (error) {
      console.error('❌ Sync failed:', error);
      if (error instanceof Error && error.message) {
        console.error('   Error details: ' + error.message);
      }
      return false;
    } finally {
      this.syncInProgress = false;
    }
  }

  // Perform full sync: pull changes first, then push local changes
  private async performSync(): Promise<void> {
    if (!this.accessToken || !this.tenantId) {
      throw new Error('Not authenticated - missing access token or tenant ID');
    }

    const supabase = createSupabaseClientWithAuth(this.accessToken);
    
    if (!supabase) {
      throw new Error('Supabase client not available - check environment variables');
    }
    
    try {
      // Get current device info
      const device = await db.getCurrentDevice();
      const lastServerSeq = await db.getLastServerSeq();
      
      console.log(`🔄 Syncing for tenant ${this.tenantId}, device ${device.device_id}, last server seq: ${lastServerSeq}`);

      // 1. Pull changes from server
      console.log('📥 Pulling changes from server...');
      await this.pullChanges(supabase, lastServerSeq);
      console.log('✅ Pull completed');
      
      // 2. Push local changes to server
      console.log('📤 Pushing local changes to server...');
      await this.pushChanges(supabase);
      console.log('✅ Push completed');
    } catch (error) {
      console.error('❌ Error during sync:', error);
      throw error;
    }
  }

  // Pull changes from server since last sync
  private async pullChanges(supabase: any, lastServerSeq: number): Promise<void> {
    if (!this.tenantId) return;

    try {
      // Debug: Log auth status
      console.log('🔑 Auth status before API call:', {
        hasAccessToken: !!this.accessToken,
        tenantId: this.tenantId,
        lastServerSeq
      });

      // Use custom API route instead of direct Supabase call
      const response = await fetch('/api/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.accessToken}`
        },
        body: JSON.stringify({
          tenantId: this.tenantId,
          lastServerSeq
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('❌ Sync API error:', errorData);
        
        if (errorData.error.includes('function get_changes_since does not exist')) {
          throw new Error('Database schema not applied. Please run the SQL schema in Supabase.');
        }
        
        throw new Error(`Failed to pull changes: ${errorData.error}`);
      }

      const { data: changes } = await response.json();

      if (!changes || changes.length === 0) {
        console.log('No changes to pull from server');
        return;
      }

      console.log(`Pulling ${changes.length} changes from server`);

      // Group changes by table for more efficient processing
      const changesByTable: { [key: string]: any[] } = {};
      
      for (const change of changes) {
        const { table_name, data: record } = change;
        
        if (!changesByTable[table_name]) {
          changesByTable[table_name] = [];
        }
        
        changesByTable[table_name].push(record);
      }
      
      // Process changes for each table
      for (const [tableName, records] of Object.entries(changesByTable)) {
        console.log(`📋 Processing ${records.length} changes for table: ${tableName}`);
        
        for (const record of records) {
          try {
            // Check if record already exists
            const table = this.getTable(tableName);
            if (!table) {
              console.error(`❌ Unknown table: ${tableName}`);
              continue;
            }
            
            // Special handling for app_settings table which uses tenant_id as primary key
            const key = tableName === 'app_settings' ? record.tenant_id : record.id;
            const existingRecord = await table.get(key);
            
            // Check if record is deleted on server
            if (record.is_deleted) {
              if (existingRecord && !(existingRecord as any).is_deleted) {
                // Record exists locally but is deleted on server
                // Soft delete locally
                await table.update(key, {
                  is_deleted: true,
                  deleted_at: record.deleted_at || new Date().toISOString(),
                  updated_at: record.updated_at || new Date().toISOString()
                });
                console.log(`🗑️ Soft deleted ${tableName}:${key} from server change`);
              } else if (!existingRecord) {
                // Record doesn't exist locally but is deleted on server
                // Add it as deleted to maintain consistency
                await table.add({
                  ...record,
                  is_deleted: true,
                  deleted_at: record.deleted_at || new Date().toISOString()
                });
                console.log(`➕ Added deleted ${tableName}:${key} from server change`);
              } else {
                console.log(`⏭️ Skipped already deleted ${tableName}:${key}`);
              }
            } else {
              // Record is not deleted on server
              if (existingRecord) {
                // Update existing record if server version is newer
                if (!existingRecord.updated_at ||
                    new Date(record.updated_at) > new Date(existingRecord.updated_at)) {
                  await table.update(key, {
                    ...record,
                    is_deleted: false // Ensure it's not marked as deleted
                  });
                  console.log(`📝 Updated ${tableName}:${key}`);
                } else {
                  console.log(`⏭️ Skipped ${tableName}:${key} (local version is newer)`);
                }
              } else {
                // Add new record with error handling
                try {
                  await table.add({
                    ...record,
                    is_deleted: false // Ensure it's not marked as deleted
                  });
                  console.log(`➕ Added ${tableName}:${key}`);
                } catch (addError) {
                  // Check if it's a "key already exists" error
                  if (addError instanceof Error && addError.message.includes('Key already exists')) {
                    console.log(`⚠️ Record ${tableName}:${key} already exists, updating instead`);
                    await table.update(key, {
                      ...record,
                      is_deleted: false // Ensure it's not marked as deleted
                    });
                    console.log(`📝 Updated existing ${tableName}:${key}`);
                  } else {
                    console.error(`❌ Error adding ${tableName}:${key}:`, addError);
                    throw addError;
                  }
                }
              }
            }
          } catch (recordError) {
            console.error(`❌ Error processing record ${record.id} in table ${tableName}:`, recordError);
          }
        }
      }
      
      // Update the last server sequence (using current timestamp as a proxy)
      await db.updateLastServerSeq(Date.now());
      console.log(`Updated last server sequence to ${Date.now()}`);
    } catch (error) {
      console.error('Error during pull changes:', error);
      throw error;
    }
  }

  // Get table by name
  private getTable(tableName: string) {
    switch (tableName) {
      case 'products':
        return db.products;
      case 'services':
        return db.services;
      case 'customers':
        return db.customers;
      case 'transactions':
        return db.transactions;
      case 'transaction_items':
        return db.transactionItems;
      case 'payments':
        return db.payments;
      case 'stock_movements':
        return db.stockMovements;
      case 'devices':
        return db.devices;
      case 'app_settings':
        return db.appSettings;
      default:
        return null;
    }
  }

  // Apply a single change to a table
  private async applyChange(table: any, operation: 'upsert' | 'delete', data: any, tableName?: string): Promise<void> {
    // Special handling for app_settings table which uses tenant_id as primary key
    const key = tableName === 'app_settings' ? data.tenant_id : data.id;
    
    if (operation === 'delete') {
      // Check if record exists locally
      const existing = await table.get(key);
      
      if (existing) {
        // Soft delete locally
        await table.update(key, {
          is_deleted: true,
          deleted_at: data.deleted_at || new Date().toISOString(),
          updated_at: data.updated_at || new Date().toISOString(),
          server_seq: data.server_seq
        });
        console.log(`🗑️ Soft deleted ${tableName}:${key}`);
      } else {
        // Record doesn't exist locally, but is deleted on server
        // Add it as deleted to maintain consistency
        await table.add({
          ...data,
          is_deleted: true,
          deleted_at: data.deleted_at || new Date().toISOString()
        });
        console.log(`➕ Added deleted ${tableName}:${key}`);
      }
    } else {
      // Upsert
      const existing = await table.get(key);
      if (existing) {
        await table.update(key, {
          ...data,
          is_deleted: data.is_deleted || false,
          updated_at: data.updated_at,
          server_seq: data.server_seq
        });
      } else {
        await table.add({
          ...data,
          is_deleted: data.is_deleted || false
        });
      }
    }
  }

  // Push local changes to server
  private async pushChanges(supabase: any): Promise<void> {
    if (!this.tenantId) {
      throw new Error('Cannot push changes: tenant ID not available');
    }

    try {
      // Debug: Log auth status
      console.log('🔑 Auth status before push:', {
        hasAccessToken: !!this.accessToken,
        tenantId: this.tenantId
      });

      // Get pending changes
      const pendingChanges = await db.getPendingChanges();
      
      if (pendingChanges.length === 0) {
        console.log('📭 No pending changes to push');
        return;
      }

      console.log(`📤 Pushing ${pendingChanges.length} pending changes to server`);

      // Group changes by table for batch processing
      const changesByTable = pendingChanges.reduce((acc, change) => {
        if (!acc[change.table_name]) {
          acc[change.table_name] = [];
        }
        acc[change.table_name].push(change);
        return acc;
      }, {} as Record<string, AppliedChange[]>);

      // Process each table's changes
      const changeIds: string[] = [];
      const serverSeqs: number[] = [];
      let totalSuccessful = 0;
      let totalFailed = 0;

      for (const [tableName, changes] of Object.entries(changesByTable)) {
        try {
          console.log(`🔄 Applying ${changes.length} changes for table ${tableName}`);
          
          // Use custom API route instead of direct Supabase call
          const response = await fetch('/api/sync', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${this.accessToken}`
            },
            body: JSON.stringify({
              tenantId: this.tenantId,
              tableName,
              changes: changes.map(c => ({
                device_id: c.device_id,
                client_row_id: c.client_row_id,
                client_rev: c.client_rev,
                operation: c.operation,
                payload: c.payload
              }))
            })
          });

          if (!response.ok) {
            const errorData = await response.json();
            console.error(`❌ Failed to apply changes for ${tableName}:`, errorData);
            
            if (errorData.error.includes('function apply_changes does not exist')) {
              throw new Error('Database schema not applied. Please run the SQL schema in Supabase.');
            }
            
            totalFailed += changes.length;
            continue;
          }

          const { data: results } = await response.json();
          
          // Collect results for marking changes as applied
          if (results && Array.isArray(results)) {
            results.forEach((result: any, index: number) => {
              if (result.success) {
                changeIds.push(changes[index].id);
                serverSeqs.push(result.server_seq || 0);
                totalSuccessful++;
              } else {
                console.error(`❌ Failed to apply change ${changes[index].id}:`, result.error);
                totalFailed++;
              }
            });
          }
        } catch (error) {
          console.error(`❌ Error processing changes for ${tableName}:`, error);
          totalFailed += changes.length;
        }
      }

      // Mark successful changes as applied
      if (changeIds.length > 0) {
        await db.markChangesAsApplied(changeIds, serverSeqs);
        console.log(`✅ Marked ${changeIds.length} changes as applied`);
      }
      
      if (totalFailed > 0) {
        console.warn(`⚠️ Sync completed with ${totalSuccessful} successful and ${totalFailed} failed changes`);
      } else {
        console.log(`✅ All ${totalSuccessful} changes synced successfully`);
      }
    } catch (error) {
      console.error('❌ Error during push changes:', error);
      throw error;
    }
  }

  // Get sync status
  getSyncStatus(): {
    isOnline: boolean;
    syncInProgress: boolean;
    isAuthenticated: boolean;
    lastSync?: string;
    pendingChanges: number;
  } {
    return {
      isOnline: this.isOnline,
      syncInProgress: this.syncInProgress,
      isAuthenticated: !!(this.accessToken && this.tenantId),
      lastSync: new Date().toISOString(), // Update to current time
      pendingChanges: 0 // Will be updated asynchronously
    };
  }

  // Get access token
  getAccessToken(): string | null {
    return this.accessToken;
  }

  // Get tenant ID
  getTenantId(): string | null {
    return this.tenantId;
  }

  // Get pending changes count
  async getPendingChangesCount(): Promise<number> {
    try {
      const pendingChanges = await db.getPendingChanges();
      return pendingChanges.length;
    } catch (error) {
      console.error('Failed to get pending changes count:', error);
      return 0;
    }
  }

  // Force a full sync
  async forceFullSync(): Promise<boolean> {
    if (!this.accessToken || !this.tenantId) {
      throw new Error('Not authenticated');
    }

    try {
      this.syncInProgress = true;
      console.log('🔄 Starting forced full sync for tenant:', this.tenantId);
      
      // Reset last server seq to force full sync
      await db.updateLastServerSeq(0);
      
      // Clear any pending changes to avoid conflicts
      const pendingChanges = await db.getPendingChanges();
      if (pendingChanges.length > 0) {
        console.log(`🗑️ Clearing ${pendingChanges.length} pending changes to avoid conflicts`);
        await db.appliedChanges.bulkDelete(pendingChanges.map(c => c.id));
      }
      
      // Perform sync
      await this.performSync();
      
      console.log('✅ Forced full sync completed successfully');
      return true;
    } catch (error) {
      console.error('❌ Force sync failed:', error);
      return false;
    } finally {
      this.syncInProgress = false;
    }
  }
}

// Create singleton instance dynamically
let syncManagerInstance: SyncManager | null = null;

export const syncManager = (): SyncManager => {
  if (!syncManagerInstance) {
    syncManagerInstance = new SyncManager();
  }
  return syncManagerInstance;
};