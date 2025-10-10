'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Settings, User, Store, Bell, Shield, Database, Printer, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { syncDb } from '@/lib/db/sync-wrapper';
import { syncManager } from '@/lib/sync/sync-manager';
import { outboxManager } from '@/lib/sync/outbox-manager';
import { ResponsiveLayout, ResponsivePageHeader, ResponsiveSection, ResponsiveCard } from '@/components/layout/responsive-layout';
// @ts-ignore
import { useBluetoothPrinter, type BluetoothPrinter } from '@/lib/printer/bluetooth-printer';

export default function SettingPage() {
  const [activeTab, setActiveTab] = useState('general');
  const [notifications, setNotifications] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false);
  const [lastManualLoad, setLastManualLoad] = useState(Date.now());
  const [lastAutoLoad, setLastAutoLoad] = useState(Date.now());
  
  // Store information
  const [storeName, setStoreName] = useState('Bengkel Maju Jaya');
  const [storePhone, setStorePhone] = useState('021-12345678');
  const [storeEmail, setStoreEmail] = useState('info@bengkelmajujaya.com');
  const [storeWebsite, setStoreWebsite] = useState('www.bengkelmajujaya.com');
  const [storeAddress, setStoreAddress] = useState('Jl. Sudirman No. 123, Jakarta Pusat');
  
  // Transaction settings
  const [taxRate, setTaxRate] = useState('10');
  const [currency, setCurrency] = useState('idr');
  const [receiptHeader, setReceiptHeader] = useState('TERIMA KASIH');
  const [receiptFooter, setReceiptFooter] = useState('Barang yang sudah dibeli tidak dapat dikembalikan');
  
  // Sync settings
  const [syncInterval, setSyncInterval] = useState('5');
  const [syncUrl, setSyncUrl] = useState('https://api.kasirpos.com/sync');
  const [syncKey, setSyncKey] = useState('â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢');
  
  // Security settings
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // PIN settings
  const [currentOwnerPin, setCurrentOwnerPin] = useState('');
  const [newOwnerPin, setNewOwnerPin] = useState('');
  const [confirmOwnerPin, setConfirmOwnerPin] = useState('');
  const [currentEmployeePin, setCurrentEmployeePin] = useState('');
  const [newEmployeePin, setNewEmployeePin] = useState('');
  const [confirmEmployeePin, setConfirmEmployeePin] = useState('');
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [pinDialogType, setPinDialogType] = useState<'owner' | 'employee'>('owner');
  
  // PIN visibility states
  const [showCurrentOwnerPin, setShowCurrentOwnerPin] = useState(false);
  const [showNewOwnerPin, setShowNewOwnerPin] = useState(false);
  const [showConfirmOwnerPin, setShowConfirmOwnerPin] = useState(false);
  const [showCurrentEmployeePin, setShowCurrentEmployeePin] = useState(false);
  const [showNewEmployeePin, setShowNewEmployeePin] = useState(false);
  const [showConfirmEmployeePin, setShowConfirmEmployeePin] = useState(false);

  const {
    printers: availablePrinters,
    currentPrinter,
    isScanning: isScanningPrinters,
    error: printerError,
    scanPrinters,
    connectPrinter,
    disconnectPrinter,
  } = useBluetoothPrinter();

  const [hasRequestedPrinters, setHasRequestedPrinters] = useState(false);
  const [pendingPrinterId, setPendingPrinterId] = useState<string | null>(null);
  const previousPrinterCountRef = useRef(0);
  const wasScanningPrintersRef = useRef(false);
  const previousConnectedPrinterIdRef = useRef<string | null>(null);

  const handleScanPrinters = async () => {
    setHasRequestedPrinters(true);
    previousPrinterCountRef.current = availablePrinters.length;
    try {
      await scanPrinters();
    } catch (error) {
      // Errors are handled inside the printer hook via error state
    }
  };

  const handleConnectPrinter = async (printer: BluetoothPrinter) => {
    setPendingPrinterId(printer.id);
    try {
      await connectPrinter(printer);
    } catch (error) {
      // Handled by printer hook
    } finally {
      setPendingPrinterId(null);
    }
  };

  const handleDisconnectPrinter = async (printer: BluetoothPrinter) => {
    setPendingPrinterId(printer.id);
    try {
      await disconnectPrinter();
    } catch (error) {
      // Handled by printer hook
    } finally {
      setPendingPrinterId(null);
    }
  };

  useEffect(() => {
    if (printerError) {
      toast.error(printerError);
    }
  }, [printerError]);

  useEffect(() => {
    if (isScanningPrinters) {
      wasScanningPrintersRef.current = true;
      return;
    }

    if (wasScanningPrintersRef.current) {
      wasScanningPrintersRef.current = false;
      if (availablePrinters.length > previousPrinterCountRef.current) {
        const newlyFound = availablePrinters.length - previousPrinterCountRef.current;
        toast.success(`${newlyFound} printer Bluetooth ditemukan`);
      } else if (hasRequestedPrinters && availablePrinters.length === 0) {
        toast.info('Tidak menemukan printer Bluetooth');
      }
      previousPrinterCountRef.current = availablePrinters.length;
    }
  }, [isScanningPrinters, availablePrinters.length, hasRequestedPrinters]);

  useEffect(() => {
    const connectedId = currentPrinter?.id ?? null;

    if (connectedId !== previousConnectedPrinterIdRef.current) {
      if (connectedId) {
        toast.success(`Printer ${currentPrinter?.name || 'Bluetooth'} terhubung`);
      } else if (previousConnectedPrinterIdRef.current) {
        toast.info('Koneksi printer diputuskan');
      }
      previousConnectedPrinterIdRef.current = connectedId;
    }
  }, [currentPrinter]);

  // Helper function to apply settings to the form
  const applySettingsToForm = useCallback((settings: any) => {
    if (settings.store_name) setStoreName(settings.store_name);
    if (settings.store_phone) setStorePhone(settings.store_phone);
    if (settings.store_email) setStoreEmail(settings.store_email);
    if (settings.store_website) setStoreWebsite(settings.store_website);
    if (settings.store_address) setStoreAddress(settings.store_address);

    if (settings.tax_rate) setTaxRate(settings.tax_rate.toString());
    if (settings.currency) setCurrency(settings.currency);
    if (settings.struk_header) setReceiptHeader(settings.struk_header);
    if (settings.struk_footer) setReceiptFooter(settings.struk_footer);

    if (settings.auto_sync !== undefined) setAutoSync(settings.auto_sync);
    if (settings.sync_interval) setSyncInterval(settings.sync_interval.toString());
    if (settings.sync_url) setSyncUrl(settings.sync_url);
    if (settings.sync_key) setSyncKey(settings.sync_key);

    if (settings.dark_mode !== undefined) {
      setDarkMode(settings.dark_mode);
      if (settings.dark_mode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
    if (settings.compact_mode !== undefined) {
      setCompactMode(settings.compact_mode);
      if (settings.compact_mode) {
        document.documentElement.classList.add('compact');
      } else {
        document.documentElement.classList.remove('compact');
      }
    }
    if (settings.notifications !== undefined) setNotifications(settings.notifications);
  }, []);

  // Load settings from database
  const loadSettings = useCallback(async ({ skipToast = false, isManual = false }: { skipToast?: boolean; isManual?: boolean } = {}) => {
    try {
      // Get the current tenant ID and access token from sync manager
      const syncMgr = syncManager();
      const currentTenantId = syncMgr.getTenantId();
      const accessToken = syncMgr.getAccessToken();
      
      if (!currentTenantId) {
        console.log('No tenant ID available, skipping settings load');
        return;
      }
      
      // For auto loads, check if enough time has passed (1 minute)
      if (!isManual) {
        const now = Date.now();
        const elapsed = now - lastAutoLoad;
        if (elapsed < 60000) { // 1 minute = 60,000 milliseconds
          console.log(`Auto load skipped (only ${Math.floor(elapsed / 1000)}s elapsed, need 60s)`);
          return;
        }
        setLastAutoLoad(now);
      }
      
      console.log('Loading settings for tenant:', currentTenantId, isManual ? '(manual)' : '(auto)');
      
      // First try to fetch settings from Supabase
      let settingsLoaded = false;
      if (accessToken) {
        try {
          console.log('ðŸ” Fetching settings from Supabase...');
          const response = await fetch(`/api/settings?tenantId=${currentTenantId}`, {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${accessToken}`,
            }
          });
          
          if (response.ok) {
            const result = await response.json();
            if (result.success && result.data) {
              const settings = result.data;
              console.log('âœ… Settings fetched from Supabase:', settings);
              
              // Update local database with Supabase data
              try {
                const existingSettings = await syncDb.appSettings.where('tenant_id').equals(currentTenantId).toArray();
                
                if (existingSettings.length > 0) {
                  await syncDb.appSettings.update(currentTenantId, {
                    ...settings,
                    tenant_id: currentTenantId
                  });
                } else {
                  await syncDb.appSettings.add({
                    ...settings,
                    tenant_id: currentTenantId
                  });
                }
                console.log('âœ… Local database updated with Supabase data');
              } catch (localDbError) {
                console.error('âŒ Error updating local database:', localDbError);
              }
              
              // Apply settings to the form
              applySettingsToForm(settings);
              settingsLoaded = true;
              if (!skipToast) {
                toast.success('Pengaturan berhasil dimuat dari Supabase');
              }
            }
          } else {
            console.error('âŒ Error fetching settings from Supabase:', response.statusText);
          }
        } catch (supabaseError) {
          console.error('âŒ Error fetching settings from Supabase:', supabaseError);
        }
      }
      
      // If Supabase fetch failed, try to sync from Supabase and load from local database
      if (!settingsLoaded) {
        try {
          console.log('ðŸ”„ Attempting to sync from Supabase...');
          const syncSuccess = await syncMgr.forceFullSync();
          console.log('Force sync result:', syncSuccess);
          
          // Wait a bit for the sync to complete, then load from local database
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (syncError) {
          console.error('Error syncing from Supabase:', syncError);
        }
        
        // Load from local database
        console.log('ðŸ”„ Loading settings from local database...');
        const settingsTable = await syncDb.appSettings.where('tenant_id').equals(currentTenantId).toArray();
        
        if (settingsTable.length > 0) {
          const settings = settingsTable[0];
          console.log('Loaded settings from local database:', settings);
          applySettingsToForm(settings);
          settingsLoaded = true;
        } else {
          console.log('No settings found for tenant:', currentTenantId);
        }
      }
      
      if (!settingsLoaded && !skipToast) {
        toast.info('Tidak ada pengaturan yang ditemukan');
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      if (!skipToast) {
        toast.error('Gagal memuat pengaturan');
      }
    }
  }, [applySettingsToForm, lastAutoLoad]);

  // Remove automatic interval loading to prevent interference with user input

  useEffect(() => {
    // Initialize outbox manager first
    const initOutbox = async () => {
      try {
        await outboxManager.initialize();
        console.log('Outbox manager initialized');
      } catch (error) {
        console.error('Error initializing outbox manager:', error);
      }
    };
    
    initOutbox();
    
    // Get the sync manager instance
    const manager = syncManager();
    
    // Listen for sync events to refresh data (only if form is not dirty)
    const handleSyncComplete = () => {
      console.log('Sync completed, checking if settings should be refreshed');
      if (!isFormDirty) {
        void loadSettings({ skipToast: true, isManual: false });
      } else {
        console.log('Form is dirty, skipping automatic refresh after sync');
      }
    };
    
    // Add event listener for sync completion
    window.addEventListener('sync:complete', handleSyncComplete);
    
    // Also listen for outbox events (only if form is not dirty)
    const handleOutboxProcessed = () => {
      console.log('Outbox processed, checking if settings should be refreshed');
      if (!isFormDirty) {
        void loadSettings({ skipToast: true, isManual: false });
      } else {
        console.log('Form is dirty, skipping automatic refresh after outbox processing');
      }
    };
    
    window.addEventListener('outbox:processed', handleOutboxProcessed);
    
    // Force sync first, then load settings
    const syncAndLoadSettings = async () => {
      try {
        console.log('Attempting to force sync from Supabase...');
        const syncSuccess = await manager.forceFullSync();
        console.log('Force sync result:', syncSuccess);
        
        // Wait a bit for the sync to complete, then load settings
        setTimeout(() => {
          void loadSettings({ isManual: false, skipToast: false });
        }, 1000);
      } catch (error) {
        console.error('Error force syncing on load:', error);
        // If force sync fails, try regular sync
        try {
          await manager.attemptSync();
          setTimeout(() => {
            void loadSettings({ isManual: false, skipToast: false });
          }, 1000);
        } catch (syncError) {
          console.error('Error syncing on load:', syncError);
          // If all sync attempts fail, still try to load local settings
          void loadSettings({ isManual: false, skipToast: false });
        }
      }
    };
    
    // Delay to ensure everything is initialized
    setTimeout(syncAndLoadSettings, 2000);
    
    return () => {
      window.removeEventListener('sync:complete', handleSyncComplete);
      window.removeEventListener('outbox:processed', handleOutboxProcessed);
    };
  }, [isFormDirty, lastAutoLoad]);

  // Save settings to database
  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      // Get the current tenant ID and access token from sync manager
      const syncMgr = syncManager();
      const currentTenantId = syncMgr.getTenantId();
      const accessToken = syncMgr.getAccessToken();
      
      if (!currentTenantId) {
        toast.error('Tenant ID tidak tersedia. Silakan login kembali.');
        setIsSaving(false);
        return;
      }
      
      // Create the complete settings object with the current form values
      const settingsData = {
        // Required fields
        tenant_id: currentTenantId,
        struk_header: receiptHeader,
        struk_footer: receiptFooter,
        paper_width: 58 as 58 | 80,
        
        // Store info (using current state values)
        store_name: storeName,
        store_phone: storePhone,
        store_email: storeEmail,
        store_website: storeWebsite,
        store_address: storeAddress,
        
        // Transaction settings
        tax_rate: parseFloat(taxRate),
        currency,
        
        // Sync settings
        auto_sync: autoSync,
        sync_interval: parseInt(syncInterval),
        sync_url: syncUrl,
        sync_key: syncKey,
        
        // UI preferences
        dark_mode: darkMode,
        compact_mode: compactMode,
        notifications,
        
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      console.log('Current form data being saved:', settingsData);

      // First try to save directly to Supabase
      if (accessToken) {
        try {
          console.log('💾 Saving settings directly to Supabase...');
          const response = await fetch('/api/settings', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              tenantId: currentTenantId,
              settings: settingsData
            })
          });
          
          if (response.ok) {
            const result = await response.json();
            console.log('✅ Settings saved to Supabase:', result);
            toast.success('Pengaturan berhasil disimpan ke Supabase');
            
            // Also save to local database as backup
            await syncDb.appSettings.add({
              ...settingsData,
              tenant_id: currentTenantId
            });
          } else {
            console.error('❌ Failed to save settings to Supabase:', response.statusText);
            toast.error('Gagal menyimpan ke Supabase, menyimpan secara lokal');
            
            // Fallback to local database only
            await syncDb.appSettings.add({
              ...settingsData,
              tenant_id: currentTenantId
            });
          }
        } catch (supabaseError) {
          console.error('❌ Error saving to Supabase:', supabaseError);
          toast.error('Gagal menyimpan ke Supabase, menyimpan secara lokal');
          
          // Fallback to local database only
          await syncDb.appSettings.add({
            ...settingsData,
            tenant_id: currentTenantId
          });
        }
      } else {
        // No access token, save to local database only
        console.log('No access token, saving to local database only');
        await syncDb.appSettings.add({
          ...settingsData,
          tenant_id: currentTenantId
        });
        toast.success('Pengaturan berhasil disimpan secara lokal');
      }

      // Mark form as clean after successful save
      setIsFormDirty(false);
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Gagal menyimpan pengaturan');
    } finally {
      setIsSaving(false);
    }
  };
  
  // Handle dark mode toggle
  const handleToggleDarkMode = async () => {
    try {
      const newDarkMode = !darkMode;
      setDarkMode(newDarkMode);
      
      // Apply dark mode to document
      if (newDarkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      
      // Get the current tenant ID from sync manager
      const syncMgr = syncManager();
      const currentTenantId = syncMgr.getTenantId();
      
      if (!currentTenantId) {
        toast.error('Tenant ID tidak tersedia. Silakan login kembali.');
        return;
      }
      
      // Update dark mode in database
      const existingSettings = await syncDb.appSettings.where('tenant_id').equals(currentTenantId).toArray();
      
      const darkModeData = {
        dark_mode: newDarkMode,
        updated_at: new Date().toISOString()
      };
      
      if (existingSettings.length > 0) {
        await syncDb.appSettings.update(currentTenantId, {
          ...darkModeData,
          // Merge with existing settings to preserve other values
          ...(await syncDb.appSettings.get(currentTenantId))
        });
        
        // Add to outbox for sync
        await outboxManager.enqueueChange(
          'update',
          'app_settings',
          currentTenantId,
          darkModeData
        );
      } else {
        await syncDb.appSettings.add({
          tenant_id: currentTenantId,
          ...darkModeData
        });
        
        // Add to outbox for sync
        await outboxManager.enqueueChange(
          'create',
          'app_settings',
          currentTenantId,
          darkModeData
        );
      }
      
      toast.success(`Mode gelap ${newDarkMode ? 'diaktifkan' : 'dinonaktifkan'} dan akan disinkronkan ke Supabase`);
    } catch (error) {
      console.error('Error toggling dark mode:', error);
      toast.error('Gagal mengubah mode gelap. Silakan coba lagi.');
    }
  };
  
  // Handle compact mode toggle
  const handleToggleCompactMode = async () => {
    try {
      const newCompactMode = !compactMode;
      setCompactMode(newCompactMode);
      
      // Apply compact mode to document
      if (newCompactMode) {
        document.documentElement.classList.add('compact');
      } else {
        document.documentElement.classList.remove('compact');
      }
      
      // Get the current tenant ID from sync manager
      const syncMgr = syncManager();
      const currentTenantId = syncMgr.getTenantId();
      
      if (!currentTenantId) {
        toast.error('Tenant ID tidak tersedia. Silakan login kembali.');
        return;
      }
      
      // Update compact mode in database
      const existingSettings = await syncDb.appSettings.where('tenant_id').equals(currentTenantId).toArray();
      
      const compactModeData = {
        compact_mode: newCompactMode,
        updated_at: new Date().toISOString()
      };
      
      if (existingSettings.length > 0) {
        await syncDb.appSettings.update(currentTenantId, {
          ...compactModeData,
          // Merge with existing settings to preserve other values
          ...(await syncDb.appSettings.get(currentTenantId))
        });
        
        // Add to outbox for sync
        await outboxManager.enqueueChange(
          'update',
          'app_settings',
          currentTenantId,
          compactModeData
        );
      } else {
        await syncDb.appSettings.add({
          tenant_id: currentTenantId,
          ...compactModeData
        });
        
        // Add to outbox for sync
        await outboxManager.enqueueChange(
          'create',
          'app_settings',
          currentTenantId,
          compactModeData
        );
      }
      
      toast.success(`Mode kompak ${newCompactMode ? 'diaktifkan' : 'dinonaktifkan'} dan akan disinkronkan ke Supabase`);
    } catch (error) {
      console.error('Error toggling compact mode:', error);
      toast.error('Gagal mengubah mode kompak. Silakan coba lagi.');
    }
  };

  // Handle password change
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Semua field password harus diisi');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('Password baru dan konfirmasi tidak cocok');
      return;
    }

    try {
      // In a real implementation, this would verify the current password
      // and update it in the authentication system
      toast.success('Password berhasil diubah');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      console.error('Error changing password:', error);
      toast.error('Gagal mengubah password');
    }
  };
  
  // Handle PIN change with sync to Supabase
  const handleChangePin = async (pinType: 'owner' | 'employee') => {
    try {
      const role = pinType === 'owner' ? 'owner' : 'karyawan';
      const currentPin = pinType === 'owner' ? currentOwnerPin : currentEmployeePin;
      const newPin = pinType === 'owner' ? newOwnerPin : newEmployeePin;
      const confirmPin = pinType === 'owner' ? confirmOwnerPin : confirmEmployeePin;
      
      if (!currentPin || !newPin || !confirmPin) {
        toast.error(`Semua field PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} harus diisi`);
        return;
      }
      
      if (newPin !== confirmPin) {
        toast.error(`PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} baru dan konfirmasi tidak cocok`);
        return;
      }
      
      // Get the current tenant ID and access token from sync manager
      const syncMgr = syncManager();
      const currentTenantId = syncMgr.getTenantId();
      const accessToken = syncMgr.getAccessToken();
      
      if (!currentTenantId) {
        toast.error('Tenant ID tidak tersedia. Silakan login kembali.');
        return;
      }
      
      // Verify current PIN with Supabase first
      if (accessToken) {
        try {
          console.log(`ðŸ” Verifying current ${role} PIN with Supabase...`);
          const response = await fetch('/api/pins', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              tenantId: currentTenantId,
              role,
              pin: currentPin
            })
          });
          
          if (response.ok) {
            const result = await response.json();
            if (!result.valid) {
              toast.error(`PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} saat ini tidak valid`);
              return;
            }
            console.log(`âœ… Current ${role} PIN verified with Supabase`);
          } else {
            console.error(`âŒ Error verifying ${role} PIN with Supabase:`, response.statusText);
            // Fallback to local verification if Supabase fails
            const localValid = await verifyPinLocally(currentTenantId, role, currentPin);
            if (!localValid) {
              toast.error(`PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} saat ini tidak valid`);
              return;
            }
          }
        } catch (supabaseError) {
          console.error(`âŒ Error verifying ${role} PIN with Supabase:`, supabaseError);
          // Fallback to local verification if Supabase fails
          const localValid = await verifyPinLocally(currentTenantId, role, currentPin);
          if (!localValid) {
            toast.error(`PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} saat ini tidak valid`);
            return;
          }
        }
      } else {
        // No access token, verify locally
        const localValid = await verifyPinLocally(currentTenantId, role, currentPin);
        if (!localValid) {
          toast.error(`PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} saat ini tidak valid`);
          return;
        }
      }
      
      // Update PIN in Supabase
      if (accessToken) {
        try {
          console.log(`ðŸ”„ Updating ${role} PIN in Supabase...`);
          const response = await fetch('/api/pins', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              tenantId: currentTenantId,
              role,
              pin: newPin
            })
          });
          
          if (response.ok) {
            const result = await response.json();
            console.log(`âœ… ${role} PIN updated in Supabase:`, result);
            toast.success(`PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} berhasil disimpan di Supabase`);
          } else {
            console.error(`âŒ Error updating ${role} PIN in Supabase:`, response.statusText);
            toast.error(`Gagal menyimpan PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} di Supabase`);
            return;
          }
        } catch (supabaseError) {
          console.error(`âŒ Error updating ${role} PIN in Supabase:`, supabaseError);
          toast.error(`Gagal menyimpan PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} di Supabase`);
          return;
        }
      }
      
      // Also update PIN in local database as backup
      try {
        console.log(`ðŸ”„ Updating ${role} PIN in local database...`);
        const existingSettings = await syncDb.appSettings.where('tenant_id').equals(currentTenantId).toArray();
        
        const pinData = {
          [pinType === 'owner' ? 'owner_pin_hash' : 'karyawan_pin_hash']: newPin,
          updated_at: new Date().toISOString()
        };
        
        if (existingSettings.length > 0) {
          await syncDb.appSettings.update(currentTenantId, {
            ...pinData,
            // Merge with existing settings to preserve other values
            ...(await syncDb.appSettings.get(currentTenantId))
          });
          
          // Add to outbox for sync
          await outboxManager.enqueueChange(
            'update',
            'app_settings',
            currentTenantId,
            pinData
          );
        } else {
          await syncDb.appSettings.add({
            tenant_id: currentTenantId,
            ...pinData
          });
          
          // Add to outbox for sync
          await outboxManager.enqueueChange(
            'create',
            'app_settings',
            currentTenantId,
            pinData
          );
        }
        
        console.log(`âœ… ${role} PIN updated in local database`);
      } catch (localError) {
        console.error(`âŒ Error updating ${role} PIN in local database:`, localError);
      }
      
      // Clear form fields
      if (pinType === 'owner') {
        setCurrentOwnerPin('');
        setNewOwnerPin('');
        setConfirmOwnerPin('');
      } else {
        setCurrentEmployeePin('');
        setNewEmployeePin('');
        setConfirmEmployeePin('');
      }
      
      toast.success(`PIN ${pinType === 'owner' ? 'Owner' : 'Karyawan'} berhasil diubah dan disinkronkan`);
    } catch (error) {
      console.error('Error changing PIN:', error);
      toast.error('Gagal mengubah PIN. Silakan coba lagi.');
    }
  };
  
  // Helper function to verify PIN locally
  const verifyPinLocally = async (tenantId: string, role: 'owner' | 'karyawan', pin: string): Promise<boolean> => {
    try {
      console.log(`ðŸ”„ Verifying ${role} PIN locally...`);
      const existingSettings = await syncDb.appSettings.where('tenant_id').equals(tenantId).toArray();
      
      // Verify current PIN
      let storedPin = role === 'owner' ? '123456' : '654321'; // Default PIN if nothing is stored
      
      if (existingSettings.length > 0) {
        storedPin = role === 'owner'
          ? (existingSettings[0].owner_pin_hash || '123456')
          : (existingSettings[0].karyawan_pin_hash || '654321');
      }
      
      console.log(`Local PIN verification for ${role}:`, {
        currentPin: pin,
        storedPin: storedPin,
        pinsMatch: pin === storedPin
      });
      
      return pin === storedPin;
    } catch (error) {
      console.error(`Error verifying ${role} PIN locally:`, error);
      return false;
    }
  };

  return (
    <ResponsiveLayout>
      <div className="space-y-4 sm:space-y-6">
        <ResponsivePageHeader
          title="Pengaturan"
          description="Kelola preferensi dan konfigurasi aplikasi"
          className="px-0.5"
          actions={
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    const syncMgr = syncManager();
                    const currentTenantId = syncMgr.getTenantId();
                   
                    if (!currentTenantId) {
                      toast.error('Tenant ID tidak tersedia');
                      return;
                    }
                   
                    // Mark form as clean before manual reload
                    setIsFormDirty(false);
                    await loadSettings({ isManual: true, skipToast: false }); // Pass true to indicate manual load
                    // Toast is already shown in loadSettings function
                  } catch (error) {
                    console.error('Error reloading settings:', error);
                    toast.error('Gagal memuat ulang pengaturan');
                  }
                }}
                disabled={isLoading}
                className="responsive-button"
              >
                {isLoading ? 'Memuat...' : 'Muat Ulang'}
              </Button>
              <Button onClick={handleSaveSettings} disabled={isSaving} className="responsive-button">
                {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          }
        />

      {/* Tab Navigation */}
      <div className="flex flex-wrap space-x-1 rounded-lg bg-muted p-1 text-muted-foreground">
        <button
          className={`tab-button responsive-text ${
            activeTab === 'general' ? 'tab-button-active' : 'tab-button-inactive'
          }`}
          onClick={() => setActiveTab('general')}
        >
          Umum
        </button>
        <button
          className={`tab-button responsive-text ${
            activeTab === 'store' ? 'tab-button-active' : 'tab-button-inactive'
          }`}
          onClick={() => setActiveTab('store')}
        >
          Toko
        </button>
        <button
          className={`tab-button responsive-text ${
            activeTab === 'sync' ? 'tab-button-active' : 'tab-button-inactive'
          }`}
          onClick={() => setActiveTab('sync')}
        >
          Sinkronisasi
        </button>
        <button
          className={`tab-button responsive-text ${
            activeTab === 'devices' ? 'tab-button-active' : 'tab-button-inactive'
          }`}
          onClick={() => setActiveTab('devices')}
        >
          Perangkat
        </button>
        <button
          className={`tab-button responsive-text ${
            activeTab === 'security' ? 'tab-button-active' : 'tab-button-inactive'
          }`}
          onClick={() => setActiveTab('security')}
        >
          Keamanan
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'general' && (
        <div className="space-y-4">
          <ResponsiveCard>
            <CardHeader className="pb-3">
              <CardTitle className="responsive-text">Informasi Aplikasi</CardTitle>
              <CardDescription className="responsive-text">
                Informasi versi dan lisensi aplikasi
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="responsive-text font-medium">Versi Aplikasi</span>
                <Badge variant="outline" className="responsive-text">1.0.0</Badge>
              </div>
              <div className="flex justify-between">
                <span className="responsive-text font-medium">Lisensi</span>
                <Badge variant="default" className="responsive-text">Aktif</Badge>
              </div>
              <div className="flex justify-between">
                <span className="responsive-text font-medium">Pemegang Lisensi</span>
                <span className="responsive-text">Bengkel Maju Jaya</span>
              </div>
            </CardContent>
          </ResponsiveCard>
          
          <ResponsiveCard>
            <CardHeader className="pb-3">
              <CardTitle className="responsive-text">Preferensi Tampilan</CardTitle>
              <CardDescription className="responsive-text">
                Sesuaikan tampilan aplikasi
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="dark-mode" className="responsive-text">Mode Gelap</Label>
                  <p className="responsive-text text-muted-foreground">
                    Aktifkan tema gelap untuk aplikasi
                  </p>
                </div>
                <button
                  className={`w-10 h-5 sm:w-12 sm:h-6 rounded-full relative transition-colors flex-shrink-0 ${
                    darkMode ? 'bg-blue-600' : 'bg-gray-200'
                  }`}
                  onClick={handleToggleDarkMode}
                >
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${darkMode ? 'transform translate-x-5 sm:translate-x-6' : ''}`}></div>
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="compact-mode" className="responsive-text">Mode Kompak</Label>
                  <p className="responsive-text text-muted-foreground">
                    Tampilkan lebih banyak konten di layar
                  </p>
                </div>
                <button
                  className={`w-10 h-5 sm:w-12 sm:h-6 rounded-full relative transition-colors flex-shrink-0 ${
                    compactMode ? 'bg-blue-600' : 'bg-gray-200'
                  }`}
                  onClick={handleToggleCompactMode}
                >
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${compactMode ? 'transform translate-x-5 sm:translate-x-6' : ''}`}></div>
                </button>
              </div>
              <div className="space-y-2">
                <Label htmlFor="language" className="responsive-text">Bahasa</Label>
                <Select defaultValue="id">
                  <SelectTrigger className="responsive-text">
                    <SelectValue placeholder="Pilih bahasa" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="id">Indonesia</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </ResponsiveCard>
        </div>
      )}
      
      {activeTab === 'store' && (
        <div className="space-y-4">
          <ResponsiveCard>
            <CardHeader className="pb-3">
              <CardTitle className="responsive-text">Informasi Toko</CardTitle>
              <CardDescription className="responsive-text">
                Kelola informasi dasar toko Anda
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="store-name" className="responsive-text">Nama Toko</Label>
                  <Input
                    id="store-name"
                    value={storeName}
                    onChange={(e) => {
                      setStoreName(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="responsive-text"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-phone" className="responsive-text">Nomor Telepon</Label>
                  <Input
                    id="store-phone"
                    value={storePhone}
                    onChange={(e) => {
                      setStorePhone(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="responsive-text"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-email" className="responsive-text">Email</Label>
                  <Input
                    id="store-email"
                    value={storeEmail}
                    onChange={(e) => {
                      setStoreEmail(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="responsive-text"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-website" className="responsive-text">Website</Label>
                  <Input
                    id="store-website"
                    value={storeWebsite}
                    onChange={(e) => {
                      setStoreWebsite(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="responsive-text"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="store-address" className="responsive-text">Alamat</Label>
                <Input
                  id="store-address"
                  value={storeAddress}
                  onChange={(e) => {
                    setStoreAddress(e.target.value);
                    setIsFormDirty(true);
                  }}
                  className="responsive-text"
                />
              </div>
            </CardContent>
          </ResponsiveCard>
          
          <ResponsiveCard>
            <CardHeader className="pb-3">
              <CardTitle className="responsive-text">Pengaturan Transaksi</CardTitle>
              <CardDescription className="responsive-text">
                Konfigurasi default untuk transaksi
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="tax-rate" className="responsive-text">Pajak (%)</Label>
                <Input
                  id="tax-rate"
                  type="number"
                  value={taxRate}
                  onChange={(e) => {
                    setTaxRate(e.target.value);
                    setIsFormDirty(true);
                  }}
                  className="responsive-text"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currency" className="responsive-text">Mata Uang</Label>
                <Select value={currency} onValueChange={(value) => {
                  setCurrency(value);
                  setIsFormDirty(true);
                }}>
                  <SelectTrigger className="responsive-text">
                    <SelectValue placeholder="Pilih mata uang" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="idr">Rupiah (IDR)</SelectItem>
                    <SelectItem value="usd">Dollar (USD)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="receipt-header" className="responsive-text">Header Struk</Label>
                <Input
                  id="receipt-header"
                  value={receiptHeader}
                  onChange={(e) => {
                    setReceiptHeader(e.target.value);
                    setIsFormDirty(true);
                  }}
                  className="responsive-text"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="receipt-footer" className="responsive-text">Footer Struk</Label>
                <Input
                  id="receipt-footer"
                  value={receiptFooter}
                  onChange={(e) => {
                    setReceiptFooter(e.target.value);
                    setIsFormDirty(true);
                  }}
                  className="responsive-text"
                />
              </div>
            </CardContent>
          </ResponsiveCard>
        </div>
      )}
      
      {activeTab === 'sync' && (
        <ResponsiveCard>
          <CardHeader className="pb-3">
            <CardTitle className="responsive-text">Pengaturan Sinkronisasi</CardTitle>
            <CardDescription className="responsive-text">
              Konfigurasi sinkronisasi data dengan cloud
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="auto-sync" className="responsive-text">Sinkronisasi Otomatis</Label>
                <p className="responsive-text text-muted-foreground">
                  Sinkronkan data secara otomatis saat terhubung ke internet
                </p>
              </div>
              <button
                className={`w-10 h-5 sm:w-12 sm:h-6 rounded-full relative transition-colors flex-shrink-0 ${
                  autoSync ? 'bg-blue-600' : 'bg-gray-200'
                }`}
                onClick={() => setAutoSync(!autoSync)}
              >
                <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${autoSync ? 'transform translate-x-5 sm:translate-x-6' : ''}`}></div>
              </button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sync-interval" className="responsive-text">Interval Sinkronisasi</Label>
              <Select value={syncInterval} onValueChange={setSyncInterval}>
                <SelectTrigger className="responsive-text">
                  <SelectValue placeholder="Pilih interval" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 menit</SelectItem>
                  <SelectItem value="5">5 menit</SelectItem>
                  <SelectItem value="15">15 menit</SelectItem>
                  <SelectItem value="30">30 menit</SelectItem>
                  <SelectItem value="60">1 jam</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sync-url" className="responsive-text">URL Server Sinkronisasi</Label>
              <Input
                id="sync-url"
                value={syncUrl}
                onChange={(e) => setSyncUrl(e.target.value)}
                className="responsive-text"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sync-key" className="responsive-text">Kunci API Sinkronisasi</Label>
              <Input
                id="sync-key"
                type="password"
                value={syncKey}
                onChange={(e) => setSyncKey(e.target.value)}
                className="responsive-text"
              />
            </div>
            <Button variant="outline" className="w-full responsive-button">
              Uji Koneksi
            </Button>
          </CardContent>
        </ResponsiveCard>
      )}
      
      {activeTab === 'devices' && (
        <ResponsiveCard>
          <CardHeader className="pb-3">
            <CardTitle className="responsive-text">Perangkat Terdaftar</CardTitle>
            <CardDescription className="responsive-text">
              Kelola perangkat yang terhubung dengan aplikasi
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {availablePrinters.length > 0 ? (
                availablePrinters.map((printer) => (
                  <div
                    key={printer.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-2"
                  >
                    <div className="flex items-center gap-3">
                      <Printer className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="responsive-text font-medium">{printer.name || 'Printer Bluetooth'}</p>
                        <p className="responsive-text text-muted-foreground">
                          {printer.address || 'Alamat tidak tersedia'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <Badge variant={printer.connected ? 'default' : 'outline'} className="responsive-text">
                        {printer.connected ? 'Terhubung' : 'Tersedia'}
                      </Badge>
                      <Button
                        size="sm"
                        variant={printer.connected ? 'outline' : 'default'}
                        onClick={
                          printer.connected
                            ? () => handleDisconnectPrinter(printer)
                            : () => handleConnectPrinter(printer)
                        }
                        disabled={isScanningPrinters || pendingPrinterId !== null}
                        className="min-w-[120px]"
                      >
                        {pendingPrinterId === printer.id ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {printer.connected ? 'Memutuskan...' : 'Menghubungkan...'}
                          </>
                        ) : printer.connected ? (
                          'Putuskan'
                        ) : (
                          'Hubungkan'
                        )}
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-10 border rounded-lg text-center">
                  <Printer className="h-10 w-10 text-muted-foreground" />
                  <p className="responsive-text font-medium">Belum ada printer terdaftar</p>
                  <p className="text-sm text-muted-foreground">
                    {hasRequestedPrinters
                      ? 'Tidak menemukan printer Bluetooth. Pastikan printer aktif dan dalam jangkauan.'
                      : 'Tekan tombol di bawah untuk mencari printer Bluetooth terdekat.'}
                  </p>
                </div>
              )}
              {printerError && (
                <p className="text-sm text-destructive text-center">{printerError}</p>
              )}
            </div>
            <Button
              className="w-full mt-4 responsive-button"
              variant="outline"
              onClick={handleScanPrinters}
              disabled={isScanningPrinters || pendingPrinterId !== null}
            >
              {isScanningPrinters ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Mencari printer...
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Tambah Perangkat Baru</span>
                  <span className="sm:hidden">Tambah Perangkat</span>
                </>
              )}
            </Button>
          </CardContent>
        </ResponsiveCard>
      )}
      
      {activeTab === 'security' && (
        <div className="space-y-4">
          <ResponsiveCard>
            <CardHeader className="pb-3">
              <CardTitle className="responsive-text">Keamanan Akun</CardTitle>
              <CardDescription className="responsive-text">
                Kelola pengaturan keamanan akun Anda
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="notifications" className="responsive-text">Notifikasi Keamanan</Label>
                  <p className="responsive-text text-muted-foreground">
                    Terima notifikasi saat ada aktivitas mencurigakan
                  </p>
                </div>
                <button
                  className={`w-10 h-5 sm:w-12 sm:h-6 rounded-full relative transition-colors flex-shrink-0 ${
                    notifications ? 'bg-blue-600' : 'bg-gray-200'
                  }`}
                  onClick={() => setNotifications(!notifications)}
                >
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${notifications ? 'transform translate-x-5 sm:translate-x-6' : ''}`}></div>
                </button>
              </div>
              <div className="space-y-2">
                <Label htmlFor="current-password" className="responsive-text">Password Saat Ini</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="responsive-text"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password" className="responsive-text">Password Baru</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="responsive-text"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password" className="responsive-text">Konfirmasi Password Baru</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="responsive-text"
                />
              </div>
              <Button onClick={handleChangePassword} className="responsive-button">Ubah Password</Button>
            </CardContent>
          </ResponsiveCard>
          
          <ResponsiveCard>
            <CardHeader className="pb-3">
              <CardTitle className="responsive-text">PIN Keamanan</CardTitle>
              <CardDescription className="responsive-text">
                Kelola PIN untuk akses ke berbagai fitur
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="responsive-text">PIN Owner</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      try {
                        const syncMgr = syncManager();
                        const currentTenantId = syncMgr.getTenantId();
                        const accessToken = syncMgr.getAccessToken();
                        
                        if (!currentTenantId) {
                          toast.error('Tenant ID tidak tersedia');
                          return;
                        }
                        
                        // First test if Supabase is available
                        try {
                          console.log('ðŸ” Testing Supabase connection...');
                          const testResponse = await fetch('/api/test-supabase', {
                            method: 'GET'
                          });
                          
                          if (testResponse.ok) {
                            const testResult = await testResponse.json();
                            console.log('âœ… Supabase test result:', testResult);
                            
                            if (testResult.success) {
                              // Try to get PIN from Supabase if connection is good
                              if (accessToken) {
                                try {
                                  console.log('ðŸ” Fetching Owner PIN from Supabase...');
                                  const response = await fetch(`/api/pins?tenantId=${currentTenantId}`, {
                                    method: 'GET',
                                    headers: {
                                      'Authorization': `Bearer ${accessToken}`
                                    }
                                  });
                                  
                                  if (response.ok) {
                                    const result = await response.json();
                                    const storedPin = result.data?.owner || '123456';
                                    console.log('âœ… Owner PIN fetched from Supabase:', storedPin);
                                    toast.info(`PIN Owner saat ini: ${storedPin}`);
                                    return;
                                  } else {
                                    console.error('âŒ Error fetching Owner PIN from Supabase:', response.statusText);
                                  }
                                } catch (supabaseError) {
                                  console.error('âŒ Error fetching Owner PIN from Supabase:', supabaseError);
                                }
                              }
                            } else {
                              console.warn('âš ï¸ Supabase connection issue, using local database');
                            }
                          } else {
                            console.warn('âš ï¸ Supabase test failed, using local database');
                          }
                        } catch (testError) {
                          console.warn('âš ï¸ Error testing Supabase connection:', testError);
                        }
                        
                        // Fallback to local database
                        console.log('ðŸ”„ Fetching Owner PIN from local database...');
                        const existingSettings = await syncDb.appSettings.where('tenant_id').equals(currentTenantId).toArray();
                        const storedPin = existingSettings.length > 0 && existingSettings[0].owner_pin_hash
                          ? existingSettings[0].owner_pin_hash
                          : '123456';
                        
                        toast.info(`PIN Owner saat ini: ${storedPin}`);
                      } catch (error) {
                        toast.error('Gagal mengambil PIN');
                      }
                    }}
                    className="text-xs h-6 px-2"
                  >
                    Lihat PIN
                  </Button>
                </div>
                <div className="relative">
                  <Input
                    type={showCurrentOwnerPin ? "text" : "password"}
                    value={currentOwnerPin}
                    onChange={(e) => setCurrentOwnerPin(e.target.value)}
                    placeholder="PIN Owner saat ini"
                    className="responsive-text pr-10"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowCurrentOwnerPin(!showCurrentOwnerPin)}
                  >
                    {showCurrentOwnerPin ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </div>
                <div className="relative mt-2">
                  <Input
                    type={showNewOwnerPin ? "text" : "password"}
                    value={newOwnerPin}
                    onChange={(e) => setNewOwnerPin(e.target.value)}
                    placeholder="PIN Owner baru"
                    className="responsive-text pr-10"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowNewOwnerPin(!showNewOwnerPin)}
                  >
                    {showNewOwnerPin ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </div>
                <div className="relative mt-2">
                  <Input
                    type={showConfirmOwnerPin ? "text" : "password"}
                    value={confirmOwnerPin}
                    onChange={(e) => setConfirmOwnerPin(e.target.value)}
                    placeholder="Konfirmasi PIN Owner baru"
                    className="responsive-text pr-10"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowConfirmOwnerPin(!showConfirmOwnerPin)}
                  >
                    {showConfirmOwnerPin ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="responsive-text text-muted-foreground">PIN untuk akses fitur pemilik</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="responsive-text">PIN Karyawan</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      try {
                        const syncMgr = syncManager();
                        const currentTenantId = syncMgr.getTenantId();
                        const accessToken = syncMgr.getAccessToken();
                        
                        if (!currentTenantId) {
                          toast.error('Tenant ID tidak tersedia');
                          return;
                        }
                        
                        // Try to get PIN from Supabase first
                        if (accessToken) {
                          try {
                            console.log('ðŸ” Fetching Karyawan PIN from Supabase...');
                            const response = await fetch(`/api/pins?tenantId=${currentTenantId}`, {
                              method: 'GET',
                              headers: {
                                'Authorization': `Bearer ${accessToken}`
                              }
                            });
                            
                            if (response.ok) {
                              const result = await response.json();
                              const storedPin = result.data?.karyawan || '654321';
                              console.log('âœ… Karyawan PIN fetched from Supabase:', storedPin);
                              toast.info(`PIN Karyawan saat ini: ${storedPin}`);
                              return;
                            } else {
                              console.error('âŒ Error fetching Karyawan PIN from Supabase:', response.statusText);
                            }
                          } catch (supabaseError) {
                            console.error('âŒ Error fetching Karyawan PIN from Supabase:', supabaseError);
                          }
                        }
                        
                        // Fallback to local database
                        console.log('ðŸ”„ Fetching Karyawan PIN from local database...');
                        const existingSettings = await syncDb.appSettings.where('tenant_id').equals(currentTenantId).toArray();
                        const storedPin = existingSettings.length > 0 && existingSettings[0].karyawan_pin_hash
                          ? existingSettings[0].karyawan_pin_hash
                          : '654321';
                        
                        toast.info(`PIN Karyawan saat ini: ${storedPin}`);
                      } catch (error) {
                        toast.error('Gagal mengambil PIN');
                      }
                    }}
                    className="text-xs h-6 px-2"
                  >
                    Lihat PIN
                  </Button>
                </div>
                <div className="relative">
                  <Input
                    type={showCurrentEmployeePin ? "text" : "password"}
                    value={currentEmployeePin}
                    onChange={(e) => setCurrentEmployeePin(e.target.value)}
                    placeholder="PIN Karyawan saat ini"
                    className="responsive-text pr-10"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowCurrentEmployeePin(!showCurrentEmployeePin)}
                  >
                    {showCurrentEmployeePin ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </div>
                <div className="relative mt-2">
                  <Input
                    type={showNewEmployeePin ? "text" : "password"}
                    value={newEmployeePin}
                    onChange={(e) => setNewEmployeePin(e.target.value)}
                    placeholder="PIN Karyawan baru"
                    className="responsive-text pr-10"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowNewEmployeePin(!showNewEmployeePin)}
                  >
                    {showNewEmployeePin ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </div>
                <div className="relative mt-2">
                  <Input
                    type={showConfirmEmployeePin ? "text" : "password"}
                    value={confirmEmployeePin}
                    onChange={(e) => setConfirmEmployeePin(e.target.value)}
                    placeholder="Konfirmasi PIN Karyawan baru"
                    className="responsive-text pr-10"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowConfirmEmployeePin(!showConfirmEmployeePin)}
                  >
                    {showConfirmEmployeePin ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="responsive-text text-muted-foreground">PIN untuk akses fitur karyawan</p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="responsive-button"
                  onClick={() => handleChangePin('owner')}
                >
                  Ubah PIN Owner
                </Button>
                <Button
                  variant="outline"
                  className="responsive-button"
                  onClick={() => handleChangePin('employee')}
                >
                  Ubah PIN Karyawan
                </Button>
              </div>
            </CardContent>
          </ResponsiveCard>
        </div>
      )}
      </div>
    </ResponsiveLayout>
  );
}



