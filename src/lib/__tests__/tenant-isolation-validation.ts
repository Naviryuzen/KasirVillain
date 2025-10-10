/**
 * Tenant Isolation Validation Script
 * This script can be run to validate that tenant isolation is working correctly
 * 
 * Usage: npx ts-node src/lib/__tests__/tenant-isolation-validation.ts
 */

import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';

// Test configuration
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase environment variables');
  console.error('   Required: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

// Create admin client for test setup
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Test data
const tenant1Id = uuidv4();
const tenant2Id = uuidv4();
const user1Id = uuidv4();
const user2Id = uuidv4();

interface TestResult {
  testName: string;
  passed: boolean;
  message: string;
  details?: any;
}

const results: TestResult[] = [];

function addResult(testName: string, passed: boolean, message: string, details?: any) {
  results.push({ testName, passed, message, details });
  console.log(`${passed ? '✅' : '❌'} ${testName}: ${message}`);
  if (details) {
    console.log(`   Details:`, details);
  }
}

async function setupTestData() {
  console.log('🔧 Setting up test data...');
  
  try {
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

    console.log('✅ Test data setup complete');
  } catch (error) {
    console.error('❌ Failed to set up test data:', error);
    throw error;
  }
}

async function cleanupTestData() {
  console.log('🧹 Cleaning up test data...');
  
  try {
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

    console.log('✅ Test data cleanup complete');
  } catch (error) {
    console.error('❌ Failed to clean up test data:', error);
  }
}

function createTenantClient(tenantId: string) {
  return createClient(supabaseUrl!, supabaseServiceKey!, {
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

async function testDatabaseIsolation() {
  console.log('\n🔍 Testing Database-level Isolation...');
  
  try {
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

    if (error1) {
      addResult('Database Isolation - Read', false, 'Failed to query products', error1);
    } else {
      const isIsolated = products1?.length === 1 && 
                       products1[0].tenant_id === tenant1Id &&
                       products1[0].nama === 'Product Tenant 1';
      
      addResult(
        'Database Isolation - Read', 
        isIsolated, 
        isIsolated ? 'Tenant 1 can only see their own data' : 'Data leakage detected',
        { tenant1Data: products1 }
      );
    }

    // Test that client2 can only see tenant2's data
    const { data: products2, error: error2 } = await client2
      .from('products')
      .select('*');

    if (error2) {
      addResult('Database Isolation - Read (Tenant 2)', false, 'Failed to query products', error2);
    } else {
      const isIsolated = products2?.length === 1 && 
                       products2[0].tenant_id === tenant2Id &&
                       products2[0].nama === 'Product Tenant 2';
      
      addResult(
        'Database Isolation - Read (Tenant 2)', 
        isIsolated, 
        isIsolated ? 'Tenant 2 can only see their own data' : 'Data leakage detected',
        { tenant2Data: products2 }
      );
    }

    // Test cross-tenant modification prevention
    const { error: updateError } = await client2
      .from('products')
      .update({ nama: 'Modified Product' })
      .eq('id', product1.id);

    const modificationBlocked = updateError !== null;
    addResult(
      'Database Isolation - Update', 
      modificationBlocked, 
      modificationBlocked ? 'Cross-tenant updates blocked' : 'Cross-tenant updates allowed',
      { error: updateError }
    );

    // Test cross-tenant deletion prevention
    const { error: deleteError } = await client2
      .from('products')
      .delete()
      .eq('id', product1.id);

    const deletionBlocked = deleteError !== null;
    addResult(
      'Database Isolation - Delete', 
      deletionBlocked, 
      deletionBlocked ? 'Cross-tenant deletions blocked' : 'Cross-tenant deletions allowed',
      { error: deleteError }
    );

  } catch (error) {
    addResult('Database Isolation', false, 'Test failed with error', error);
  }
}

async function testCrossTenantRelationships() {
  console.log('\n🔗 Testing Cross-tenant Relationship Validation...');
  
  try {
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

    const relationshipBlocked = error !== null;
    addResult(
      'Cross-tenant Relationships', 
      relationshipBlocked, 
      relationshipBlocked ? 'Cross-tenant relationships blocked' : 'Cross-tenant relationships allowed',
      { error }
    );

  } catch (error) {
    addResult('Cross-tenant Relationships', false, 'Test failed with error', error);
  }
}

async function testRLSPolicies() {
  console.log('\n🛡️ Testing RLS Policies...');
  
  try {
    // Test the RLS policy validation function
    const { data, error } = await supabaseAdmin
      .rpc('test_tenant_isolation', { test_tenant_id: tenant1Id });

    if (error) {
      addResult('RLS Policies', false, 'Failed to test RLS policies', error);
    } else {
      // Check if all tables are properly isolated
      const allIsolated = data?.every((result: any) => 
        result.isolation_status === 'ISOLATED' && result.record_count === 0
      );
      
      addResult(
        'RLS Policies', 
        allIsolated, 
        allIsolated ? 'All tables properly isolated' : 'RLS policy violations detected',
        data
      );
    }

    // Test cross-tenant relationship validation
    const { data: relationshipData, error: relationshipError } = await supabaseAdmin
      .rpc('validate_cross_tenant_relationships');

    if (relationshipError) {
      addResult('RLS Relationship Validation', false, 'Failed to validate relationships', relationshipError);
    } else {
      const noViolations = relationshipData?.every((result: any) => result.violation_count === 0);
      
      addResult(
        'RLS Relationship Validation', 
        noViolations, 
        noViolations ? 'No cross-tenant relationship violations' : 'Cross-tenant relationship violations detected',
        relationshipData
      );
    }

  } catch (error) {
    addResult('RLS Policies', false, 'Test failed with error', error);
  }
}

async function printSummary() {
  console.log('\n📊 Test Summary:');
  console.log('================');
  
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  
  console.log(`Passed: ${passed}/${total}`);
  
  if (passed === total) {
    console.log('🎉 All tests passed! Tenant isolation is working correctly.');
  } else {
    console.log('⚠️ Some tests failed. Please review the issues above.');
    
    console.log('\nFailed Tests:');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  - ${r.testName}: ${r.message}`);
    });
  }
  
  console.log('\nRecommendations:');
  if (passed < total) {
    console.log('  1. Ensure the tenant isolation migration has been applied');
    console.log('  2. Verify RLS policies are enabled on all tables');
    console.log('  3. Check that tenant context is being set correctly');
    console.log('  4. Review API middleware for proper tenant validation');
  } else {
    console.log('  1. Continue to monitor for any potential security issues');
    console.log('  2. Run these tests regularly to ensure ongoing isolation');
    console.log('  3. Consider adding automated tests to your CI/CD pipeline');
  }
}

async function main() {
  console.log('🔐 Tenant Isolation Validation');
  console.log('===============================\n');
  
  try {
    await setupTestData();
    await testDatabaseIsolation();
    await testCrossTenantRelationships();
    await testRLSPolicies();
    await printSummary();
  } catch (error) {
    console.error('❌ Validation failed:', error);
  } finally {
    await cleanupTestData();
  }
}

// Run the validation
if (require.main === module) {
  main().catch(console.error);
}

export { main as validateTenantIsolation };