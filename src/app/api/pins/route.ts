import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { supabaseAdmin, isValidSupabaseConfig } from '@/lib/db/supabase';
import { withTenantValidation, TenantRequest } from '@/lib/middleware/tenant-context';

const DEMO_TENANT_UUID = '00000000-0000-0000-0000-000000000001';
const HASH_SALT = 'kasirpos-salt';
const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function hashToUuid(source: string): string {
  const hash = createHash('md5').update(`${source}${HASH_SALT}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20)}`;
}

// Mirror demo_tenant_to_uuid logic from the Supabase schema so non-UUID tenant identifiers map consistently.
function normalizeTenantId(rawTenantId: string): string {
  const trimmed = rawTenantId.trim();

  if (!trimmed) {
    throw new Error('Tenant ID is required');
  }

  if (trimmed === 'demo-tenant') {
    return DEMO_TENANT_UUID;
  }

  if (isUuid(trimmed)) {
    return trimmed;
  }

  return hashToUuid(trimmed);
}

// GET - Retrieve PINs for a tenant
export const GET = withTenantValidation(async (request: TenantRequest) => {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId');
    const { tenantId } = request.tenantContext;

    // Validate that the requested tenantId matches the authenticated user's tenant
    if (requestedTenantId && requestedTenantId !== tenantId) {
      return NextResponse.json({ error: 'Access denied: tenant mismatch' }, { status: 403 });
    }

    if (!supabaseAdmin) {
      console.error('❌ Supabase admin client not available');
      console.error('   Valid config:', isValidSupabaseConfig());
      return NextResponse.json({
        error: 'Supabase admin client not available',
        details: 'Check your Supabase environment variables'
      }, { status: 500 });
    }

    const normalizedTenantId = normalizeTenantId(tenantId);

    try {
      // Try to use RPC to get role pins for this tenant
      console.log(`🔍 Fetching role pins for tenant ${tenantId} with RPC...`);
      const { data, error } = await (supabaseAdmin as any)
        .rpc('get_role_pins', { p_tenant_id: normalizedTenantId });

      if (error) {
        console.error('Error with RPC function:', error);
        throw error;
      }

      // Transform the data to a more usable format
      const pins: Record<string, string> = {};
      (data as any[])?.forEach(pin => {
        pins[pin.role] = pin.pin_hash;
      });

      console.log(`✅ Role pins fetched via RPC:`, pins);
      return NextResponse.json({ data: pins });
    } catch (rpcError) {
      console.error('❌ RPC function not available or failed:', rpcError);
      
      // Fallback to direct query if RPC fails
      try {
        console.log(`🔄 Falling back to direct query for role pins...`);
        const { data: rolePins, error: fetchError } = await (supabaseAdmin as any)
          .from('role_pins')
          .select('*')
          .eq('tenant_id', normalizedTenantId);
        
        if (fetchError) {
          console.error('Error fetching role pins:', fetchError);
          return NextResponse.json({ error: fetchError.message }, { status: 500 });
        }

        // Transform the data to a more usable format
        const pins: Record<string, string> = {};
        (rolePins as any[])?.forEach(pin => {
          pins[pin.role] = pin.pin_hash;
        });

        console.log(`✅ Role pins fetched via direct query:`, pins);
        return NextResponse.json({ data: pins });
      } catch (fallbackError) {
        console.error('❌ Fallback query also failed:', fallbackError);
        
        // Return empty object as last resort
        return NextResponse.json({
          data: {},
          warning: 'Database connectivity issues, no pins available'
        });
      }
    }
  } catch (error) {
    console.error('Error in GET /api/pins:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
});

// POST - Create or update PINs for a tenant
export const POST = withTenantValidation(async (request: TenantRequest) => {
  try {
    const body = await request.json();
    const { role, pin } = body;
    const { tenantId } = request.tenantContext;

    // Don't allow tenantId to be overridden in the request body
    if (body.tenantId && body.tenantId !== tenantId) {
      return NextResponse.json({
        error: 'Tenant ID cannot be specified in request'
      }, { status: 403 });
    }

    if (!role || !pin) {
      return NextResponse.json({
        error: 'Missing required fields: role, pin'
      }, { status: 400 });
    }

    if (!['owner', 'karyawan'].includes(role)) {
      return NextResponse.json({
        error: 'Role must be either "owner" or "karyawan"'
      }, { status: 400 });
    }

    if (!supabaseAdmin) {
      console.error('❌ Supabase admin client not available');
      return NextResponse.json({
        error: 'Supabase admin client not available',
        details: 'Check your Supabase environment variables'
      }, { status: 500 });
    }

    const normalizedTenantId = normalizeTenantId(tenantId);

    try {
      // Try to use RPC to upsert the PIN
      console.log(`🔄 Upserting ${role} PIN with RPC function...`);
      const { data, error } = await (supabaseAdmin as any)
        .rpc('upsert_role_pin', {
          p_tenant_id: normalizedTenantId,
          p_role: role,
          p_pin_hash: pin
        });

      if (error) {
        console.error('Error with RPC function:', error);
        throw error;
      }

      console.log(`✅ ${role} PIN upserted via RPC:`, data);
      return NextResponse.json({
        message: `${role} PIN saved successfully`,
        data
      });
    } catch (rpcError) {
      console.error('❌ RPC function not available or failed:', rpcError);
      
      // Fallback to direct query if RPC fails
      try {
        console.log(`🔄 Falling back to direct query for ${role} PIN upsert...`);
        
        // Check if PIN already exists for this role and tenant
        let { data: existingPin, error: existingError } = await (supabaseAdmin as any)
          .from('role_pins')
          .select('*')
          .eq('tenant_id', normalizedTenantId)
          .eq('role', role)
          .single();
        
        let result;
        if (existingPin) {
          // Update existing PIN
          const { data, error } = await (supabaseAdmin as any)
            .from('role_pins')
            .update({
              pin_hash: pin,
              updated_at: new Date().toISOString()
            })
            .eq('id', (existingPin as any).id)
            .select()
            .single();

          if (error) {
            console.error('Error updating role pin:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
          }
          result = data;
          console.log(`✅ ${role} PIN updated via direct query:`, result);
        } else {
          // Create new PIN
          const { data, error } = await (supabaseAdmin as any)
            .from('role_pins')
            .insert({
              tenant_id: normalizedTenantId,
              role,
              pin_hash: pin
            })
            .select()
            .single();

          if (error) {
            console.error('Error creating role pin:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
          }
          result = data;
          console.log(`✅ ${role} PIN created via direct query:`, result);
        }

        return NextResponse.json({
          message: `${role} PIN saved successfully`,
          data: result
        });
      } catch (fallbackError) {
        console.error('❌ Fallback query also failed:', fallbackError);
        return NextResponse.json({
          error: 'Failed to save PIN due to database connectivity issues',
          details: fallbackError instanceof Error ? fallbackError.message : 'Unknown error'
        }, { status: 500 });
      }
    }
  } catch (error) {
    console.error('Error in POST /api/pins:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
});

// PUT - Verify PIN for a role
export const PUT = withTenantValidation(async (request: TenantRequest) => {
  try {
    const body = await request.json();
    const { role, pin } = body;
    const { tenantId } = request.tenantContext;

    // Don't allow tenantId to be overridden in the request body
    if (body.tenantId && body.tenantId !== tenantId) {
      return NextResponse.json({
        error: 'Tenant ID cannot be specified in request'
      }, { status: 403 });
    }

    if (!role || !pin) {
      return NextResponse.json({
        error: 'Missing required fields: role, pin'
      }, { status: 400 });
    }

    if (!['owner', 'karyawan'].includes(role)) {
      return NextResponse.json({
        error: 'Role must be either "owner" or "karyawan"'
      }, { status: 400 });
    }

    if (!supabaseAdmin) {
      console.error('❌ Supabase admin client not available');
      return NextResponse.json({
        error: 'Supabase admin client not available',
        details: 'Check your Supabase environment variables'
      }, { status: 500 });
    }

    const normalizedTenantId = normalizeTenantId(tenantId);

    try {
      // Try to use RPC to verify the PIN
      console.log(`🔍 Verifying ${role} PIN with RPC function...`);
      const { data, error } = await (supabaseAdmin as any)
        .rpc('verify_role_pin', {
          p_tenant_id: normalizedTenantId,
          p_role: role,
          p_pin: pin
        });

      if (error) {
        console.error('Error with RPC function:', error);
        throw error;
      }

      console.log(`✅ PIN verification via RPC successful:`, data);
      return NextResponse.json(data);
    } catch (rpcError) {
      console.error('❌ RPC function not available or failed:', rpcError);
      
      // Fallback to direct query if RPC fails
      try {
        console.log(`🔄 Falling back to direct query for ${role} PIN verification...`);
        let { data: rolePin, error: fetchError } = await (supabaseAdmin as any)
          .from('role_pins')
          .select('pin_hash')
          .eq('tenant_id', normalizedTenantId)
          .eq('role', role)
          .single();
        
        if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 is "not found" error
          console.error('Error fetching role pin:', fetchError);
          return NextResponse.json({ error: fetchError.message }, { status: 500 });
        }

        // If no PIN is found in Supabase, check against default PINs
        if (!rolePin) {
          console.log(`📋 No stored ${role} PIN found, checking against default PINs`);
          const defaultPins: Record<string, string> = {
            owner: '123456',
            karyawan: '654321'
          };
          
          const isValid = defaultPins[role] === pin;
          console.log(`Default ${role} PIN validation:`, { pin, isValid });
          
          return NextResponse.json({
            valid: isValid,
            source: 'default'
          });
        }

        // For now, we'll compare the plain text PINs
        // In a production environment, you would use bcrypt.compare()
        // Check if the stored pin_hash is actually a plain text PIN (for backward compatibility)
        const isPlainText = (rolePin as any).pin_hash &&
                          !((rolePin as any).pin_hash.startsWith('$2b$') ||
                            (rolePin as any).pin_hash.startsWith('$2$'));
        
        let isValid = false;
        if (isPlainText) {
          // Compare plain text PINs
          isValid = (rolePin as any).pin_hash === pin;
        } else {
          // In a real app, you would use bcrypt.compare(pin, storedPinHash)
          // For now, we'll check against default PINs as a fallback
          const defaultPins: Record<string, string> = {
            owner: '123456',
            karyawan: '654321'
          };
          isValid = defaultPins[role] === pin;
        }
        
        console.log(`Database ${role} PIN validation:`, {
          providedPin: pin,
          storedPin: (rolePin as any).pin_hash,
          isPlainText,
          isValid
        });
        
        return NextResponse.json({
          valid: isValid,
          source: 'database'
        });
      } catch (fallbackError) {
        console.error('❌ Fallback query also failed:', fallbackError);
        
        // Last resort - check against default PINs
        console.log(`📋 Last resort - checking ${role} PIN against defaults`);
        const defaultPins: Record<string, string> = {
          owner: '123456',
          karyawan: '654321'
        };
        
        const isValid = defaultPins[role] === pin;
        
        return NextResponse.json({
          valid: isValid,
          source: 'default',
          warning: 'Database connectivity issues, using default PINs'
        });
      }
    }
  } catch (error) {
    console.error('Error in PUT /api/pins:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
});
