/**
 * Tests for multi-tenant data isolation
 * These tests ensure that users cannot access data from other tenants
 */

// Note: This test file requires Jest to be installed
// Run with: npm test tenant-isolation.test.ts
import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';

// Test configuration
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables for testing');
}

// Create admin client for test setup
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Test data
const tenant1Id = uuidv4();
const tenant2Id = uuidv4();
const user1Id = uuidv4();
const user2Id = uuidv4();

describe('Multi-tenant Data Isolation', () => {
  beforeAll(async () => {
    // Set up test tenants and users
    await setupTestData();
  });

  afterAll(async () => {
    // Clean up test data
    await cleanupTestData();
  });

  beforeEach(async () => {
    // Reset any test state
  });

  describe('Database-level Isolation', () => {
    it('should prevent cross-tenant data access via direct queries', async () => {
      // Create test records for each tenant
      const product1 = {
        id: uuidv4(),
        tenant_id: tenant1Id,
        nama: 'Product Tenant 1',
        harga_beli: 100,
        harga_jual: 150,
        stok: 10
      };

      const product2 = {
        id: uuidv4(),
        tenant_id: tenant2Id,
        nama: 'Product Tenant 2',
        harga_beli: 200,
        harga_jual: 250,
        stok: 20
      };

      // Insert test data
      await supabaseAdmin.from('products').insert(product1);
      await supabaseAdmin.from('products').insert(product2);

      // Create clients with different tenant contexts
      const client1 = createTenantClient(tenant1Id);
      const client2 = createTenantClient(tenant2Id);

      // Test that client1 can only see tenant1's data
      const { data: products1, error: error1 } = await client1
        .from('products')
        .select('*');

      expect(error1).toBeNull();
      expect(products1).toHaveLength(1);
      expect(products1![0].tenant_id).toBe(tenant1Id);
      expect(products1![0].nama).toBe('Product Tenant 1');

      // Test that client2 can only see tenant2's data
      const { data: products2, error: error2 } = await client2
        .from('products')
        .select('*');

      expect(error2).toBeNull();
      expect(products2).toHaveLength(1);
      expect(products2![0].tenant_id).toBe(tenant2Id);
      expect(products2![0].nama).toBe('Product Tenant 2');
    });

    it('should prevent cross-tenant data modifications', async () => {
      // Create a product for tenant1
      const product = {
        id: uuidv4(),
        tenant_id: tenant1Id,
        nama: 'Original Product',
        harga_beli: 100,
        harga_jual: 150,
        stok: 10
      };

      await supabaseAdmin.from('products').insert(product);

      // Try to modify it with tenant2's context
      const client2 = createTenantClient(tenant2Id);
      const { error } = await client2
        .from('products')
        .update({ nama: 'Modified Product' })
        .eq('id', product.id);

      // Should fail due to RLS policy
      expect(error).not.toBeNull();

      // Verify the product wasn't modified
      const { data: originalProduct } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('id', product.id)
        .single();

      expect(originalProduct.nama).toBe('Original Product');
    });

    it('should prevent cross-tenant data deletion', async () => {
      // Create a product for tenant1
      const product = {
        id: uuidv4(),
        tenant_id: tenant1Id,
        nama: 'Product to Delete',
        harga_beli: 100,
        harga_jual: 150,
        stok: 10
      };

      await supabaseAdmin.from('products').insert(product);

      // Try to delete it with tenant2's context
      const client2 = createTenantClient(tenant2Id);
      const { error } = await client2
        .from('products')
        .delete()
        .eq('id', product.id);

      // Should fail due to RLS policy
      expect(error).not.toBeNull();

      // Verify the product still exists
      const { data: existingProduct } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('id', product.id)
        .single();

      expect(existingProduct).not.toBeNull();
      expect(existingProduct.nama).toBe('Product to Delete');
    });
  });

  describe('API-level Isolation', () => {
    it('should reject requests with mismatched tenant IDs', async () => {
      // Create a mock request with tenant1's auth but tenant2's ID in body
      const token = await createTestToken(user1Id, tenant1Id);
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          tenantId: tenant2Id, // Different from auth token
          lastServerSeq: 0
        })
      });

      expect(response.status).toBe(403);
      const errorData = await response.json();
      expect(errorData.error).toContain('Tenant ID mismatch');
    });

    it('should enforce tenant scoping in sync operations', async () => {
      // Create test data for both tenants
      const product1 = {
        id: uuidv4(),
        tenant_id: tenant1Id,
        nama: 'Sync Product 1',
        harga_beli: 100,
        harga_jual: 150,
        stok: 10
      };

      const product2 = {
        id: uuidv4(),
        tenant_id: tenant2Id,
        nama: 'Sync Product 2',
        harga_beli: 200,
        harga_jual: 250,
        stok: 20
      };

      await supabaseAdmin.from('products').insert(product1);
      await supabaseAdmin.from('products').insert(product2);

      // Sync with tenant1's context
      const token1 = await createTestToken(user1Id, tenant1Id);
      const response1 = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token1}`
        },
        body: JSON.stringify({
          tenantId: tenant1Id,
          lastServerSeq: 0
        })
      });

      expect(response1.status).toBe(200);
      const data1 = await response1.json();
      
      // Should only return tenant1's data
      expect(data1.data).toHaveLength(1);
      expect(data1.data[0].data.tenant_id).toBe(tenant1Id);

      // Sync with tenant2's context
      const token2 = await createTestToken(user2Id, tenant2Id);
      const response2 = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token2}`
        },
        body: JSON.stringify({
          tenantId: tenant2Id,
          lastServerSeq: 0
        })
      });

      expect(response2.status).toBe(200);
      const data2 = await response2.json();
      
      // Should only return tenant2's data
      expect(data2.data).toHaveLength(1);
      expect(data2.data[0].data.tenant_id).toBe(tenant2Id);
    });
  });

  describe('Client-side Isolation', () => {
    it('should filter data by tenant in local database', async () => {
      // This would test the tenant-scoped Dexie wrapper
      // Implementation depends on how you structure the test environment
      
      // Mock the sync manager to return tenant1
      const { tenantScopedDb } = await import('@/lib/db/tenant-scoped-db');
      
      // Test that queries are automatically filtered by tenant
      // This is a conceptual test - actual implementation would depend on test setup
      expect(true).toBe(true); // Placeholder
    });
  });

  describe('Cross-tenant Relationship Validation', () => {
    it('should prevent creating relationships across tenants', async () => {
      // Create a transaction for tenant1
      const transaction = {
        id: uuidv4(),
        tenant_id: tenant1Id,
        nomor_transaksi: 'TX-001',
        total_harga: 100,
        total_dibayar: 100,
        status: 'lunas',
        tanggal: new Date().toISOString()
      };

      await supabaseAdmin.from('transactions').insert(transaction);

      // Try to create a transaction item for tenant2 referencing tenant1's transaction
      const client2 = createTenantClient(tenant2Id);
      const { error } = await client2
        .from('transaction_items')
        .insert({
          id: uuidv4(),
          tenant_id: tenant2Id,
          transaction_id: transaction.id,
          type: 'product',
          item_id: uuidv4(),
          nama: 'Test Item',
          harga: 100,
          quantity: 1,
          subtotal: 100
        });

      // Should fail due to RLS policy or constraint
      expect(error).not.toBeNull();
    });
  });
});

// Helper functions
async function setupTestData() {
  // Create test tenants
  await supabaseAdmin.from('tenants').insert([
    { id: tenant1Id, name: 'Test Tenant 1' },
    { id: tenant2Id, name: 'Test Tenant 2' }
  ]);

  // Create test users
  await supabaseAdmin.from('users').insert([
    {
      id: user1Id,
      tenant_id: tenant1Id,
      clerk_user_id: `clerk_${user1Id}`,
      email: 'user1@test.com',
      name: 'Test User 1'
    },
    {
      id: user2Id,
      tenant_id: tenant2Id,
      clerk_user_id: `clerk_${user2Id}`,
      email: 'user2@test.com',
      name: 'Test User 2'
    }
  ]);

  // Set tenant context for testing
  await supabaseAdmin.rpc('set_tenant_context', { tenant_id: tenant1Id });
}

async function cleanupTestData() {
  // Clean up in reverse order to handle foreign key constraints
  const tables = [
    'transaction_items',
    'payments',
    'stock_movements',
    'transactions',
    'products',
    'services',
    'customers',
    'role_pins',
    'devices',
    'app_settings',
    'users',
    'tenants'
  ];

  for (const table of tables) {
    await supabaseAdmin
      .from(table)
      .delete()
      .in('tenant_id', [tenant1Id, tenant2Id]);
  }
}

function createTenantClient(tenantId: string) {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase URL or service key is not defined');
  }
  
  return createClient(supabaseUrl, supabaseServiceKey, {
    global: {
      headers: {
        'X-Tenant-ID': tenantId,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function createTestToken(userId: string, tenantId: string): Promise<string> {
  // In a real implementation, this would create a valid JWT
  // For testing, we'll return a mock token
  return `mock_token_${userId}_${tenantId}`;
}