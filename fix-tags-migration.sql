-- Migration script to fix the tags column type mismatch in apply_product_change function
-- This script updates the apply_product_change function to properly handle JSONB to TEXT[] conversion

-- Drop the existing function
DROP FUNCTION IF EXISTS apply_product_change(p_tenant_id UUID, p_change JSONB, p_server_seq INTEGER);

-- Recreate the function with the proper type conversion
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

-- Also update the version in supabase-schema.sql to match
-- This ensures that any future deployments use the correct version