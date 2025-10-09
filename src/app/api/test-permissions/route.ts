import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

// Create a Supabase client with the service role key
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(request: NextRequest) {
  try {
    console.log('🔑 Testing service role permissions');
    
    // Test 1: Check if we can access the users table
    console.log('📋 Testing users table access');
    const { data: users, error: usersError } = await supabaseAdmin
      .from('users')
      .select('*')
      .limit(1);
    
    console.log('📋 Users table test result:', { users, usersError });
    
    // Test 2: Check if we can access the tenants table
    console.log('🏢 Testing tenants table access');
    const { data: tenants, error: tenantsError } = await supabaseAdmin
      .from('tenants')
      .select('*')
      .limit(1);
    
    console.log('🏢 Tenants table test result:', { tenants, tenantsError });
    
    // Test 3: Check if we can insert into the users table
    console.log('👤 Testing users table insert');
    const { data: insertResult, error: insertError } = await supabaseAdmin
      .from('users')
      .insert({
        tenant_id: '00000000-0000-0000-0000-000000000000',
        clerk_user_id: 'test_clerk_id',
        email: 'test@example.com',
        name: 'Test User'
      })
      .select()
      .single();
    
    console.log('👤 Users insert test result:', { insertResult, insertError });
    
    // Clean up the test record if it was created
    if (insertResult && !insertError) {
      console.log('🗑️ Cleaning up test record');
      await supabaseAdmin
        .from('users')
        .delete()
        .eq('id', insertResult.id);
    }
    
    // Test 4: Check RLS policies
    console.log('🔒 Checking RLS policies');
    const { data: policies, error: policiesError } = await supabaseAdmin
      .from('pg_policies')
      .select('*')
      .eq('tablename', 'users');
    
    console.log('🔒 RLS policies for users table:', { policies, policiesError });
    
    return NextResponse.json({
      success: true,
      tests: {
        usersAccess: { success: !usersError, error: usersError?.message },
        tenantsAccess: { success: !tenantsError, error: tenantsError?.message },
        usersInsert: { success: !insertError, error: insertError?.message },
        rlsPolicies: { count: policies?.length || 0, policies: policies?.map(p => p.policyname) || [] }
      }
    });
  } catch (error) {
    console.error('❌ Permission test error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}