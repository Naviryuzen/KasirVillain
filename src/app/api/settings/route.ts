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

// GET - Retrieve settings for a tenant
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
      console.error('[settings] Supabase admin client not available');
      console.error('   Valid config:', isValidSupabaseConfig());
      return NextResponse.json(
        {
          error: 'Supabase admin client not available',
          details: 'Check your Supabase environment variables'
        },
        { status: 500 }
      );
    }

    const normalizedTenantId = normalizeTenantId(tenantId);

    console.log(
      `[settings] Fetching app settings for tenant ${tenantId} (normalized: ${normalizedTenantId}) from Supabase...`,
    );

    const { data, error } = await (supabaseAdmin as any)
      .from('app_settings')
      .select('*')
      .eq('tenant_id', normalizedTenantId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('[settings] Failed to fetch app settings', error);
      return NextResponse.json(
        {
          error: 'Failed to fetch app settings',
          details: error.message ?? 'Unknown error'
        },
        { status: 500 }
      );
    }

    console.log('[settings] Newest app settings fetched successfully', data);
    return NextResponse.json({
      success: true,
      data: data ?? null
    });
  } catch (error) {
    console.error('Error in GET /api/settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
});
// POST - Create or update settings for a tenant
export const POST = withTenantValidation(async (request: TenantRequest) => {
  try {
    const body = await request.json();
    const { settings } = body;
    const { tenantId } = request.tenantContext;

    // Don't allow tenantId to be overridden in the request body
    if (body.tenantId && body.tenantId !== tenantId) {
      return NextResponse.json({
        error: 'Tenant ID cannot be specified in request'
      }, { status: 403 });
    }

    if (!settings) {
      return NextResponse.json({
        error: 'Missing required field: settings'
      }, { status: 400 });
    }

    if (!supabaseAdmin) {
      console.error('[settings] Supabase admin client not available');
      console.error('   Valid config:', isValidSupabaseConfig());
      return NextResponse.json({
        error: 'Supabase admin client not available',
        details: 'Check your Supabase environment variables'
      }, { status: 500 });
    }

    const normalizedTenantId = normalizeTenantId(tenantId);

    // Ensure tenant_id is included in the settings
    const settingsWithTenant = {
      ...settings,
      tenant_id: normalizedTenantId,
      updated_at: new Date().toISOString()
    };
    const timestamp = new Date().toISOString();

    console.log(
      `[settings] Upserting app settings for tenant ${tenantId} (normalized: ${normalizedTenantId}) in Supabase...`,
    );
    console.log('[settings] Settings data received:', settings);
    
    // Check if settings already exist for this tenant
    const { data: existingSettings, error: fetchError } = await (supabaseAdmin as any)
      .from('app_settings')
      .select('*')
      .eq('tenant_id', normalizedTenantId)
      .maybeSingle();
    
    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('[settings] Failed to check existing app settings', fetchError);
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }
    
    let result;
    if (existingSettings) {
      console.log('[settings] Settings already exist, updating instead...');
      const updatePayload = {
        ...existingSettings,
        ...settings,
        tenant_id: normalizedTenantId,
        updated_at: timestamp
      };
      
      console.log('[settings] Update payload:', updatePayload);
      const { data: updated, error: updateError } = await (supabaseAdmin as any)
        .from('app_settings')
        .update(updatePayload)
        .eq('tenant_id', normalizedTenantId)
        .select()
        .maybeSingle();
      
      if (updateError) {
        console.error('[settings] Failed to update app settings', updateError);
        console.error('[settings] Error details:', JSON.stringify(updateError, null, 2));
        return NextResponse.json({
          error: updateError.message,
          details: updateError
        }, { status: 500 });
      }
      
      result = updated;
      console.log('[settings] Successfully updated settings:', result);
    } else {
      console.log('[settings] Settings do not exist, creating new record...');
      const insertPayload = {
        tenant_id: normalizedTenantId,
        ...settings,
        created_at: timestamp,
        updated_at: timestamp
      };
      
      console.log('[settings] Insert payload:', insertPayload);
      const { data: inserted, error: insertError } = await (supabaseAdmin as any)
        .from('app_settings')
        .insert(insertPayload)
        .select()
        .maybeSingle();
      
      if (insertError) {
        console.error('[settings] Failed to insert app settings', insertError);
        console.error('[settings] Error details:', JSON.stringify(insertError, null, 2));
        return NextResponse.json({
          error: insertError.message,
          details: insertError
        }, { status: 500 });
      }
      
      result = inserted;
      console.log('[settings] Successfully inserted settings:', result);
    }

    return NextResponse.json({
      success: true,
      message: existingSettings ? 'Settings updated successfully' : 'Settings created successfully',
      data: result
    });
  } catch (error) {
    console.error('Error in POST /api/settings:', error);
    console.error('[settings] Full error object:', JSON.stringify(error, null, 2));
    return NextResponse.json({
      error: 'Internal server error',
      details: error
    }, { status: 500 });
  }
});
