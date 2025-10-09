import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

// Create a Supabase client with the service role key
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    console.log('👤 User API POST called');
    
    const { clerkUserId, email, name } = await request.json();
    console.log('👤 Creating user:', { clerkUserId, email, name });
    
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.error('❌ Missing or invalid authorization header');
      return NextResponse.json(
        { error: 'Missing or invalid authorization header' },
        { status: 401 }
      );
    }
    
    // Check if user already exists
    console.log('🔍 Checking if user exists');
    const { data: existingUser, error: fetchError } = await supabaseAdmin
      .from('users')
      .select('tenant_id')
      .eq('clerk_user_id', clerkUserId)
      .single();
    
    console.log('👤 User lookup result:', { existingUser, fetchError });
    
    if (fetchError && fetchError.code !== 'PGRST116') {
      // Error other than "not found"
      console.error('❌ Error checking existing user:', fetchError);
      return NextResponse.json(
        { error: fetchError.message },
        { status: 500 }
      );
    }
    
    if (existingUser) {
      // User already exists, return their tenant ID
      console.log('✅ User already exists, returning tenant ID');
      return NextResponse.json({ tenantId: existingUser.tenant_id });
    }
    
    // Create a new tenant for the user
    console.log('🏢 Creating new tenant');
    const { data: newTenant, error: tenantError } = await supabaseAdmin
      .from('tenants')
      .insert({ name: `${name || 'User'}'s Store` })
      .select()
      .single();
    
    console.log('🏢 Tenant creation result:', { newTenant, tenantError });
    
    if (tenantError) {
      console.error('❌ Error creating tenant:', tenantError);
      return NextResponse.json(
        { error: tenantError.message },
        { status: 500 }
      );
    }
    
    // Create the user record
    console.log('👤 Creating user record');
    const { data: newUser, error: userError } = await supabaseAdmin
      .from('users')
      .insert({
        tenant_id: newTenant.id,
        clerk_user_id: clerkUserId,
        email,
        name
      })
      .select()
      .single();
    
    console.log('👤 User creation result:', { newUser, userError });
    
    if (userError) {
      console.error('❌ Error creating user:', userError);
      return NextResponse.json(
        { error: userError.message },
        { status: 500 }
      );
    }
    
    // Create default app settings
    console.log('⚙️ Creating default app settings');
    await supabaseAdmin
      .from('app_settings')
      .insert({
        tenant_id: newTenant.id,
        store_name: `${name || 'User'}'s Store`
      });
    
    // Create default role pins
    console.log('🔐 Creating default role pins');
    await supabaseAdmin
      .from('role_pins')
      .insert([
        {
          tenant_id: newTenant.id,
          role: 'owner',
          pin_hash: '$2b$10$placeholder_hash_for_123456' // In production, you'd generate this properly
        },
        {
          tenant_id: newTenant.id,
          role: 'karyawan',
          pin_hash: '$2b$10$placeholder_hash_for_654321' // In production, you'd generate this properly
        }
      ]);
    
    console.log('✅ User setup completed successfully');
    return NextResponse.json({
      tenantId: newTenant.id,
      userId: newUser.id
    });
  } catch (error) {
    console.error('❌ User creation API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}