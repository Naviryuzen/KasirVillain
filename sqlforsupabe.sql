-- =====================================================
-- Database Schema for Kasir POS Application
-- Multi-tenant architecture with Row Level Security (RLS)
-- =====================================================

-- Enable UUID extension for generating UUID primary keys
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- CORE TENANT AND USER MANAGEMENT
-- =====================================================

-- Tenants table for multi-tenant architecture
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Users table linking to Clerk authentication
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  clerk_user_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Role PINs for secondary authentication within the app
CREATE TABLE role_pins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'karyawan')),
  pin_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- App settings per tenant
CREATE TABLE app_settings (
  tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Receipt settings
  struk_header TEXT DEFAULT 'STRUK PEMBAYARAN',
  struk_footer TEXT DEFAULT 'Terima Kasih',
  paper_width INTEGER DEFAULT 58 CHECK (paper_width IN (58, 80)),
  
  -- Store information
  store_name TEXT,
  store_phone TEXT,
  store_email TEXT,
  store_website TEXT,
  store_address TEXT,
  
  -- Transaction settings
  tax_rate DECIMAL(5,2) DEFAULT 0,
  currency TEXT DEFAULT 'IDR',
  
  -- Sync settings
  auto_sync BOOLEAN DEFAULT true,
  sync_interval INTEGER DEFAULT 300, -- seconds
  sync_url TEXT,
  sync_key TEXT,
  
  -- UI preferences
  dark_mode BOOLEAN DEFAULT false,
  compact_mode BOOLEAN DEFAULT false,
  notifications BOOLEAN DEFAULT true,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PRODUCT AND SERVICE CATALOG
-- =====================================================

-- Products table
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Basic information
  nama TEXT NOT NULL,
  barcode TEXT,
  supplier TEXT,
  tags TEXT[] DEFAULT '{}',
  gambar_url TEXT,
  
  -- Pricing
  harga_beli DECIMAL(12,2) NOT NULL,
  harga_jual DECIMAL(12,2) NOT NULL,
  
  -- Stock management
  stok INTEGER NOT NULL DEFAULT 0,
  stok_minimum INTEGER DEFAULT 0,
  stok_kritis INTEGER DEFAULT 0,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Services table
CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Basic information
  nama TEXT NOT NULL,
  keterangan TEXT,
  
  -- Pricing
  harga_beli DECIMAL(12,2) NOT NULL,
  harga_jual DECIMAL(12,2) NOT NULL,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- =====================================================
-- CUSTOMER MANAGEMENT
-- =====================================================

-- Customers table
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Customer information
  nama TEXT NOT NULL,
  no_kendaraan TEXT,
  no_hp TEXT,
  alamat TEXT,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- =====================================================
-- TRANSACTIONS AND PAYMENTS
-- =====================================================

-- Transactions table
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Transaction details
  nomor_transaksi TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  
  -- Financial information
  total_harga DECIMAL(12,2) NOT NULL,
  total_dibayar DECIMAL(12,2) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('belum_dibayar', 'kurang_bayar', 'lunas')),
  
  -- Timestamps
  tanggal TIMESTAMP WITH TIME ZONE NOT NULL,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Transaction items table
CREATE TABLE transaction_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Link to transaction
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  
  -- Item details
  type TEXT NOT NULL CHECK (type IN ('product', 'service')),
  item_id UUID NOT NULL, -- References products.id or services.id
  nama TEXT NOT NULL,
  harga DECIMAL(12,2) NOT NULL,
  quantity INTEGER NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Payments table
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Link to transaction
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  
  -- Payment details
  amount DECIMAL(12,2) NOT NULL,
  tanggal TIMESTAMP WITH TIME ZONE NOT NULL,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- =====================================================
-- INVENTORY MANAGEMENT
-- =====================================================

-- Stock movements table
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Link to product
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  
  -- Movement details
  jenis TEXT NOT NULL CHECK (jenis IN ('MASUK', 'JUAL')),
  quantity INTEGER NOT NULL,
  tanggal TIMESTAMP WITH TIME ZONE NOT NULL,
  keterangan TEXT,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- =====================================================
-- SYNC AND DEVICE MANAGEMENT
-- =====================================================

-- Devices table for multi-device synchronization
CREATE TABLE devices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  
  -- Device information
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  last_sync TIMESTAMP WITH TIME ZONE,
  
  -- Sync fields
  server_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Applied changes table for tracking synchronized changes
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

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- User and tenant indexes
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_clerk_user_id ON users(clerk_user_id);
CREATE INDEX idx_role_pins_tenant_id ON role_pins(tenant_id);

-- Product and service indexes
CREATE INDEX idx_products_tenant_id ON products(tenant_id);
CREATE INDEX idx_products_barcode ON products(barcode);
CREATE INDEX idx_products_tags ON products USING GIN(tags);
CREATE INDEX idx_services_tenant_id ON services(tenant_id);

-- Customer indexes
CREATE INDEX idx_customers_tenant_id ON customers(tenant_id);

-- Transaction indexes
CREATE INDEX idx_transactions_tenant_id ON transactions(tenant_id);
CREATE INDEX idx_transactions_tanggal ON transactions(tanggal);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transaction_items_tenant_id ON transaction_items(tenant_id);
CREATE INDEX idx_transaction_items_transaction_id ON transaction_items(transaction_id);
CREATE INDEX idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX idx_payments_transaction_id ON payments(transaction_id);

-- Stock movement indexes
CREATE INDEX idx_stock_movements_tenant_id ON stock_movements(tenant_id);
CREATE INDEX idx_stock_movements_product_id ON stock_movements(product_id);

-- Device and sync indexes
CREATE INDEX idx_devices_tenant_id ON devices(tenant_id);
CREATE INDEX idx_devices_device_id ON devices(device_id);
CREATE INDEX idx_applied_changes_device_id ON applied_changes(device_id);

-- =====================================================
-- FUNCTIONS FOR SEQUENCE MANAGEMENT
-- =====================================================

-- Function to get current server sequence number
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

-- Function to increment and get new server sequence number
CREATE OR REPLACE FUNCTION increment_server_seq()
RETURNS INTEGER AS $$
DECLARE
  seq_value INTEGER;
BEGIN
  seq_value := get_server_seq() + 1;
  RETURN seq_value;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- FUNCTIONS FOR SYNCHRONIZATION
-- =====================================================

-- Function to get changes since a specific server sequence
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
  -- Products changes
  SELECT 'products' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(products) AS data,
         products.server_seq
  FROM products
  WHERE products.tenant_id = p_tenant_id 
    AND products.server_seq > p_last_server_seq
  
  UNION ALL
  
  -- Services changes
  SELECT 'services' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(services) AS data,
         services.server_seq
  FROM services
  WHERE services.tenant_id = p_tenant_id 
    AND services.server_seq > p_last_server_seq
  
  UNION ALL
  
  -- Customers changes
  SELECT 'customers' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(customers) AS data,
         customers.server_seq
  FROM customers
  WHERE customers.tenant_id = p_tenant_id 
    AND customers.server_seq > p_last_server_seq
  
  UNION ALL
  
  -- Transactions changes
  SELECT 'transactions' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(transactions) AS data,
         transactions.server_seq
  FROM transactions
  WHERE transactions.tenant_id = p_tenant_id 
    AND transactions.server_seq > p_last_server_seq
  
  UNION ALL
  
  -- Transaction items changes
  SELECT 'transaction_items' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(transaction_items) AS data,
         transaction_items.server_seq
  FROM transaction_items
  WHERE transaction_items.tenant_id = p_tenant_id 
    AND transaction_items.server_seq > p_last_server_seq
  
  UNION ALL
  
  -- Payments changes
  SELECT 'payments' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(payments) AS data,
         payments.server_seq
  FROM payments
  WHERE payments.tenant_id = p_tenant_id 
    AND payments.server_seq > p_last_server_seq
  
  UNION ALL
  
  -- Stock movements changes
  SELECT 'stock_movements' AS table_name, 
         CASE WHEN is_deleted THEN 'delete' ELSE 'upsert' END AS operation,
         to_jsonb(stock_movements) AS data,
         stock_movements.server_seq
  FROM stock_movements
  WHERE stock_movements.tenant_id = p_tenant_id 
    AND stock_movements.server_seq > p_last_server_seq
  
  UNION ALL
  
  -- Devices changes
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

-- Function to apply changes from client to server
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

CREATE OR REPLACE FUNCTION apply_transaction_items_change(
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

-- =====================================================
-- TRIGGERS FOR AUTOMATIC TIMESTAMP UPDATES
-- =====================================================

-- Function to update updated_at column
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

CREATE TRIGGER update_app_settings_updated_at BEFORE UPDATE ON app_settings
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

-- =====================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================

-- Enable RLS on all tables
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE applied_changes ENABLE ROW LEVEL SECURITY;

-- Tenants table policies
CREATE POLICY "Tenants are viewable by everyone" ON tenants
  FOR SELECT USING (true);

CREATE POLICY "Tenants are insertable by service role" ON tenants
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Tenants are updatable by service role" ON tenants
  FOR UPDATE USING (true);

-- Allow service role to bypass RLS completely
CREATE POLICY "Service role bypass RLS" ON tenants
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON users
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON role_pins
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON app_settings
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON products
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON services
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON customers
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON transactions
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON transaction_items
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON payments
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON stock_movements
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON devices
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role bypass RLS" ON applied_changes
  FOR ALL USING (auth.role() = 'service_role');

-- Users table policies
CREATE POLICY "Users can view own tenant users" ON users
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = users.tenant_id
    )
  );

CREATE POLICY "Users can insert users for own tenant" ON users
  FOR INSERT WITH CHECK (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = users.tenant_id
    )
  );

CREATE POLICY "Users can update users for own tenant" ON users
  FOR UPDATE USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = users.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON users
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Role pins table policies
CREATE POLICY "Role pins are viewable by users of same tenant" ON role_pins
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = role_pins.tenant_id
    )
  );

CREATE POLICY "Role pins are manageable by owners of same tenant" ON role_pins
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = role_pins.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON role_pins
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- App settings table policies
CREATE POLICY "App settings are viewable by users of same tenant" ON app_settings
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = app_settings.tenant_id
    )
  );

CREATE POLICY "App settings are manageable by owners of same tenant" ON app_settings
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = app_settings.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON app_settings
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Products table policies
CREATE POLICY "Products are viewable by users of same tenant" ON products
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = products.tenant_id
    )
  );

CREATE POLICY "Products are manageable by users of same tenant" ON products
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = products.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON products
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Services table policies
CREATE POLICY "Services are viewable by users of same tenant" ON services
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = services.tenant_id
    )
  );

CREATE POLICY "Services are manageable by users of same tenant" ON services
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = services.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON services
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Customers table policies
CREATE POLICY "Customers are viewable by users of same tenant" ON customers
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = customers.tenant_id
    )
  );

CREATE POLICY "Customers are manageable by users of same tenant" ON customers
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = customers.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON customers
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Transactions table policies
CREATE POLICY "Transactions are viewable by users of same tenant" ON transactions
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = transactions.tenant_id
    )
  );

CREATE POLICY "Transactions are manageable by users of same tenant" ON transactions
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = transactions.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON transactions
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Transaction items table policies
CREATE POLICY "Transaction items are viewable by users of same tenant" ON transaction_items
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = transaction_items.tenant_id
    )
  );

CREATE POLICY "Transaction items are manageable by users of same tenant" ON transaction_items
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = transaction_items.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON transaction_items
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Payments table policies
CREATE POLICY "Payments are viewable by users of same tenant" ON payments
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = payments.tenant_id
    )
  );

CREATE POLICY "Payments are manageable by users of same tenant" ON payments
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = payments.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON payments
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Stock movements table policies
CREATE POLICY "Stock movements are viewable by users of same tenant" ON stock_movements
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = stock_movements.tenant_id
    )
  );

CREATE POLICY "Stock movements are manageable by users of same tenant" ON stock_movements
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = stock_movements.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON stock_movements
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Devices table policies
CREATE POLICY "Devices are viewable by users of same tenant" ON devices
  FOR SELECT USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = devices.tenant_id
    )
  );

CREATE POLICY "Devices are manageable by users of same tenant" ON devices
  FOR ALL USING (
    auth.uid()::TEXT IN (
      SELECT clerk_user_id FROM users WHERE tenant_id = devices.tenant_id
    )
  );

-- Allow service role to bypass RLS for sync functions
CREATE POLICY "Allow service role for sync" ON devices
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Applied changes table policies
CREATE POLICY "Applied changes are viewable by everyone" ON applied_changes
  FOR SELECT USING (true);

CREATE POLICY "Applied changes are insertable by everyone" ON applied_changes
  FOR INSERT WITH CHECK (true);

-- =====================================================
-- VIEWS FOR REPORTING AND ANALYTICS
-- =====================================================

-- Sales summary view
CREATE VIEW sales_summary AS
SELECT 
  t.tenant_id,
  DATE_TRUNC('day', t.tanggal) AS sale_date,
  COUNT(*) AS transaction_count,
  SUM(t.total_harga) AS total_revenue,
  SUM(t.total_dibayar) AS total_paid,
  SUM(CASE WHEN t.status = 'belum_dibayar' THEN t.total_harga ELSE 0 END) AS unpaid_amount,
  SUM(CASE WHEN t.status = 'kurang_bayar' THEN (t.total_harga - t.total_dibayar) ELSE 0 END) AS underpaid_amount
FROM transactions t
WHERE t.is_deleted = FALSE
GROUP BY t.tenant_id, DATE_TRUNC('day', t.tanggal);

-- Top selling products view
CREATE VIEW top_selling_products AS
SELECT 
  p.tenant_id,
  p.id AS product_id,
  p.nama AS product_name,
  SUM(ti.quantity) AS total_quantity_sold,
  SUM(ti.subtotal) AS total_revenue
FROM products p
JOIN transaction_items ti ON p.id = ti.item_id AND ti.type = 'product'
JOIN transactions t ON ti.transaction_id = t.id
WHERE p.is_deleted = FALSE 
  AND ti.is_deleted = FALSE 
  AND t.is_deleted = FALSE
GROUP BY p.tenant_id, p.id, p.nama
ORDER BY total_quantity_sold DESC;

-- Top selling services view
CREATE VIEW top_selling_services AS
SELECT 
  s.tenant_id,
  s.id AS service_id,
  s.nama AS service_name,
  SUM(ti.quantity) AS total_quantity_sold,
  SUM(ti.subtotal) AS total_revenue
FROM services s
JOIN transaction_items ti ON s.id = ti.item_id AND ti.type = 'service'
JOIN transactions t ON ti.transaction_id = t.id
WHERE s.is_deleted = FALSE 
  AND ti.is_deleted = FALSE 
  AND t.is_deleted = FALSE
GROUP BY s.tenant_id, s.id, s.nama
ORDER BY total_quantity_sold DESC;

-- Customer transaction summary view
CREATE VIEW customer_transaction_summary AS
SELECT 
  c.tenant_id,
  c.id AS customer_id,
  c.nama AS customer_name,
  COUNT(t.id) AS transaction_count,
  SUM(t.total_harga) AS total_spent,
  MAX(t.tanggal) AS last_transaction_date
FROM customers c
LEFT JOIN transactions t ON c.id = t.customer_id
WHERE c.is_deleted = FALSE 
  AND (t.is_deleted = FALSE OR t.is_deleted IS NULL)
GROUP BY c.tenant_id, c.id, c.nama
ORDER BY total_spent DESC;

-- Stock status view
CREATE VIEW stock_status AS
SELECT 
  p.tenant_id,
  p.id AS product_id,
  p.nama AS product_name,
  p.stok,
  p.stok_minimum,
  p.stok_kritis,
  CASE 
    WHEN p.stok <= p.stok_kritis THEN 'Kritis'
    WHEN p.stok <= p.stok_minimum THEN 'Minimum'
    ELSE 'Aman'
  END AS stock_status
FROM products p
WHERE p.is_deleted = FALSE;

-- =====================================================
-- SAMPLE DATA (OPTIONAL - FOR TESTING ONLY)
-- =====================================================

-- This section can be uncommented for initial testing
-- and should be removed before production deployment

-- -- Create a sample tenant
-- INSERT INTO tenants (name) VALUES ('Toko Contoh');
-- 
-- -- Get the tenant ID for the sample data
-- -- (In a real scenario, you would query this)
-- -- DO $$
-- -- DECLARE
-- --   sample_tenant_id UUID;
-- -- BEGIN
-- --   SELECT id INTO sample_tenant_id FROM tenants WHERE name = 'Toko Contoh';
-- -- 
-- --   -- Insert sample app settings
-- --   INSERT INTO app_settings (
-- --     tenant_id, store_name, store_phone, store_address
-- --   ) VALUES (
-- --     sample_tenant_id, 'Toko Contoh', '08123456789', 'Jl. Contoh No. 123'
-- --   );
-- -- 
-- --   -- Insert sample role pins
-- --   INSERT INTO role_pins (
-- --     tenant_id, role, pin_hash
-- --   ) VALUES (
-- --     sample_tenant_id, 'owner', '$2b$10$example_hash_for_123456'
-- --   ), (
-- --     sample_tenant_id, 'karyawan', '$2b$10$example_hash_for_654321'
-- --   );
-- -- 
-- --   -- Insert sample products
-- --   INSERT INTO products (
-- --     tenant_id, nama, barcode, harga_beli, harga_jual, stok, stok_minimum, stok_kritis
-- --   ) VALUES 
-- --     (sample_tenant_id, 'Bensin 1 Liter', '123456789', 9000, 10000, 100, 20, 10),
-- --     (sample_tenant_id, 'Oli Mesin', '987654321', 45000, 50000, 50, 10, 5),
-- --     (sample_tenant_id, 'Kampas Rem', '456789123', 80000, 90000, 30, 5, 2);
-- -- 
-- --   -- Insert sample services
-- --   INSERT INTO services (
-- --     tenant_id, nama, harga_beli, harga_jual, keterangan
-- --   ) VALUES 
-- --     (sample_tenant_id, 'Ganti Oli', 10000, 15000, 'Ganti oli mesin motor'),
-- --     (sample_tenant_id, 'Servis Ringan', 20000, 30000, 'Servis ringan motor'),
-- --     (sample_tenant_id, 'Cuci Motor', 5000, 10000, 'Cuci motor');
-- -- 
-- --   -- Insert sample customers
-- --   INSERT INTO customers (
-- --     tenant_id, nama, no_kendaraan, no_hp, alamat
-- --   ) VALUES 
-- --     (sample_tenant_id, 'Budi Santoso', 'B 1234 CD', '08123456789', 'Jl. Merdeka No. 45'),
-- --     (sample_tenant_id, 'Siti Nurhaliza', 'D 5678 EF', '08234567890', 'Jl. Sudirman No. 67'),
-- --     (sample_tenant_id, 'Ahmad Fadli', 'E 9012 GH', '08345678901', 'Jl. Gatot Subroto No. 89');
-- -- END $$;