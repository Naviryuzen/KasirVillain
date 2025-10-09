'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShoppingCart,
  Package,
  Wrench,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useUserRole, useLogout } from '@/lib/auth/clerk';
import { syncManager } from '@/lib/sync/sync-manager';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { ResponsiveLayout } from './responsive-layout';

const navigation = [
  { name: 'Kasir', href: '/kasir', icon: ShoppingCart },
  { name: 'Produk', href: '/produk', icon: Package },
  { name: 'Layanan', href: '/layanan', icon: Wrench },
  { name: 'Pelanggan', href: '/pelanggan', icon: Users },
  { name: 'Laporan', href: '/laporan', icon: BarChart3 },
  { name: 'Pengaturan', href: '/setting', icon: Settings },
];

interface MainLayoutProps {
  children: React.ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof window !== 'undefined' ? navigator.onLine : true);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [pendingChanges, setPendingChanges] = useState(0);
  const pathname = usePathname();
  const { role } = useUserRole();
  const { logout, logoutRoleOnly } = useLogout();

  // Filter navigation based on user role
  const filteredNavigation = navigation.filter(item => {
    // Settings page is only accessible to owners
    if (item.href === '/setting' && role !== 'owner') {
      return false;
    }
    return true;
  });

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Attempt to sync when coming back online
      syncManager().attemptSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Update sync status
    const updateSyncStatus = async () => {
      const status = syncManager().getSyncStatus();
      setSyncStatus(status.syncInProgress ? 'syncing' : 'idle');
      
      // Get pending changes count
      const count = await syncManager().getPendingChangesCount();
      setPendingChanges(count);
    };

    const interval = setInterval(updateSyncStatus, 5000);
    updateSyncStatus();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleSync = async () => {
    if (isOnline) {
      setSyncStatus('syncing');
      try {
        const success = await syncManager().attemptSync();
        setSyncStatus(success ? 'success' : 'error');
        
        // Show appropriate notification
        if (success) {
          // Get the number of synced items
          const pendingCount = await syncManager().getPendingChangesCount();
          toast.success(`Sinkronisasi berhasil! ${pendingCount === 0 ? 'Semua data telah disinkronkan.' : `${pendingCount} item masih menunggu sinkronisasi.`}`);
        } else {
          toast.error('Sinkronisasi gagal. Silakan coba lagi.');
        }
        
        // Reset status after 3 seconds
        setTimeout(() => setSyncStatus('idle'), 3000);
      } catch (error) {
        console.error('Sync error:', error);
        setSyncStatus('error');
        toast.error('Terjadi kesalahan saat sinkronisasi.');
        
        // Reset status after 3 seconds
        setTimeout(() => setSyncStatus('idle'), 3000);
      }
    } else {
      toast.error('Tidak dapat sinkronisasi. Periksa koneksi internet Anda.');
    }
  };

  return (
    <ResponsiveLayout>
      <div className="h-screen bg-white flex">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <div
          className={cn(
            "fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-modern-lg transform transition-all-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0",
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex flex-col h-full">
            {/* Logo */}
            <div className="flex items-center justify-between h-16 px-4 bg-white">
              <h1 className="text-xl font-bold text-black">Kasir POS</h1>
              <Button
                variant="ghost"
                size="sm"
                className="lg:hidden"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
              {filteredNavigation.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={cn(
                      "flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all-300",
                      isActive
                        ? "bg-black text-white shadow-modern"
                        : "text-gray-600 hover:bg-gray-100 hover:text-black"
                    )}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <item.icon className="mr-3 h-5 w-5" />
                    {item.name}
                  </Link>
                );
              })}
            </nav>

            {/* User info and logout */}
            <div className="p-4 bg-white">
              <div className="mb-4">
                <p className="text-sm font-medium text-black">
                  Peran: {role === 'owner' ? 'Pemilik' : 'Karyawan'}
                </p>
                <p className="text-xs text-gray-600 capitalize">
                  {isOnline ? 'Tersambung' : 'Offline'}
                </p>
              </div>
               
              <div className="space-y-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={logoutRoleOnly}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Ganti Peran
                </Button>
                
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={logout}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Keluar
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex flex-col flex-1 lg:ml-0 max-w-full overflow-hidden">
          {/* Top bar */}
          <header className="bg-white shadow-modern flex-shrink-0">
            <div className="flex items-center justify-between h-16 px-4">
              <Button
                variant="ghost"
                size="sm"
                className="lg:hidden"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </Button>

              <div className="flex items-center space-x-2 sm:space-x-4">
                {/* Connection status */}
                <div className="flex items-center space-x-1 sm:space-x-2">
                  {isOnline ? (
                    <Wifi className="h-4 w-4 text-green-500" />
                  ) : (
                    <WifiOff className="h-4 w-4 text-red-500" />
                  )}
                  <span className="text-sm text-black hidden sm:inline">
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>

                {/* Sync status */}
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSync}
                    disabled={!isOnline || syncStatus === 'syncing'}
                    className="relative"
                  >
                    <RefreshCw className={cn(
                      "h-4 w-4",
                      syncStatus === 'syncing' && "animate-spin"
                    )} />
                    <span className="ml-2 hidden xl:inline">Sinkron</span>
                     
                    {pendingChanges > 0 && (
                      <Badge variant="destructive" className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
                        {pendingChanges > 99 ? '99+' : pendingChanges}
                      </Badge>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </header>

          {/* Page content */}
          <main className="flex-1 overflow-auto p-3 sm:p-4 bg-white max-w-full">
            <div className="max-w-full overflow-x-hidden">
              {children}
            </div>
          </main>
        </div>
      </div>
    </ResponsiveLayout>
  );
}