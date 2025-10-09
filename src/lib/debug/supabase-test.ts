import { supabaseClient, supabaseAdmin, testSupabaseConnection } from '@/lib/db/supabase';

// Function to test Supabase connection and diagnose issues
export async function diagnoseSupabaseIssues() {
  console.log('=== Supabase Diagnosis ===');
  
  // 1. Check environment variables
  console.log('1. Checking environment variables:');
  console.log('NEXT_PUBLIC_SUPABASE_URL:', process.env.NEXT_PUBLIC_SUPABASE_URL ? 'Set' : 'Not set');
  console.log('NEXT_PUBLIC_SUPABASE_ANON_KEY:', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'Set' : 'Not set');
  console.log('SUPABASE_SERVICE_ROLE_KEY:', process.env.SUPABASE_SERVICE_ROLE_KEY ? 'Set' : 'Not set');
  
  // 2. Check if clients are created
  console.log('\n2. Checking Supabase clients:');
  console.log('supabaseClient:', supabaseClient ? 'Created' : 'Not created');
  console.log('supabaseAdmin:', supabaseAdmin ? 'Created' : 'Not created');
  
  // 3. Test basic connection
  console.log('\n3. Testing basic connection:');
  const connectionTest = await testSupabaseConnection();
  console.log('Connection test:', connectionTest ? 'Success' : 'Failed');
  
  // 4. Test database functions
  if (supabaseClient) {
    console.log('\n4. Testing database functions:');
    
    try {
      // Test get_server_seq function
      const { data: seqData, error: seqError } = await supabaseClient.rpc('get_server_seq');
      if (seqError) {
        console.error('get_server_seq function error:', seqError);
      } else {
        console.log('get_server_seq function result:', seqData);
      }
    } catch (error) {
      console.error('Error calling get_server_seq:', error);
    }
    
    try {
      // Test get_changes_since function
      const { data: changesData, error: changesError } = await supabaseClient.rpc('get_changes_since', {
        p_tenant_id: '00000000-0000-0000-0000-000000000000', // Dummy UUID for testing
        p_last_server_seq: 0
      } as any);
      if (changesError) {
        console.error('get_changes_since function error:', changesError);
      } else {
        console.log('get_changes_since function result:', changesData);
      }
    } catch (error) {
      console.error('Error calling get_changes_since:', error);
    }
  }
  
  // 5. Check if tables exist
  if (supabaseClient) {
    console.log('\n5. Checking if tables exist:');
    
    const tables = ['tenants', 'users', 'role_pins', 'products', 'services', 'customers'];
    
    for (const table of tables) {
      try {
        const { data, error } = await supabaseClient.from(table).select('id').limit(1);
        if (error) {
          console.error(`Table ${table} error:`, error.message);
        } else {
          console.log(`Table ${table}: Accessible`);
        }
      } catch (error) {
        console.error(`Error checking table ${table}:`, error);
      }
    }
  }
  
  console.log('\n=== End Diagnosis ===');
}

// Function to create a test tenant if needed
export async function createTestTenant() {
  if (!supabaseAdmin) {
    console.error('Supabase admin client not available');
    return null;
  }
  
  try {
    const { data, error } = await supabaseAdmin
      .from('tenants')
      .insert({ name: 'Test Tenant' } as any)
      .select()
      .single();
    
    if (error) {
      console.error('Error creating test tenant:', error);
      return null;
    }
    
    console.log('Test tenant created:', data);
    return data;
  } catch (error) {
    console.error('Error creating test tenant:', error);
    return null;
  }
}

// Function to check if database schema is applied
export async function checkDatabaseSchema() {
  if (!supabaseAdmin) {
    console.error('Supabase admin client not available');
    return false;
  }
  
  try {
    // Check if the get_server_seq function exists
    const { data: functionExists, error: functionError } = await supabaseAdmin
      .rpc('get_server_seq');
    
    if (functionError) {
      console.error('Database schema not properly applied. Missing functions:', functionError);
      return false;
    }
    
    console.log('Database schema appears to be properly applied');
    return true;
  } catch (error) {
    console.error('Error checking database schema:', error);
    return false;
  }
}