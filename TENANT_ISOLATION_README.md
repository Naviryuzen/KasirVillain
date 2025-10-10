# Multi-Tenant Data Isolation Implementation

This document explains the multi-tenant data isolation implementation for the POS application, ensuring strict per-account data isolation so that users can only access data belonging to their own tenant/account.

## Overview

The implementation uses a defense-in-depth approach with multiple layers of protection:

1. **Database-level Row Level Security (RLS)** - Enforces isolation at the database level
2. **API middleware validation** - Validates tenant context on all API requests
3. **Client-side tenant scoping** - Ensures local database operations are tenant-scoped
4. **Cross-tenant relationship validation** - Prevents relationships between tenants

## Architecture

### 1. Database Schema

All multi-tenant tables include a `tenant_id` column to isolate data per tenant:

```sql
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  -- ... other fields
);
```

### 2. Row Level Security (RLS)

RLS policies are enabled on all tables to ensure users can only access data from their own tenant:

```sql
-- Example RLS policy for products table
CREATE POLICY "Products are viewable by users of same tenant" ON products
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );
```

### 3. Tenant Context Management

The `get_current_tenant_id()` function extracts the tenant ID from the JWT token or user session:

```sql
CREATE OR REPLACE FUNCTION get_current_tenant_id()
RETURNS UUID AS $$
BEGIN
  RETURN current_setting('app.current_tenant_id', true)::UUID;
EXCEPTION
  WHEN OTHERS THEN
    RETURN (
      SELECT tenant_id 
      FROM users 
      WHERE clerk_user_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

## Implementation Details

### API Middleware

The `withTenantValidation` middleware wraps API handlers to ensure proper tenant scoping:

```typescript
export const POST = withTenantValidation(async (request) => {
  const { tenantId } = request.tenantContext;
  // Handler logic with guaranteed tenant context
});
```

### Tenant-Scoped Database Access

Local database operations use the `TenantScopedDB` wrapper to enforce tenant filtering:

```typescript
import { tenantScopedDb } from '@/lib/db/tenant-scoped-db';

// All operations are automatically filtered by tenant
const products = await tenantScopedDb.products.toArray();
```

### Automatic Tenant ID Injection

Database triggers automatically set the tenant ID on insert operations:

```sql
CREATE TRIGGER set_products_tenant_id
  BEFORE INSERT ON products
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();
```

## Security Measures

### 1. Database Constraints

- **Composite unique constraints** including tenant_id to prevent conflicts
- **Foreign key constraints** with tenant validation to prevent cross-tenant relationships
- **NOT NULL constraints** on tenant_id columns

### 2. API Validation

- **Tenant ID mismatch detection** - Rejects requests with mismatched tenant IDs
- **JWT token validation** - Ensures requests are authenticated
- **Server-side tenant resolution** - Prevents client-side tenant ID manipulation

### 3. Client-Side Protection

- **Automatic tenant filtering** on all local database queries
- **Tenant context validation** before database operations
- **Secure token storage** and management

## Setup Instructions

### 1. Apply Database Migration

Run the tenant isolation migration to set up RLS policies and constraints:

```sql
-- Run in Supabase SQL editor
-- File: db-migrations/tenant-isolation.sql
```

### 2. Update API Routes

Wrap all API routes with tenant validation middleware:

```typescript
import { withTenantValidation } from '@/lib/middleware/tenant-context';

export const GET = withTenantValidation(async (request) => {
  // Your API logic here
});
```

### 3. Use Tenant-Scoped Database

Replace direct database access with tenant-scoped wrapper:

```typescript
// Before
import { db } from '@/lib/db/dexie';
const products = await db.products.toArray();

// After
import { tenantScopedDb } from '@/lib/db/tenant-scoped-db';
const products = await tenantScopedDb.products.toArray();
```

### 4. Set Tenant Context

Ensure tenant context is set when creating Supabase clients:

```typescript
import { createTenantScopedClient } from '@/lib/middleware/tenant-context';

const client = createTenantScopedClient(tenantId, token);
```

## Testing

### Run Validation Script

Use the validation script to test tenant isolation:

```bash
npx ts-node src/lib/__tests__/tenant-isolation-validation.ts
```

### Manual Testing

1. Create two different user accounts
2. Add data for each account
3. Verify each account can only see their own data
4. Test cross-tenant access attempts (should fail)

## Troubleshooting

### Common Issues

1. **RLS Policy Not Applied**
   - Ensure the migration has been run
   - Check that RLS is enabled on the table
   - Verify the tenant context is being set

2. **Tenant ID Mismatch Errors**
   - Check that the JWT token contains the correct tenant information
   - Verify the tenant context is being extracted correctly
   - Ensure API requests don't override tenant IDs

3. **Cross-Tenant Data Leakage**
   - Run the validation script to identify leaks
   - Check RLS policies are correctly defined
   - Verify tenant context is being passed to all queries

### Debugging Tools

1. **Tenant Data Summary View**
   ```sql
   SELECT * FROM tenant_data_summary;
   ```

2. **Isolation Test Function**
   ```sql
   SELECT * FROM test_tenant_isolation('your-tenant-id');
   ```

3. **Relationship Validation**
   ```sql
   SELECT * FROM validate_cross_tenant_relationships();
   ```

## Performance Considerations

1. **Indexes**
   - All `tenant_id` columns are indexed for performance
   - Composite indexes include `tenant_id` for optimal query performance

2. **Query Optimization**
   - Always include `tenant_id` in WHERE clauses
   - Use the tenant-scoped database wrapper to ensure proper filtering

3. **Connection Pooling**
   - Tenant context is set per-connection
   - Consider connection pooling implications in high-traffic scenarios

## Best Practices

1. **Always use tenant-scoped database access**
2. **Validate tenant context on all API endpoints**
3. **Never trust client-provided tenant IDs**
4. **Test isolation regularly**
5. **Monitor for cross-tenant access attempts**
6. **Keep RLS policies simple and performant**
7. **Use database constraints as a safety net**

## Security Checklist

- [ ] Database migration applied
- [ ] RLS policies enabled on all tables
- [ ] API middleware implemented
- [ ] Tenant-scoped database wrapper in use
- [ ] Cross-tenant constraints in place
- [ ] Validation tests passing
- [ ] Monitoring for isolation breaches
- [ ] Regular security reviews scheduled

## Migration Guide

### For Existing Applications

1. **Back up your database** before applying migrations
2. **Apply the tenant isolation migration** in a staging environment first
3. **Update application code** to use tenant-scoped access
4. **Test thoroughly** with multiple tenants
5. **Monitor performance** after deployment
6. **Roll back plan** ready in case of issues

### Data Migration

The migration script includes backfill logic for existing records:

```sql
-- Backfill missing tenant_id values
UPDATE products SET tenant_id = (SELECT MIN(tenant_id) FROM users) 
WHERE tenant_id IS NULL;
```

## Support

For issues or questions about the tenant isolation implementation:

1. Check the troubleshooting section above
2. Run the validation script to identify issues
3. Review the database migration for any missed steps
4. Check API logs for tenant context errors
5. Verify RLS policies are correctly applied

## Future Enhancements

1. **Automated testing** in CI/CD pipeline
2. **Enhanced monitoring** for isolation breaches
3. **Performance optimization** for large multi-tenant deployments
4. **Additional security layers** for sensitive data
5. **Tenant-specific configurations** and customizations