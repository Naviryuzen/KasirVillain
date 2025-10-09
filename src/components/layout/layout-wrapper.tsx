'use client';

import { ClerkProvider } from '@clerk/nextjs';
import { clerkConfig } from '@/lib/auth/clerk';
import { AuthStateManager } from '@/lib/auth/clerk';
import { MainLayout } from './main-layout';
import { RoleSelectionWrapper } from '@/lib/auth/clerk';
import { ProtectedRoute } from '@/lib/auth/clerk';
import { usePathname } from 'next/navigation';
import { ResponsiveLayout } from './responsive-layout';

interface LayoutWrapperProps {
  children: React.ReactNode;
}

export function LayoutWrapper({ children }: LayoutWrapperProps) {
  const pathname = usePathname();
  
  // Routes that don't need the main layout
  const noLayoutRoutes = ['/sign-in', '/sign-up', '/role-selection'];
  const needsLayout = !noLayoutRoutes.includes(pathname);
  
  // Routes that need authentication
  const protectedRoutes = ['/kasir', '/produk', '/layanan', '/pelanggan', '/laporan', '/setting'];
  const needsAuth = protectedRoutes.some(route => pathname.startsWith(route));
  
  // Routes that need role selection
  const needsRoleSelection = pathname.startsWith('/kasir') || 
                            pathname.startsWith('/produk') || 
                            pathname.startsWith('/layanan') || 
                            pathname.startsWith('/pelanggan') || 
                            pathname.startsWith('/laporan') || 
                            pathname.startsWith('/setting');

  return (
    <ClerkProvider {...clerkConfig}>
      <AuthStateManager />
      
      {needsRoleSelection && <RoleSelectionWrapper />}
      
      {needsAuth ? (
        <ProtectedRoute>
          {needsLayout ? <MainLayout>{children}</MainLayout> : children}
        </ProtectedRoute>
      ) : (
        needsLayout ? <MainLayout>{children}</MainLayout> : children
      )}
    </ClerkProvider>
  );
}