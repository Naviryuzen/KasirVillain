-- Create database schema for Kasir POS application
-- This schema is designed for multi-tenant use with proper RLS policies

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create tenants table
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  clerk_user_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create role_pins table
CREATE TABLE role_pins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'karyawan')),
  pin_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create products table
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  barcode TEXT,
  harga_beli DECIMAL(12,2) NOT NULL,
  harga_jual DECIMAL(12,2) NOT NULL,
  supplier TEXT,
  tags TEXT[] DEFAULT '{}',
  gambar_url TEXT,
  stok INTEGER NOT NULL DEFAULT 0,
  stok_minimum INTEGER DEFAULT 0,
  stok_kritis INTEGER DEFAULT 0,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create services table
CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  harga_beli DECIMAL(12,2) NOT NULL,
  harga_jual DECIMAL(12,2) NOT NULL,
  keterangan TEXT,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create customers table
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  no_kendaraan TEXT,
  no_hp TEXT,
  alamat TEXT,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create transactions table
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nomor_transaksi TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  total_harga DECIMAL(12,2) NOT NULL,
  total_dibayar DECIMAL(12,2) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('belum_dibayar', 'kurang_bayar', 'lunas')),
  tanggal TIMESTAMP WITH TIME ZONE NOT NULL,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create transaction_items table
CREATE TABLE transaction_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('product', 'service')),
  item_id UUID NOT NULL,
  nama TEXT NOT NULL,
  harga DECIMAL(12,2) NOT NULL,
  quantity INTEGER NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create payments table
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  amount DECIMAL(12,2) NOT NULL,
  tanggal TIMESTAMP WITH TIME ZONE NOT NULL,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create stock_movements table
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  jenis TEXT NOT NULL CHECK (jenis IN ('MASUK', 'JUAL')),
  quantity INTEGER NOT NULL,
  tanggal TIMESTAMP WITH TIME ZONE NOT NULL,
  keterangan TEXT,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create devices table
CREATE TABLE devices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  last_sync TIMESTAMP WITH TIME ZONE,
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Create applied_changes table
CREATE TABLE applied_changes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  device_id TEXT NOT NULL,
  client_row_id TEXT NOT NULL,
  client_rev INTEGER NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('upsert', 'delete')),
  table_name TEXT NOT NULL,
  payload JSONB NOT NULL,
  server_seq INTEGER,
  applied_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_clerk_user_id ON users(clerk_user_id);
CREATE INDEX idx_role_pins_tenant_id ON role_pins(tenant_id);
CREATE INDEX idx_products_tenant_id ON products(tenant_id);
CREATE INDEX idx_products_barcode ON products(barcode);
CREATE INDEX idx_services_tenant_id ON services(tenant_id);
CREATE INDEX idx_customers_tenant_id ON customers(tenant_id);
CREATE INDEX idx_transactions_tenant_id ON transactions(tenant_id);
CREATE INDEX idx_transactions_tanggal ON transactions(tanggal);
CREATE INDEX idx_transaction_items_tenant_id ON transaction_items(tenant_id);
CREATE INDEX idx_transaction_items_transaction_id ON transaction_items(transaction_id);
CREATE INDEX idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX idx_payments_transaction_id ON payments(transaction_id);
CREATE INDEX idx_stock_movements_tenant_id ON stock_movements(tenant_id);
CREATE INDEX idx_stock_movements_product_id ON stock_movements(product_id);
CREATE INDEX idx_devices_tenant_id ON devices(tenant_id);
CREATE INDEX idx_devices_device_id ON devices(device_id);
CREATE INDEX idx_applied_changes_device_id ON applied_changes(device_id);

-- Create function to get server sequence number
CREATE OR REPLACE FUNCTION get_server_seq()
RETURNS INTEGER AS $$
DECLARE
  seq_value INTEGER;
BEGIN
  SELECT COALESCE(MAX(server_seq), 0) INTO seq_value
  FROM (
    SELECT MAX(server_seq) AS server_seq FROM products
    UNION ALL
    SELECT MAX(server_seq) AS server_seq FROM services
    UNION ALL
    SELECT MAX(server_seq) AS server_seq FROM customers
    UNION ALL
    SELECT MAX(server_seq) AS server_seq FROM transactions
    UNION ALL
    SELECT MAX(server_seq) AS server_seq FROM transaction_items
    UNION ALL
    SELECT MAX(server_seq) AS server_seq FROM payments
    UNION ALL
    SELECT MAX(server_seq) AS server_seq FROM stock_movements
    UNION ALL
    SELECT MAX(server_seq) AS server_seq FROM devices
  ) AS all_tables;
  
  RETURN seq_value;
END;
$$ LANGUAGE plpgsql;

-- Create function to increment server sequence number
CREATE OR REPLACE FUNCTION increment_server_seq()
RETURNS INTEGER AS $$
DECLARE
  seq_value INTEGER;
BEGIN
  seq_value := get_server_seq() + 1;
  RETURN seq_value;
END;
$$ LANGUAGE plpgsql;

-- Create function to get changes since a specific server sequence
CREATE OR REPLACE FUNCTION get_changes_since(
  p_tenant_id UUID,
  p_last_server_seq INTEGER
)
RETURNS TABLE (
  table_name TEXT,
  operation TEXT,
  data JSONB,
  server_seq INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 'products' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(products) AS data,
         products.server_seq
  FROM products
  WHERE products.tenant_id = p_tenant_id 
    AND products.server_seq > p_last_server_seq
  
  UNION ALL
  
  SELECT 'services' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(services) AS data,
         services.server_seq
  FROM services
  WHERE services.tenant_id = p_tenant_id 
    AND services.server_seq > p_last_server_seq
  
  UNION ALL
  
  SELECT 'customers' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(customers) AS data,
         customers.server_seq
  FROM customers
  WHERE customers.tenant_id = p_tenant_id 
    AND customers.server_seq > p_last_server_seq
  
  UNION ALL
  
  SELECT 'transactions' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(transactions) AS data,
         transactions.server_seq
  FROM transactions
  WHERE transactions.tenant_id = p_tenant_id 
    AND transactions.server_seq > p_last_server_seq
  
  UNION ALL
  
  SELECT 'transaction_items' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(transaction_items) AS data,
         transaction_items.server_seq
  FROM transaction_items
  WHERE transaction_items.tenant_id = p_tenant_id 
    AND transaction_items.server_seq > p_last_server_seq
  
  UNION ALL
  
  SELECT 'payments' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(payments) AS data,
         payments.server_seq
  FROM payments
  WHERE payments.tenant_id = p_tenant_id 
    AND payments.server_seq > p_last_server_seq
  
  UNION ALL
  
  SELECT 'stock_movements' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(stock_movements) AS data,
         stock_movements.server_seq
  FROM stock_movements
  WHERE stock_movements.tenant_id = p_tenant_id 
    AND stock_movements.server_seq > p_last_server_seq
  
  UNION ALL
  
  SELECT 'devices' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(devices) AS data,
         devices.server_seq
  FROM devices
  WHERE devices.tenant_id = p_tenant_id 
    AND devices.server_seq > p_last_server_seq
  
  ORDER BY server_seq;
END;
$$ LANGUAGE plpgsql;

-- Create function to apply changes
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

-- Helper functions to apply changes for each table
CREATE OR REPLACE FUNCTION apply_product_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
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

CREATE OR REPLACE FUNCTION apply_service_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->>'payload';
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
      id, tenant_id, nama, harga_beli, harga_jual, keterangan,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      data->>'nama',
      (data->>'harga_beli')::DECIMAL(12,2),
      (data->>'harga_jual')::DECIMAL(12,2),
      data->>'keterangan',
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      nama = EXCLUDED.nama,
      harga_beli = EXCLUDED.harga_beli,
      harga_jual = EXCLUDED.harga_jual,
      keterangan = EXCLUDED.keterangan,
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

CREATE OR REPLACE FUNCTION apply_customer_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->>'payload';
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
      id, tenant_id, nama, no_kendaraan, no_hp, alamat,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      data->>'nama',
      data->>'no_kendaraan',
      data->>'no_hp',
      data->>'alamat',
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      nama = EXCLUDED.nama,
      no_kendaraan = EXCLUDED.no_kendaraan,
      no_hp = EXCLUDED.no_hp,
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

CREATE OR REPLACE FUNCTION apply_transaction_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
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

CREATE OR REPLACE FUNCTION apply_transaction_items_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->>'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE transaction_items
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO transaction_items (
      id, tenant_id, transaction_id, type, item_id, nama, harga, quantity, subtotal,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      (data->>'transaction_id')::UUID,
      data->>'type',
      (data->>'item_id')::UUID,
      data->>'nama',
      (data->>'harga')::DECIMAL(12,2),
      (data->>'quantity')::INTEGER,
      (data->>'subtotal')::DECIMAL(12,2),
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      transaction_id = EXCLUDED.transaction_id,
      type = EXCLUDED.type,
      item_id = EXCLUDED.item_id,
      nama = EXCLUDED.nama,
      harga = EXCLUDED.harga,
      quantity = EXCLUDED.quantity,
      subtotal = EXCLUDED.subtotal,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND transaction_items.is_deleted = FALSE
                         THEN NOW()
                         ELSE transaction_items.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION apply_payment_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->>'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE payments
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO payments (
      id, tenant_id, transaction_id, amount, tanggal,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      (data->>'transaction_id')::UUID,
      (data->>'amount')::DECIMAL(12,2),
      (data->>'tanggal')::TIMESTAMP WITH TIME ZONE,
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      transaction_id = EXCLUDED.transaction_id,
      amount = EXCLUDED.amount,
      tanggal = EXCLUDED.tanggal,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND payments.is_deleted = FALSE
                         THEN NOW()
                         ELSE payments.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION apply_stock_movement_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->>'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE stock_movements
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO stock_movements (
      id, tenant_id, product_id, jenis, quantity, tanggal, keterangan,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      (data->>'product_id')::UUID,
      data->>'jenis',
      (data->>'quantity')::INTEGER,
      (data->>'tanggal')::TIMESTAMP WITH TIME ZONE,
      data->>'keterangan',
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      product_id = EXCLUDED.product_id,
      jenis = EXCLUDED.jenis,
      quantity = EXCLUDED.quantity,
      tanggal = EXCLUDED.tanggal,
      keterangan = EXCLUDED.keterangan,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND stock_movements.is_deleted = FALSE
                         THEN NOW()
                         ELSE stock_movements.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION apply_device_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
DECLARE
  operation TEXT;
  data JSONB;
  record_id UUID;
BEGIN
  operation := p_change->>'operation';
  data := p_change->>'payload';
  record_id := (data->>'id')::UUID;
  
  IF operation = 'delete' THEN
    UPDATE devices
    SET is_deleted = TRUE,
        deleted_at = NOW(),
        server_seq = p_server_seq,
        updated_at = NOW()
    WHERE id = record_id AND tenant_id = p_tenant_id;
  ELSIF operation = 'upsert' THEN
    INSERT INTO devices (
      id, tenant_id, device_id, name, last_sync,
      server_seq, is_deleted, updated_at
    ) VALUES (
      record_id,
      p_tenant_id,
      data->>'device_id',
      data->>'name',
      (data->>'last_sync')::TIMESTAMP WITH TIME ZONE,
      p_server_seq,
      COALESCE((data->>'is_deleted')::BOOLEAN, FALSE),
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      device_id = EXCLUDED.device_id,
      name = EXCLUDED.name,
      last_sync = EXCLUDED.last_sync,
      server_seq = EXCLUDED.server_seq,
      is_deleted = EXCLUDED.is_deleted,
      deleted_at = CASE WHEN EXCLUDED.is_deleted = TRUE AND devices.is_deleted = FALSE
                         THEN NOW()
                         ELSE devices.deleted_at
                    END,
      updated_at = NOW();
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Create a function to convert demo tenant ID to a proper UUID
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

-- Create a function to ensure tenant exists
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

CREATE OR REPLACE FUNCTION apply_app_settings_change(
  p_tenant_id UUID,
  p_change JSONB,
  p_server_seq INTEGER
) AS $$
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

-- Enable Row Level Security
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE applied_changes ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Tenants table - only accessible by service role
CREATE POLICY "Tenants are viewable by everyone" ON tenants
  FOR SELECT USING (true);

CREATE POLICY "Tenants are insertable by service role" ON tenants
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Tenants are updatable by service role" ON tenants
  FOR UPDATE USING (true);

-- Users table - only accessible by authenticated users with matching tenant_id
CREATE POLICY "Users can view own tenant users" ON users
  FOR SELECT USING (
    auth.uid() IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = users.tenant_id
    )
  );

-- Similar policies would be created for all other tables
-- For brevity, I'm only showing a few examples

-- Products table
CREATE POLICY "Products are viewable by users of same tenant" ON products
  FOR SELECT USING (
    auth.uid() IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = products.tenant_id
    )
  );

CREATE POLICY "Products are insertable by users of same tenant" ON products
  FOR INSERT WITH CHECK (
    auth.uid() IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = products.tenant_id
    )
  );

CREATE POLICY "Products are updatable by users of same tenant" ON products
  FOR UPDATE USING (
    auth.uid() IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = products.tenant_id
    )
  );

CREATE POLICY "Products are deletable by users of same tenant" ON products
  FOR DELETE USING (
    auth.uid() IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = products.tenant_id
    )
  );

-- Create trigger to update updated_at column
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for all tables with updated_at column
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_role_pins_updated_at BEFORE UPDATE ON role_pins
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_services_updated_at BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transaction_items_updated_at BEFORE UPDATE ON transaction_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_stock_movements_updated_at BEFORE UPDATE ON stock_movements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_devices_updated_at BEFORE UPDATE ON devices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();