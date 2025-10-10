import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Define an interface for the enhanced request with tenant context
export interface TenantRequest extends NextRequest {
  tenantContext: {
    tenantId: string;
    userId: string;
  };
}

// Supabase admin client for server-side operations
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/**
 * Validates tenant access and extracts tenant context from JWT token
 */
export async function validateTenantAccess(request: NextRequest): Promise<{
  tenantId: string | null;
  userId: string | null;
  error?: { status: number; message: string };
}> {
  try {
    // Extract authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        tenantId: null,
        userId: null,
        error: { status: 401, message: 'Missing or invalid authorization header' }
      };
    }

    const token = authHeader.slice('Bearer '.length).trim();
    
    // Decode JWT to get user information
    const jwtPayload = decodeJwtPayload(token);
    if (!jwtPayload) {
      return {
        tenantId: null,
        userId: null,
        error: { status: 401, message: 'Invalid token' }
      };
    }

    const clerkUserId = jwtPayload.sub;
    if (!clerkUserId) {
      return {
        tenantId: null,
        userId: null,
        error: { status: 401, message: 'Invalid user ID in token' }
      };
    }

    // Log the user ID for debugging
    console.log('[tenant-context] Validating access for clerk_user_id:', clerkUserId);

    // Look up user in database to get tenant_id
    const { data: userData, error: userError } = await supabaseAdmin
      .from('users')
      .select('tenant_id, id')
      .eq('clerk_user_id', clerkUserId)
      .single();

    if (userError || !userData) {
      console.error('[tenant-context] User lookup failed:', userError);
      return {
        tenantId: null,
        userId: null,
        error: { status: 403, message: 'User not found or not properly set up' }
      };
    }

    // Log the tenant ID for debugging
    console.log('[tenant-context] Found tenant_id:', userData.tenant_id);

    return {
      tenantId: userData.tenant_id,
      userId: userData.id
    };
  } catch (error) {
    console.error('Error validating tenant access:', error);
    return {
      tenantId: null,
      userId: null,
      error: { status: 500, message: 'Internal server error' }
    };
  }
}

/**
 * Middleware to wrap API handlers with tenant validation
 */
export function withTenantValidation(handler: Function) {
  return async (request: NextRequest, ...args: any[]) => {
    const { tenantId, userId, error } = await validateTenantAccess(request);
    
    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    // Ensure we have valid tenant and user IDs
    if (!tenantId || !userId) {
      return NextResponse.json(
        { error: 'Authentication failed: missing tenant or user context' },
        { status: 401 }
      );
    }

    // Add tenant context to the request without breaking the original request methods
    (request as TenantRequest).tenantContext = {
      tenantId,
      userId
    };

    // Call the original handler with the enhanced request
    return handler(request, ...args);
  };
}

/**
 * Helper function to decode JWT payload
 */
function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const segments = token.split('.');
    if (segments.length < 2) {
      return null;
    }

    let base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }

    const payload = Buffer.from(base64, 'base64').toString('utf8');
    return JSON.parse(payload);
  } catch (error) {
    console.error('Failed to decode JWT payload:', error);
    return null;
  }
}

/**
 * Creates a Supabase client with proper RLS context for the current tenant
 */
export function createTenantScopedClient(tenantId: string, token: string) {
  if (!tenantId || !token) {
    throw new Error('Tenant ID and token are required');
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Tenant-ID': tenantId,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

/**
 * Helper function to add tenant filtering to Supabase queries
 */
export function withTenantFilter(query: any, tenantId: string) {
  return query.eq('tenant_id', tenantId);
}

/**
 * Validates that a record belongs to the current tenant
 */
export async function validateRecordOwnership(
  tableName: string,
  recordId: string,
  tenantId: string
): Promise<{ valid: boolean; record?: any }> {
  try {
    const { data, error } = await supabaseAdmin
      .from(tableName)
      .select('*')
      .eq('id', recordId)
      .eq('tenant_id', tenantId)
      .single();

    if (error || !data) {
      return { valid: false };
    }

    return { valid: true, record: data };
  } catch (error) {
    console.error(`Error validating ${tableName} ownership:`, error);
    return { valid: false };
  }
}