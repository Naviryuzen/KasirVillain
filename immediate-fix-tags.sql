-- IMMEDIATE FIX FOR SYNC ERRORS
-- Run this script directly in the Supabase SQL Editor to fix the sync issues immediately

-- First, let's check if the functions exist and what their current definitions are
-- (You can uncomment these lines to check the current functions)
-- SELECT routine_definition FROM information_schema.routines WHERE routine_name = 'apply_product_change';
-- SELECT routine_definition FROM information_schema.routines WHERE routine_name = 'apply_transaction_change';

-- Fix 0: Add missing is_deleted and deleted_at columns to app_settings table
ALTER TABLE app_settings
ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Fix 1: Drop and recreate the apply_product_change function with proper type conversion
DROP FUNCTION IF EXISTS apply_product_change(p_tenant_id UUID, p_change JSONB, p_server_seq INTEGER);

CREATE OR REPLACE FUNCTION apply_product_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) RETURNS VOID AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE products
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO products (
      id, tenant_id, nama, barcode, harga_beli, harga_jual,
      supplier, tags, gambar_url, stok, stok_minimum, stok_kritis,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      data->>'nama',
      data->>'barcode',
      (data->>'harga_beli')::DECIMAL(12,2),
      (data->>'harga_jual')::DECIMAL(12,2),
      data->>'supplier',
      CASE
        WHEN jsonb_typeof(data->'tags') = 'array' THEN
          ARRAY(SELECT jsonb_array_elements_text(data->'tags'))
        ELSE '{}'
      END,
      data->>'gambar_url',
      (data->>'stok')::INTEGER,
      COALESCE((data->>'stok_minimum')::INTEGER, 0),
      COALESCE((data->>'stok_kritis')::INTEGER, 0),
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      nama = EXCLUDED.nama,
      barcode = EXCLUDED.barcode,
      harga_beli = EXCLUDED.harga_beli,
      harga_jual = EXCLUDED.harga_jual,
      supplier = EXCLUDED.supplier,
      tags = EXCLUDED.tags,
      gambar_url = EXCLUDED.gambar_url,
      stok = EXCLUDED.stok,
      stok_minimum = EXCLUDED.stok_minimum,
      stok_kritis = EXCLUDED.stok_kritis,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND products.is_deleted = FALSE
                         THEN NOW()
                         ELSE products.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Fix 2: Drop and recreate the apply_transaction_change function to handle null values and numeric overflow
DROP FUNCTION IF EXISTS apply_transaction_change(p_tenant_id UUID, p_change JSONB, p_server_seq INTEGER);

CREATE OR REPLACE FUNCTION apply_transaction_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) RETURNS VOID AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE transactions
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO transactions (
      id, tenant_id, nomor_transaksi, customer_id, total_harga, total_dibayar,
      status, tanggal, server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      data->>'nomor_transaksi',
      CASE
        WHEN data->>'customer_id' IS NOT NULL AND data->>'customer_id' != '' THEN
          (data->>'customer_id')::UUID
        ELSE NULL
      END,
      COALESCE((data->>'total_harga')::DECIMAL, 0)::DECIMAL(12,2),
      COALESCE((data->>'total_dibayar')::DECIMAL, 0)::DECIMAL(12,2),
      data->>'status',
      CASE
        WHEN data->>'tanggal' IS NOT NULL AND data->>'tanggal' != '' THEN
          (data->>'tanggal')::TIMESTAMP WITH TIME ZONE
        ELSE NOW()
      END,
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      nomor_transaksi = EXCLUDED.nomor_transaksi,
      customer_id = EXCLUDED.customer_id,
      total_harga = EXCLUDED.total_harga,
      total_dibayar = EXCLUDED.total_dibayar,
      status = EXCLUDED.status,
      tanggal = EXCLUDED.tanggal,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND transactions.is_deleted = FALSE
                         THEN NOW()
                         ELSE transactions.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Fix 2.1: Create the apply_service_change function to handle service sync
DROP FUNCTION IF EXISTS apply_service_change(p_tenant_id UUID, p_change JSONB, p_server_seq INTEGER);

CREATE OR REPLACE FUNCTION apply_service_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) RETURNS VOID AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE services
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO services (
      id, tenant_id, nama, deskripsi, harga, durasi, kategori,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      data->>'nama',
      data->>'deskripsi',
      (data->>'harga')::DECIMAL(12,2),
      (data->>'durasi')::INTEGER,
      data->>'kategori',
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      nama = EXCLUDED.nama,
      deskripsi = EXCLUDED.deskripsi,
      harga = EXCLUDED.harga,
      durasi = EXCLUDED.durasi,
      kategori = EXCLUDED.kategori,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND services.is_deleted = FALSE
                         THEN NOW()
                         ELSE services.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Fix 2.2: Create the apply_customer_change function to handle customer sync
DROP FUNCTION IF EXISTS apply_customer_change(p_tenant_id UUID, p_change JSONB, p_server_seq INTEGER);

CREATE OR REPLACE FUNCTION apply_customer_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) RETURNS VOID AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE customers
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO customers (
      id, tenant_id, nama, email, telepon, alamat,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      data->>'nama',
      data->>'email',
      data->>'telepon',
      data->>'alamat',
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      nama = EXCLUDED.nama,
      email = EXCLUDED.email,
      telepon = EXCLUDED.telepon,
      alamat = EXCLUDED.alamat,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND customers.is_deleted = FALSE
                         THEN NOW()
                         ELSE customers.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Fix 3: Create a function to convert demo tenant ID to a proper UUID
CREATE OR REPLACE FUNCTION demo_tenant_to_uuid(p_tenant_id TEXT)
RETURNS UUID AS $$
BEGIN
  -- If the tenant_id is "demo-tenant", return a fixed UUID
  IF p_tenant_id = 'demo-tenant' THEN
    RETURN '00000000-0000-0000-0000-000000000001'::UUID;
  END IF;
  
  -- Otherwise, try to cast to UUID (will throw an error if invalid)
  RETURN p_tenant_id::UUID;
EXCEPTION
  WHEN invalid_text_representation THEN
    -- If it's not a valid UUID, generate one from the text
    RETURN md5(p_tenant_id || 'kasirpos-salt')::UUID;
END;
$$ LANGUAGE plpgsql;

-- Fix 3.1: Create a function to ensure tenant exists
CREATE OR REPLACE FUNCTION ensure_tenant_exists(p_tenant_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Check if tenant exists
  IF NOT EXISTS (SELECT 1 FROM tenants WHERE id = p_tenant_id) THEN
    -- Create the tenant if it doesn't exist
    INSERT INTO tenants (id, name, created_at, updated_at)
    VALUES (p_tenant_id, 'Demo Tenant', NOW(), NOW());
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Fix 4: Create the apply_app_settings_change function to handle settings sync
DROP FUNCTION IF EXISTS apply_app_settings_change(p_tenant_id UUID, p_change JSONB, p_server_seq INTEGER);

CREATE OR REPLACE FUNCTION apply_app_settings_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) RETURNS VOID AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->'payload';
  record_id := demo_tenant_to_uuid(data->>'tenant_id');
  
  -- Ensure the tenant exists
  PERFORM ensure_tenant_exists(record_id);
  
  IF operation = 'delete' THEN
    UPDATE app_settings
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE tenant_id = record_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO app_settings (
      tenant_id, struk_header, struk_footer, paper_width,
      store_name, store_phone, store_email, store_website, store_address,
      tax_rate, currency, auto_sync, sync_interval, sync_url, sync_key,
      dark_mode, compact_mode, notifications, updated_at
    ) VALUES (
      record_id,
      data->>'struk_header',
      data->>'struk_footer',
      (data->>'paper_width')::INTEGER,
      data->>'store_name',
      data->>'store_phone',
      data->>'store_email',
      data->>'store_website',
      data->>'store_address',
      (data->>'tax_rate')::DECIMAL,
      data->>'currency',
      (data->>'auto_sync')::BOOLEAN,
      (data->>'sync_interval')::INTEGER,
      data->>'sync_url',
      data->>'sync_key',
      (data->>'dark_mode')::BOOLEAN,
      (data->>'compact_mode')::BOOLEAN,
      (data->>'notifications')::BOOLEAN,
      NOW()
    )
    ON CONFLICT (tenant_id) DO UPDATE SET
      struk_header = EXCLUDED.struk_header,
      struk_footer = EXCLUDED.struk_footer,
      paper_width = EXCLUDED.paper_width,
      store_name = EXCLUDED.store_name,
      store_phone = EXCLUDED.store_phone,
      store_email = EXCLUDED.store_email,
      store_website = EXCLUDED.store_website,
      store_address = EXCLUDED.store_address,
      tax_rate = EXCLUDED.tax_rate,
      currency = EXCLUDED.currency,
      auto_sync = EXCLUDED.auto_sync,
      sync_interval = EXCLUDED.sync_interval,
      sync_url = EXCLUDED.sync_url,
      sync_key = EXCLUDED.sync_key,
      dark_mode = EXCLUDED.dark_mode,
      compact_mode = EXCLUDED.compact_mode,
      notifications = EXCLUDED.notifications,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Fix 4: Update the apply_changes function to handle app_settings
DROP FUNCTION IF EXISTS apply_changes(p_tenant_id UUID, p_table_name TEXT, p_changes JSONB);

CREATE OR REPLACE FUNCTION apply_changes(
  p_tenant_id UUID,
  p_table_name TEXT,
  p_changes JSONB
)
RETURNS JSONB AS $$
DECLARE
  change_record JSONB;
  results JSONB := '[]'::JSONB;
  result JSONB;
  new_server_seq INTEGER;
BEGIN
  -- Get new server sequence
  new_server_seq := increment_server_seq();
  
  -- Process each change
  FOR change_record IN SELECT * FROM jsonb_array_elements(p_changes)
  LOOP
    result := NULL;
    
    -- Apply change based on table name
    IF p_table_name = 'products' THEN
      PERFORM apply_product_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'services' THEN
      PERFORM apply_service_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'customers' THEN
      PERFORM apply_customer_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'transactions' THEN
      PERFORM apply_transaction_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'transaction_items' THEN
      PERFORM apply_transaction_items_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'payments' THEN
      PERFORM apply_payment_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'stock_movements' THEN
      PERFORM apply_stock_movement_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'devices' THEN
      PERFORM apply_device_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSIF p_table_name = 'app_settings' THEN
      PERFORM apply_app_settings_change(p_tenant_id, change_record, new_server_seq);
      result := jsonb_build_object('success', true, 'server_seq', new_server_seq);
    ELSE
      result := jsonb_build_object('success', false, 'error', 'Unknown table: ' || p_table_name);
    END IF;
    
    -- Add result to results array
    results := results || result;
  END LOOP;
  
  RETURN results;
END;
$$ LANGUAGE plpgsql;

-- Verify the functions were created correctly
SELECT routine_name, routine_definition 
FROM information_schema.routines 
WHERE routine_name = 'apply_product_change' 
AND routine_schema = 'public';

-- Test the function with a sample product (optional)
-- Uncomment the following lines to test if the function works correctly
/*
DO $$
DECLARE
  test_tenant_id UUID := '00000000-0000-0000-0000-000000000000'::UUID;
  test_result BOOLEAN;
BEGIN
  -- Test with empty tags array
  PERFORM apply_product_change(
    test_tenant_id,
    '{"operation": "upsert", "payload": {"id": "00000000-0000-0000-0000-000000000001", "nama": "Test Product", "barcode": "123456", "harga_beli": 1000, "harga_jual": 1500, "tags": [], "stok": 10}}'::JSONB,
    1
  );
  
  -- Test with tags array containing values
  PERFORM apply_product_change(
    test_tenant_id,
    '{"operation": "upsert", "payload": {"id": "00000000-0000-0000-0000-000000000002", "nama": "Test Product 2", "barcode": "789012", "harga_beli": 2000, "harga_jual": 2500, "tags": ["tag1", "tag2", "tag3"], "stok": 20}}'::JSONB,
    2
  );
  
  RAISE NOTICE 'Function test completed successfully';
END $$;
*/