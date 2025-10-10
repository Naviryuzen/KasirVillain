# Account Separation Guide for POS Pages

This guide explains how to ensure complete account (tenant) separation for the services, customers, reports, and settings pages in your POS application.

## Overview

Each page must only display and operate on data belonging to the currently authenticated user's tenant/account. This includes:
1. **Services Page** - Only show services for the current tenant
2. **Customers Page** - Only show customers for the current tenant
3. **Reports Page** - Only generate reports from data for the current tenant
4. **Settings Page** - Only manage settings for the current tenant

## Implementation Steps

### 1. Update Page Components

#### Services Page
```typescript
// src/app/services/page.tsx
import { syncDb } from '@/lib/db/sync-wrapper';
import { syncManager } from '@/lib/sync/sync-manager';

export default function ServicesPage() {
  // Use tenant-scoped database access
  const [services, setServices] = useState([]);
  
  useEffect(() => {
    const loadServices = async () => {
      // This will automatically filter by tenant
      const allServices = await syncDb.services.toArray();
      setServices(allServices);
    };
    
    loadServices();
  }, []);
  
  // Component logic...
}
```

#### Customers Page
```typescript
// src/app/customers/page.tsx
import { syncDb } from '@/lib/db/sync-wrapper';
import { syncManager } from '@/lib/sync/sync-manager';

export default function CustomersPage() {
  // Use tenant-scoped database access
  const [customers, setCustomers] = useState([]);
  
  useEffect(() => {
    const loadCustomers = async () => {
      // This will automatically filter by tenant
      const allCustomers = await syncDb.customers.toArray();
      setCustomers(allCustomers);
    };
    
    loadCustomers();
  }, []);
  
  // Component logic...
}
```

#### Reports Page
```typescript
// src/app/reports/page.tsx
import { syncDb } from '@/lib/db/sync-wrapper';
import { syncManager } from '@/lib/sync/sync-manager';

export default function ReportsPage() {
  // Use tenant-scoped database access
  const [reportData, setReportData] = useState({});
  
  useEffect(() => {
    const loadReportData = async () => {
      // This will automatically filter by tenant
      const transactions = await syncDb.transactions.toArray();
      const products = await syncDb.products.toArray();
      const customers = await syncDb.customers.toArray();
      
      // Generate report from tenant-scoped data
      setReportData(generateReport(transactions, products, customers));
    };
    
    loadReportData();
  }, []);
  
  // Component logic...
}
```

#### Settings Page
```typescript
// src/app/settings/page.tsx
import { syncDb } from '@/lib/db/sync-wrapper';
import { syncManager } from '@/lib/sync/sync-manager';

export default function SettingsPage() {
  // Use tenant-scoped database access
  const [settings, setSettings] = useState({});
  
  useEffect(() => {
    const loadSettings = async () => {
      // This will automatically filter by tenant
      const appSettings = await syncDb.getAppSettings();
      setSettings(appSettings);
    };
    
    loadSettings();
  }, []);
  
  const saveSettings = async (newSettings) => {
    // This will automatically associate with the current tenant
    await syncDb.saveAppSettings(newSettings);
    setSettings(newSettings);
  };
  
  // Component logic...
}
```

### 2. Update Data Access Layers

#### Replace Direct Database Access
Search for any direct database access in these pages and replace with tenant-scoped access:

```typescript
// Before
import { db } from '@/lib/db/dexie';
const products = await db.products.toArray();

// After
import { syncDb } from '@/lib/db/sync-wrapper';
const products = await syncDb.products.toArray();
```

#### Update API Calls
Ensure all API calls include tenant context or use tenant-scoped endpoints:

```typescript
// Before
const response = await fetch('/api/services', {
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

// After
const response = await fetch('/api/services', {
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`
  }
});
// The API middleware will automatically add tenant context
```

### 3. Add Tenant Context Validation

#### Add Tenant Context Display
Add the current tenant information to each page for debugging:

```typescript
// Add to each page component
import { syncManager } from '@/lib/sync/sync-manager';

// In the component
const tenantId = syncManager().getTenantId();
const tenantName = syncManager().getTenantName();

// Display in a subtle way for debugging
<div className="text-xs text-gray-500">
  Account: {tenantName || tenantId?.substring(0, 8)}
</div>
```

### 4. Implement Tenant-Specific Caching

#### Update Cache Keys
Ensure any caching mechanisms include the tenant ID:

```typescript
// Before
const cacheKey = 'services-list';

// After
const tenantId = syncManager().getTenantId();
const cacheKey = `services-list-${tenantId}`;
```

### 5. Update Local Storage

#### Use Tenant-Specific Keys
If using local storage, include tenant ID in the key:

```typescript
// Before
localStorage.setItem('dark-mode', JSON.stringify(isDarkMode));

// After
const tenantId = syncManager().getTenantId();
localStorage.setItem(`dark-mode-${tenantId}`, JSON.stringify(isDarkMode));
```

### 6. Add Route Protection

#### Protect Page Routes
Add middleware to protect these routes:

```typescript
// src/middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Protect these routes
  if (
    pathname.startsWith('/services') ||
    pathname.startsWith('/customers') ||
    pathname.startsWith('/reports') ||
    pathname.startsWith('/settings')
  ) {
    const token = await getToken({ req: request });
    
    if (!token) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }
  
  return NextResponse.next();
}
```

## Validation Checklist

- [ ] Services page only shows services for the current tenant
- [ ] Customers page only shows customers for the current tenant
- [ ] Reports page only uses data from the current tenant
- [ ] Settings page only manages settings for the current tenant
- [ ] All database queries are tenant-scoped
- [ ] All API calls include tenant context
- [ ] Local storage keys include tenant ID
- [ ] Cache keys include tenant ID
- [ ] Routes are protected with authentication
- [ ] Tenant context is displayed for debugging

## Testing Account Separation

### 1. Create Test Accounts
Create at least two different tenant accounts for testing.

### 2. Add Test Data
Add different services, customers, and transactions for each account.

### 3. Verify Separation
1. Log in with Account A
2. Verify you only see Account A's data
3. Log out and log in with Account B
4. Verify you only see Account B's data
5. Repeat for all pages

### 4. Test Direct Access
Try to access data from another tenant by manipulating API calls - these should fail.

## Troubleshooting

### Issue: Seeing Data From Other Tenants
- Check that you're using `syncDb` instead of direct `db` access
- Verify the tenant context is being set correctly
- Check API middleware is working

### Issue: Settings Not Persisting Per Account
- Ensure you're using `syncDb.saveAppSettings()` and `syncDb.getAppSettings()`
- Check that tenant_id is included in settings
- Verify local storage keys include tenant ID

### Issue: Reports Showing Mixed Data
- Ensure all report queries are tenant-scoped
- Check that report generation uses tenant-scoped data
- Verify cache keys include tenant ID