'use client';

import { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { outboxManager } from '@/lib/sync/outbox-manager';
import { syncManager } from '@/lib/sync/sync-manager';
import { toast } from 'sonner';

export function SyncStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof window !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);

  useEffect(() => {
    // Update online status
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    // Update pending count
    const updatePendingCount = async () => {
      try {
        const count = await outboxManager.getPendingCount();
        setPendingCount(count);
      } catch (error) {
        console.error('Error getting pending count:', error);
      }
    };

    // Update sync status
    const updateSyncStatus = () => {
      const syncStatus = syncManager().getSyncStatus();
      setIsSyncing(syncStatus.syncInProgress);
      setLastSync(syncStatus.lastSync || null);
    };

    // Initial update
    updatePendingCount();
    updateSyncStatus();

    // Set up interval to update status
    const interval = setInterval(() => {
      updatePendingCount();
      updateSyncStatus();
    }, 5000);

    // Listen for sync events
    const handleSyncEvent = () => {
      updateSyncStatus();
      updatePendingCount();
    };

    window.addEventListener('sync-complete', handleSyncEvent);
    window.addEventListener('sync-error', handleSyncEvent);

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('sync-complete', handleSyncEvent);
        window.removeEventListener('sync-error', handleSyncEvent);
      }
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    if (!isOnline) {
      toast.error('Tidak dapat sinkronisasi saat offline');
      return;
    }

    setIsSyncing(true);
    try {
      await syncManager().attemptSync();
      toast.success('Sinkronisasi dimulai');
    } catch (error) {
      console.error('Error starting sync:', error);
      toast.error('Gagal memulai sinkronisasi');
    } finally {
      setIsSyncing(false);
    }
  };

  const formatLastSync = (dateString: string | null) => {
    if (!dateString) return 'Belum pernah';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Baru saja';
    if (diffMins < 60) return `${diffMins} menit lalu`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} hari lalu`;
  };

  return (
    <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
      {/* Connection Status */}
      <div className="flex items-center gap-1">
        {isOnline ? (
          <Wifi className="h-4 w-4 text-green-500" />
        ) : (
          <WifiOff className="h-4 w-4 text-red-500" />
        )}
        <span className="text-xs">{isOnline ? 'Online' : 'Offline'}</span>
      </div>

      {/* Sync Status */}
      <div className="flex items-center gap-1">
        {isSyncing ? (
          <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />
        ) : pendingCount > 0 ? (
          <AlertCircle className="h-4 w-4 text-orange-500" />
        ) : (
          <CheckCircle className="h-4 w-4 text-green-500" />
        )}
        <span className="text-xs">
          {isSyncing 
            ? 'Sinkronisasi...' 
            : pendingCount > 0 
              ? `${pendingCount} menunggu` 
              : 'Tersinkron'
          }
        </span>
      </div>

      {/* Last Sync */}
      <div className="text-xs text-muted-foreground">
        Terakhir: {formatLastSync(lastSync)}
      </div>

      {/* Manual Sync Button */}
      {isOnline && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleManualSync}
          disabled={isSyncing}
          className="h-6 px-2 text-xs"
        >
          <RefreshCw className={`h-3 w-3 mr-1 ${isSyncing ? 'animate-spin' : ''}`} />
          Sync
        </Button>
      )}
    </div>
  );
}