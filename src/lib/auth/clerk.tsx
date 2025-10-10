'use client';

import React from 'react';
import { ClerkProvider, useUser, useClerk, useAuth } from '@clerk/nextjs';
import type { UserResource } from '@clerk/types';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { syncManager } from '@/lib/sync/sync-manager';
import { outboxManager } from '@/lib/sync/outbox-manager';

// Clerk configuration
export const clerkConfig = {
  publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY!,
  afterSignInUrl: '/role-selection',
  afterSignUpUrl: '/role-selection',
  signInForceRedirectUrl: '/role-selection',
  signUpForceRedirectUrl: '/role-selection',
};

async function resolveTenantId(user: UserResource, token: string): Promise<string | null> {
  const metadataTenantId = user.publicMetadata?.tenant_id;
  if (typeof metadataTenantId === 'string' && metadataTenantId.length > 0) {
    return metadataTenantId;
  }

  try {
    const response = await fetch('/api/user', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        clerkUserId: user.id,
        email: user.primaryEmailAddress?.emailAddress ?? '',
        name: user.fullName ?? user.firstName ?? 'User',
      }),
    });

    if (!response.ok) {
      console.error('Failed to resolve tenant ID:', response.statusText);
      return null;
    }

    const payload = (await response.json()) as { tenantId?: unknown };
    const tenantId = typeof payload.tenantId === 'string' && payload.tenantId.length > 0
      ? payload.tenantId
      : null;

    if (!tenantId) {
      console.error('Tenant ID missing from /api/user response', payload);
    }

    return tenantId;
  } catch (error) {
    console.error('Error resolving tenant ID:', error);
    return null;
  }
}

// Component to handle authentication state
export function AuthStateManager() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const router = useRouter();
  const [isSettingAuth, setIsSettingAuth] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;

    const handleAuthChange = async () => {
      if (user) {
        // User is signed in with Clerk
        try {
          setIsSettingAuth(true);
          
          // Get the JWT token
          const token = await getToken();
          
          if (token) {
            const tenantId = await resolveTenantId(user, token);

            if (!tenantId) {
              console.error('Failed to resolve tenant ID. Sync cannot proceed.');
              return;
            }

            console.log('🔐 User signed in, setting up auth context:', {
              userId: user.id,
              tenantId,
              hasToken: !!token
            });
            
            // Set auth context for sync manager
            syncManager().setAuthContext(token, tenantId);
            
            // Initialize outbox manager for this user
            outboxManager.setUserId(user.id);
            await outboxManager.initialize();
            
            // Check if this is a first-time login on this device
            const isFirstTimeOnDevice = await checkIfFirstTimeOnDevice(user.id);
            
            if (isFirstTimeOnDevice) {
              console.log('📱 First time on this device, forcing full sync');
              // Force a full sync to pull all data from the server
              await syncManager().forceFullSync();
            } else {
              console.log('🔄 Existing device, attempting regular sync');
              // Attempt to sync when user comes online
              await syncManager().attemptSync();
            }
          }
        } catch (error) {
          console.error('Error setting up auth context:', error);
        } finally {
          setIsSettingAuth(false);
        }
      } else {
        // User is signed out
        console.log('🔐 User signed out, clearing auth context');
        syncManager().clearAuthContext();
        
        // Clean up outbox manager
        outboxManager.clearUserId();
        outboxManager.destroy();
      }
    };

    handleAuthChange();
  }, [user, isLoaded]);

  // Check if this is the first time the user is logging in on this device
  const checkIfFirstTimeOnDevice = async (userId: string): Promise<boolean> => {
    try {
      // Check if we have any data in the local database
      const { db } = await import('@/lib/db/dexie');
      
      const hasData = await db.hasAnyData();
      
      if (!hasData) {
        // No local data, this is likely a first-time login on this device
        console.log('📱 No local data found, first time on this device');
        
        // Store a marker to remember this user on this device
        const deviceId = await generateDeviceId();
        await db.devices.add({
          id: deviceId,
          tenant_id: 'temp', // Will be updated after sync
          device_id: deviceId,
          name: `Device ${new Date().toLocaleDateString()}`,
          last_sync: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
        
        return true;
      }
      
      console.log('📱 Local data found, not first time on this device');
      return false;
    } catch (error) {
      console.error('Error checking if first time on device:', error);
      // If there's an error, assume it's not the first time to avoid unnecessary full syncs
      return false;
    }
  };

  // Generate a unique device ID
  const generateDeviceId = async (): Promise<string> => {
    // Check if we already have a device ID stored
    const storedDeviceId = localStorage.getItem('device_id');
    if (storedDeviceId) {
      return storedDeviceId;
    }
    
    // Generate a new device ID
    const newDeviceId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('device_id', newDeviceId);
    
    return newDeviceId;
  };

  return null;
}

// Component to protect routes that require authentication
export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push('/sign-in');
    }
  }, [isLoaded, isSignedIn, router]);

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  if (!isSignedIn) {
    return null; // Will redirect
  }

  return <>{children}</>;
}

// Component to handle role selection after Clerk authentication
export function RoleSelectionWrapper() {
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isLoaded || !user) return;

    // Check if user has already selected a role in this session
    const selectedRole = sessionStorage.getItem('selectedRole');
    if (selectedRole) {
      // Only redirect to kasir if user is on the role-selection page
      if (pathname === '/role-selection') {
        router.push('/kasir');
      }
      return;
    }

    // If no role selected, redirect to role selection page
    // But only if we're not already on the role selection page
    if (pathname !== '/role-selection') {
      router.push('/role-selection');
    }
  }, [user, isLoaded, router, pathname]);

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  return null;
}

// Hook to get current user role
export function useUserRole() {
  const { user, isLoaded } = useUser();
  const [role, setRole] = useState<'owner' | 'karyawan' | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded) return;

    const getRole = async () => {
      try {
        // Check if role is stored in session
        const sessionRole = sessionStorage.getItem('selectedRole') as 'owner' | 'karyawan' | null;
        
        if (sessionRole) {
          setRole(sessionRole);
        } else {
          // In a real app, you'd fetch this from your database
          // For now, we'll use the session storage approach
          setRole(null);
        }
      } catch (error) {
        console.error('Error getting user role:', error);
        setRole(null);
      } finally {
        setIsLoading(false);
      }
    };

    getRole();
  }, [user, isLoaded]);

  return { role, isLoading };
}

// Hook to handle role selection
export function useRoleSelection() {
  const { user } = useUser();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectRole = async (selectedRole: 'owner' | 'karyawan', pin: string) => {
    if (!user) {
      setError('User not authenticated');
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      // In a real app, you'd verify the PIN against your database
      // For now, we'll simulate this with a simple check
      const isValidPin = await verifyRolePin(user.id, selectedRole, pin);
      
      if (isValidPin) {
        // Store role in session
        sessionStorage.setItem('selectedRole', selectedRole);
        return true;
      } else {
        setError('PIN salah. Silakan coba lagi.');
        return false;
      }
    } catch (error) {
      setError('Terjadi kesalahan. Silakan coba lagi.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const clearRole = () => {
    sessionStorage.removeItem('selectedRole');
  };

  return { selectRole, clearRole, isLoading, error };
}

// Verify PIN against Supabase first, then fallback to local database
async function verifyRolePin(userId: string, role: 'owner' | 'karyawan', pin: string): Promise<boolean> {
  try {
    // Get the sync manager to access the tenant ID and access token
    const syncMgr = syncManager();
    const tenantId = syncMgr.getTenantId();
    const accessToken = syncMgr.getAccessToken();
    
    if (!tenantId) {
      console.error('No tenant ID available for PIN verification');
      return false;
    }
    
    // Try to verify PIN with Supabase first
    if (accessToken) {
      try {
        // First test if Supabase is available
        console.log('🔍 Testing Supabase connection for PIN verification...');
        const testResponse = await fetch('/api/test-supabase', {
          method: 'GET'
        });
        
        if (testResponse.ok) {
          const testResult = await testResponse.json();
          console.log('✅ Supabase test result for PIN verification:', testResult);
          
          if (testResult.success) {
            // Try to verify PIN with Supabase
            console.log('🔍 Verifying PIN with Supabase...');
            const response = await fetch('/api/pins', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${accessToken}`
              },
              body: JSON.stringify({
                tenantId,
                role,
                pin
              })
            });
            
            if (response.ok) {
              const result = await response.json();
              console.log('✅ PIN verification result from Supabase:', result);
              return result.valid;
            } else {
              console.error('❌ Error verifying PIN with Supabase:', response.statusText);
            }
          } else {
            console.warn('⚠️ Supabase connection issue for PIN verification, using local database');
          }
        } else {
          console.warn('⚠️ Supabase test failed for PIN verification, using local database');
        }
      } catch (supabaseError) {
        console.error('❌ Error verifying PIN with Supabase:', supabaseError);
      }
    }
    
    // Fallback to local database if Supabase verification fails
    console.log('🔄 Falling back to local database for PIN verification...');
    const { syncDb } = await import('@/lib/db/sync-wrapper');
    
    // Get the settings for this tenant
    const settings = await syncDb.appSettings.where('tenant_id').equals(tenantId).toArray();
    
    if (settings.length === 0) {
      // No settings found, use default PINs
      console.log('📋 No settings found, using default PINs');
      const defaultPins = {
        owner: '123456',
        karyawan: '654321'
      };
      return defaultPins[role] === pin;
    }
    
    // Check the PIN against the stored value
    const storedPin = role === 'owner'
      ? settings[0].owner_pin_hash
      : settings[0].karyawan_pin_hash;
    
    // If no PIN is stored, use default
    if (!storedPin) {
      console.log('📋 No stored PIN found, using default PINs');
      const defaultPins = {
        owner: '123456',
        karyawan: '654321'
      };
      return defaultPins[role] === pin;
    }
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    console.log('📋 Verifying PIN against local database');
    return storedPin === pin;
  } catch (error) {
    console.error('❌ Error verifying PIN:', error);
    // Fallback to default PINs in case of error
    const defaultPins = {
      owner: '123456',
      karyawan: '654321'
    };
    return defaultPins[role] === pin;
  }
}

// Hook to handle logout
export function useLogout() {
  const { signOut } = useClerk();
  const router = useRouter();

  const logout = async () => {
    try {
      // Clear role from session
      sessionStorage.removeItem('selectedRole');
      
      // Clear sync manager auth context
      syncManager().clearAuthContext();
      
      // Sign out from Clerk
      await signOut();
      
      // Redirect to sign in page
      router.push('/sign-in');
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  const logoutRoleOnly = () => {
    // Clear only the role, keep Clerk session
    sessionStorage.removeItem('selectedRole');
    router.push('/role-selection');
  };

  return { logout, logoutRoleOnly };
}
