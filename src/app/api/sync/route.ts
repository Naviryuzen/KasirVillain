import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { withTenantValidation, createTenantScopedClient, withTenantFilter, TenantRequest } from '@/lib/middleware/tenant-context';

const SYNC_TABLES = ['products', 'services', 'customers', 'transactions', 'app_settings'] as const;
type SyncTable = (typeof SYNC_TABLES)[number];

type ChangeOperation = 'upsert' | 'delete';

class HttpError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface Change {
  operation: ChangeOperation;
  payload: Record<string, any>;
}

let cachedSupabaseAdmin: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (cachedSupabaseAdmin) {
    return cachedSupabaseAdmin;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    throw new HttpError('Supabase URL is not configured. Set NEXT_PUBLIC_SUPABASE_URL.', 500);
  }

  if (!serviceRoleKey) {
    throw new HttpError('Supabase service role key is not configured. Set SUPABASE_SERVICE_ROLE_KEY.', 500);
  }

  try {
    cachedSupabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    return cachedSupabaseAdmin;
  } catch (error) {
    console.error('[sync] Failed to initialize Supabase client', error);
    throw new HttpError('Failed to initialize Supabase client. Check Supabase configuration.', 500);
  }
}

function decodeJwtPayload(token: string): Record<string, any> | null {
  const segments = token.split('.');
  if (segments.length < 2) {
    return null;
  }

  try {
    let base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }

    const payload = Buffer.from(base64, 'base64').toString('utf8');
    return JSON.parse(payload);
  } catch (error) {
    console.error('[sync] Failed to decode JWT payload', error);
    return null;
  }
}

function extractBearerToken(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice('Bearer '.length).trim();
}

async function resolveTenantId(clerkUserId: string, token: string): Promise<string> {
  const supabase = getSupabaseAdmin();

  const { data: existingUser, error: userError } = await supabase
    .from('users')
    .select('tenant_id')
    .eq('clerk_user_id', clerkUserId)
    .single();

  if (!userError && existingUser) {
    return existingUser.tenant_id as string;
  }

  if (userError && userError.code !== 'PGRST116') {
    console.error('[sync] Failed to lookup tenant', userError);
    throw new HttpError('Failed to lookup tenant', 500);
  }

  const userInfo = decodeJwtPayload(token);
  if (!userInfo) {
    throw new HttpError('Invalid token', 401);
  }

  const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/api/user`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      clerkUserId: clerkUserId,
      email: userInfo.email ?? '',
      name: userInfo.name ?? userInfo.given_name ?? 'User',
    }),
  });

  if (!response.ok) {
    let errorBody: unknown;
    try {
      errorBody = await response.json();
    } catch {
      errorBody = null;
    }

    const message =
      typeof errorBody === 'object' && errorBody !== null && 'error' in errorBody
        ? String((errorBody as Record<string, unknown>).error)
        : response.statusText;

    throw new HttpError(`Failed to create user: ${message}`, 500);
  }

  const createdUser = await response.json();
  const tenantId = (createdUser as Record<string, unknown>).tenantId;

  if (typeof tenantId !== 'string' || tenantId.length === 0) {
    throw new HttpError('User creation response missing tenantId', 500);
  }

  return tenantId;
}

async function fetchTenantChanges(tenantId: string, lastServerSeq?: number) {
  const supabase = getSupabaseAdmin();
  const allChanges: Array<{ table_name: SyncTable; data: Record<string, unknown> }> = [];

  for (const tableName of SYNC_TABLES) {
    let query = supabase
      .from(tableName)
      .select('*')
      .eq('tenant_id', tenantId);
    
    // If we have a last server sequence, only get records updated since then
    if (lastServerSeq && lastServerSeq > 0) {
      // Convert timestamp to ISO string for comparison
      const lastSyncTime = new Date(lastServerSeq).toISOString();
      query = query.gt('updated_at', lastSyncTime);
    }
    
    const { data, error } = await query.order('updated_at', { ascending: false });

    if (error) {
      console.error(`[sync] Failed to fetch ${tableName} records`, error);
      continue;
    }

    if (data) {
      for (const record of data) {
        allChanges.push({
          table_name: tableName,
          data: record,
        });
      }
    }
  }

  return allChanges;
}

function sanitizeChanges(source: unknown, tableName?: string): Change[] {
  if (!Array.isArray(source)) {
    throw new HttpError('Changes must be an array', 400);
  }

  const canonicalOperations: Record<string, ChangeOperation> = {
    upsert: 'upsert',
    update: 'upsert',
    create: 'upsert',
    delete: 'delete',
  };

  return source.map((entry) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new HttpError('Each change must be an object', 400);
    }

    const operation = (entry as Record<string, unknown>).operation;
    let payload = (entry as Record<string, unknown>).payload;

    if (typeof operation !== 'string') {
      throw new HttpError('Change operation must be a string', 400);
    }

    const canonical = canonicalOperations[operation.toLowerCase()];
    if (!canonical) {
      throw new HttpError(`Unsupported operation: ${operation}`, 400);
    }

    if (typeof payload !== 'object' || payload === null) {
      throw new HttpError('Change payload must be an object', 400);
    }

    // Remove email field from customers table payload as it doesn't exist in the database schema
    if (tableName === 'customers' && typeof payload === 'object' && 'email' in payload) {
      const { email, ...payloadWithoutEmail } = payload as Record<string, any>;
      payload = payloadWithoutEmail;
    }

    // Normalize services payload to use keterangan instead of deskripsi to match database schema
    if (tableName === 'services' && typeof payload === 'object') {
      const typedPayload = payload as Record<string, any>;
      if ('deskripsi' in typedPayload) {
        const { deskripsi, ...payloadWithoutDeskripsi } = typedPayload;
        payload =
          'keterangan' in payloadWithoutDeskripsi
            ? payloadWithoutDeskripsi
            : { ...payloadWithoutDeskripsi, keterangan: deskripsi };
      }
    }

    return {
      operation: canonical,
      payload: payload as Record<string, any>,
    };
  });
}

// Ensure RPC payloads always include the resolved tenant_id for tenant-scoped tables.
const TABLES_REQUIRING_TENANT_ID = new Set<string>(SYNC_TABLES);

// Attach the server-resolved tenant_id to each upsert payload before calling Supabase RPCs.
function attachTenantContextToChanges(changes: Change[], tableName: string, tenantId: string): Change[] {
  const shouldAttachTenant = TABLES_REQUIRING_TENANT_ID.has(tableName);

  return changes.map((change) => {
    if (change.operation !== 'upsert') {
      return change;
    }

    const payload = { ...change.payload };

    if (shouldAttachTenant) {
      const currentTenantId = payload.tenant_id;
      if (currentTenantId !== tenantId) {
        payload.tenant_id = tenantId;
      }
    }

    return {
      ...change,
      payload,
    };
  });
}

async function attemptRpcApplyChanges(tableName: string, tenantId: string, changes: Change[]) {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.rpc('apply_changes', {
    p_tenant_id: tenantId,
    p_table_name: tableName,
    p_changes: changes,
  });

  if (!error) {
    return data;
  }

  const code = (error.code ?? '').toUpperCase();
  const message = error.message ?? '';
  const details = typeof error.details === 'string' ? error.details : '';
  const isMissingRoutine =
    code === 'PGRST301' ||
    code === '42883' ||
    (message.toLowerCase().includes('apply_changes') && message.toLowerCase().includes('not'));

  if (isMissingRoutine) {
    console.warn('[sync] apply_changes function not found, falling back to direct table operations');
    return null;
  }

  const combinedMessage = `${message} ${details}`.toLowerCase();
  const isColumnMismatch =
    code === '42703' || (combinedMessage.includes('column') && combinedMessage.includes('does not exist'));

  if (isColumnMismatch) {
    console.warn(
      `[sync] apply_changes failed due to schema mismatch (${message || code}). Falling back to direct table operations`,
    );
    return null;
  }

  console.error('[sync] apply_changes RPC failed', error);
  throw new HttpError(`Failed to apply changes: ${message || 'Unknown error'}`, 500);
}

async function applyChangesDirectly(tableName: string, changes: Change[], tenantId: string) {
  const supabase = getSupabaseAdmin();
  const results: Array<{ success: boolean; error?: string }> = [];

  if (changes.length === 0) {
    return results;
  }

  // Special cases for different tables
  const isAppSettings = tableName === 'app_settings';
  const isCustomers = tableName === 'customers';

  for (const change of changes) {
    try {
      if (change.operation === 'upsert') {
        let payload = {
          ...change.payload,
          tenant_id: tenantId,
          updated_at: new Date().toISOString(),
        };
        
        // Remove email field from customers table as it doesn't exist in the schema
        if (isCustomers && 'email' in payload) {
          const { email, ...payloadWithoutEmail } = payload;
          payload = payloadWithoutEmail;
        }

        if (isAppSettings) {
          // For app_settings, just upsert using tenant_id
          const { error: upsertError } = await supabase.from(tableName).upsert(payload);
          if (upsertError) {
            throw upsertError;
          }
        } else if ('id' in payload && payload.id) {
          // For other tables with id field
          const { data: existing, error: lookupError } = await supabase
            .from(tableName)
            .select('id')
            .eq('id', payload.id)
            .single();

          if (lookupError && lookupError.code !== 'PGRST116') {
            throw lookupError;
          }

          if (existing) {
            const { error: updateError } = await supabase.from(tableName).update(payload).eq('id', payload.id);
            if (updateError) {
              throw updateError;
            }
          } else {
            const { error: insertError } = await supabase.from(tableName).insert(payload);
            if (insertError) {
              throw insertError;
            }
          }
        } else {
          const { error: insertError } = await supabase.from(tableName).insert(payload);
          if (insertError) {
            throw insertError;
          }
        }

        results.push({ success: true });
      } else if (change.operation === 'delete') {
        if (isAppSettings) {
          // For app_settings, delete using tenant_id
          const { error: deleteError } = await supabase
            .from(tableName)
            .delete()
            .eq('tenant_id', tenantId);

          if (deleteError) {
            throw deleteError;
          }
        } else {
          const recordId = change.payload?.id;
          if (!recordId) {
            throw new Error('Missing id for delete operation');
          }

          // Remove email field from delete payload for customers table
          let deletePayload = change.payload;
          if (isCustomers && 'email' in deletePayload) {
            const { email, ...payloadWithoutEmail } = deletePayload;
            deletePayload = payloadWithoutEmail;
          }

          const { error: deleteError } = await supabase
            .from(tableName)
            .update({
              is_deleted: true,
              deleted_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('id', recordId);

          if (deleteError) {
            throw deleteError;
          }
        }

        results.push({ success: true });
      } else {
        throw new Error(`Unsupported operation: ${change.operation}`);
      }
    } catch (error) {
      console.error(`[sync] Failed to process change for ${tableName}`, error);
      results.push({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return results;
}

export const POST = withTenantValidation(async (request: TenantRequest) => {
  try {
    let body: Record<string, any>;
    try {
      body = await request.json();
    } catch (error) {
      console.error('[sync] Failed to parse POST body', error);
      throw new HttpError('Invalid request body', 400);
    }

    const { lastServerSeq, tenantId: clientTenantId } = body;
    const { tenantId: authTenantId } = request.tenantContext;

    // Log the tenant IDs for debugging
    console.log('[sync] Tenant IDs:', {
      clientTenantId,
      authTenantId,
      match: clientTenantId === authTenantId
    });

    // Validate that the provided tenantId matches the authenticated user's tenant
    if (clientTenantId && clientTenantId !== authTenantId) {
      console.error('[sync] Tenant ID mismatch:', {
        client: clientTenantId,
        auth: authTenantId
      });
      throw new HttpError('Tenant ID mismatch', 403);
    }
    
    // Use the authenticated tenant ID for all operations
    const tenantId = authTenantId;

    const token = extractBearerToken(request);
    if (!token) {
      throw new HttpError('Missing or invalid authorization header', 401);
    }

    const changes = await fetchTenantChanges(tenantId, lastServerSeq);

    return NextResponse.json({ data: changes });
  } catch (error) {
    console.error('[sync] POST handler failed', error);
    const status = error instanceof HttpError ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Internal server error';

    return NextResponse.json({ error: message }, { status });
  }
});

export const PUT = withTenantValidation(async (request: TenantRequest) => {
  try {
    let body: Record<string, any>;
    try {
      body = await request.json();
    } catch (error) {
      console.error('[sync] Failed to parse PUT body', error);
      throw new HttpError('Invalid request body', 400);
    }

    const { tableName, changes, tenantId: clientTenantId } = body;
    const { tenantId: authTenantId } = request.tenantContext;

    // Log the tenant IDs for debugging
    console.log('[sync] PUT Tenant IDs:', {
      clientTenantId,
      authTenantId,
      match: clientTenantId === authTenantId
    });

    // Validate that the provided tenantId matches the authenticated user's tenant
    if (clientTenantId && clientTenantId !== authTenantId) {
      console.error('[sync] PUT Tenant ID mismatch:', {
        client: clientTenantId,
        auth: authTenantId
      });
      throw new HttpError('Tenant ID mismatch', 403);
    }
    
    // Use the authenticated tenant ID for all operations
    const tenantId = authTenantId;

    if (!tableName || typeof tableName !== 'string') {
      throw new HttpError('Missing tableName', 400);
    }

    const normalizedChanges = sanitizeChanges(changes, tableName);

    if (normalizedChanges.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    // Force all changes to use the authenticated tenant's ID
    const tenantScopedChanges = attachTenantContextToChanges(normalizedChanges, tableName, tenantId);

    const tablesRequiringDirectApply = new Set<SyncTable>(['services']);
    const shouldUseDirectApply = tablesRequiringDirectApply.has(tableName as SyncTable);

    if (!shouldUseDirectApply) {
      const rpcResult = await attemptRpcApplyChanges(tableName, tenantId, tenantScopedChanges);
      if (rpcResult !== null) {
        return NextResponse.json({ success: true, data: rpcResult });
      }
    }

    const fallbackResults = await applyChangesDirectly(tableName, tenantScopedChanges, tenantId);
    return NextResponse.json({ success: true, data: fallbackResults });
  } catch (error) {
    console.error('[sync] PUT handler failed', error);
    const status = error instanceof HttpError ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Internal server error';

    return NextResponse.json({ error: message }, { status });
  }
});
