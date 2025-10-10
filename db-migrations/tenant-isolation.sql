-- Multi-tenant data isolation migration
-- This script adds proper Row Level Security (RLS) policies and constraints
-- to ensure strict tenant isolation

-- Set the current user for RLS policies
-- This will be replaced with the actual user ID when the policy is evaluated
SET app.current_tenant_id = '';

-- Enable Row Level Security on all tables (if not already enabled)
ALTER TABLE IF EXISTS users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS role_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS services ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS app_settings ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies to avoid conflicts
DO $$
DECLARE
    policy_record RECORD;
BEGIN
    -- Drop all existing policies on all tables
    FOR policy_record IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
                      policy_record.policyname,
                      policy_record.schemaname,
                      policy_record.tablename);
    END LOOP;
END $$;

-- Create a function to get the current tenant ID from the JWT token
CREATE OR REPLACE FUNCTION get_current_tenant_id()
RETURNS UUID AS $$
BEGIN
  -- Try to get tenant_id from the JWT claims
  -- This works when using Supabase Auth with custom claims
  RETURN current_setting('app.current_tenant_id', true)::UUID;
EXCEPTION
  WHEN OTHERS THEN
    -- Fallback: try to get tenant_id from the users table using auth.uid()
    RETURN (
      SELECT tenant_id 
      FROM users 
      WHERE clerk_user_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create RLS policies for users table
CREATE POLICY "Users can view own tenant users" ON users
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Users can insert own tenant users" ON users
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Users can update own tenant users" ON users
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for role_pins table
CREATE POLICY "Role pins are viewable by users of same tenant" ON role_pins
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Role pins are insertable by users of same tenant" ON role_pins
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Role pins are updatable by users of same tenant" ON role_pins
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Role pins are deletable by users of same tenant" ON role_pins
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for products table
CREATE POLICY "Products are viewable by users of same tenant" ON products
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Products are insertable by users of same tenant" ON products
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Products are updatable by users of same tenant" ON products
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Products are deletable by users of same tenant" ON products
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for services table
CREATE POLICY "Services are viewable by users of same tenant" ON services
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Services are insertable by users of same tenant" ON services
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Services are updatable by users of same tenant" ON services
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Services are deletable by users of same tenant" ON services
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for customers table
CREATE POLICY "Customers are viewable by users of same tenant" ON customers
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Customers are insertable by users of same tenant" ON customers
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Customers are updatable by users of same tenant" ON customers
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Customers are deletable by users of same tenant" ON customers
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for transactions table
CREATE POLICY "Transactions are viewable by users of same tenant" ON transactions
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Transactions are insertable by users of same tenant" ON transactions
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Transactions are updatable by users of same tenant" ON transactions
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Transactions are deletable by users of same tenant" ON transactions
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for transaction_items table
CREATE POLICY "Transaction items are viewable by users of same tenant" ON transaction_items
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Transaction items are insertable by users of same tenant" ON transaction_items
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Transaction items are updatable by users of same tenant" ON transaction_items
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Transaction items are deletable by users of same tenant" ON transaction_items
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for payments table
CREATE POLICY "Payments are viewable by users of same tenant" ON payments
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Payments are insertable by users of same tenant" ON payments
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Payments are updatable by users of same tenant" ON payments
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Payments are deletable by users of same tenant" ON payments
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for stock_movements table
CREATE POLICY "Stock movements are viewable by users of same tenant" ON stock_movements
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Stock movements are insertable by users of same tenant" ON stock_movements
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Stock movements are updatable by users of same tenant" ON stock_movements
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Stock movements are deletable by users of same tenant" ON stock_movements
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for devices table
CREATE POLICY "Devices are viewable by users of same tenant" ON devices
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Devices are insertable by users of same tenant" ON devices
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Devices are updatable by users of same tenant" ON devices
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "Devices are deletable by users of same tenant" ON devices
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Create RLS policies for app_settings table
CREATE POLICY "App settings are viewable by users of same tenant" ON app_settings
  FOR SELECT USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "App settings are insertable by users of same tenant" ON app_settings
  FOR INSERT WITH CHECK (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "App settings are updatable by users of same tenant" ON app_settings
  FOR UPDATE USING (
    tenant_id = get_current_tenant_id()
  );

CREATE POLICY "App settings are deletable by users of same tenant" ON app_settings
  FOR DELETE USING (
    tenant_id = get_current_tenant_id()
  );

-- Add composite unique constraints including tenant_id to prevent cross-tenant data conflicts
-- These constraints ensure uniqueness within each tenant

-- Products: unique barcode within tenant
-- Create partial unique index for barcodes that are not null
CREATE UNIQUE INDEX idx_products_tenant_barcode_unique
  ON products(tenant_id, barcode)
  WHERE barcode IS NOT NULL;

-- Services: unique name within tenant
CREATE UNIQUE INDEX idx_services_tenant_name_unique
  ON services(tenant_id, nama);

-- Customers: unique phone number within tenant
-- Create partial unique index for phone numbers that are not null
CREATE UNIQUE INDEX idx_customers_tenant_phone_unique
  ON customers(tenant_id, no_hp)
  WHERE no_hp IS NOT NULL;

-- Transactions: unique transaction number within tenant
CREATE UNIQUE INDEX idx_transactions_tenant_number_unique
  ON transactions(tenant_id, nomor_transaksi);

-- Devices: unique device_id within tenant
CREATE UNIQUE INDEX idx_devices_tenant_device_unique
  ON devices(tenant_id, device_id);

-- Add foreign key constraints that include tenant_id to prevent cross-tenant relationships
-- Note: PostgreSQL doesn't support CHECK constraints with subqueries referencing other tables
-- Instead, we'll use triggers to enforce these constraints

-- Create trigger function to validate cross-tenant relationships
CREATE OR REPLACE FUNCTION validate_cross_tenant_relationship_trigger()
RETURNS TRIGGER AS $$
BEGIN
  -- For transaction_items
  IF TG_TABLE_NAME = 'transaction_items' THEN
    DECLARE
      transaction_tenant_id UUID;
    BEGIN
      SELECT tenant_id INTO transaction_tenant_id
      FROM transactions
      WHERE id = NEW.transaction_id;
      
      IF transaction_tenant_id IS NULL OR transaction_tenant_id != NEW.tenant_id THEN
        RAISE EXCEPTION 'Transaction item tenant_id must match transaction tenant_id';
      END IF;
    END;
  END IF;
  
  -- For payments
  IF TG_TABLE_NAME = 'payments' THEN
    DECLARE
      transaction_tenant_id UUID;
    BEGIN
      SELECT tenant_id INTO transaction_tenant_id
      FROM transactions
      WHERE id = NEW.transaction_id;
      
      IF transaction_tenant_id IS NULL OR transaction_tenant_id != NEW.tenant_id THEN
        RAISE EXCEPTION 'Payment tenant_id must match transaction tenant_id';
      END IF;
    END;
  END IF;
  
  -- For stock_movements
  IF TG_TABLE_NAME = 'stock_movements' THEN
    DECLARE
      product_tenant_id UUID;
    BEGIN
      SELECT tenant_id INTO product_tenant_id
      FROM products
      WHERE id = NEW.product_id;
      
      IF product_tenant_id IS NULL OR product_tenant_id != NEW.tenant_id THEN
        RAISE EXCEPTION 'Stock movement tenant_id must match product tenant_id';
      END IF;
    END;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create triggers to validate cross-tenant relationships
DROP TRIGGER IF EXISTS validate_transaction_items_tenant ON transaction_items;
CREATE TRIGGER validate_transaction_items_tenant
  BEFORE INSERT OR UPDATE ON transaction_items
  FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();

DROP TRIGGER IF EXISTS validate_payments_tenant ON payments;
CREATE TRIGGER validate_payments_tenant
  BEFORE INSERT OR UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();

DROP TRIGGER IF EXISTS validate_stock_movements_tenant ON stock_movements;
CREATE TRIGGER validate_stock_movements_tenant
  BEFORE INSERT OR UPDATE ON stock_movements
  FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();

-- Create indexes for tenant_id columns to improve query performance
CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_role_pins_tenant_id ON role_pins(tenant_id);
CREATE INDEX IF NOT EXISTS idx_products_tenant_id ON products(tenant_id);
CREATE INDEX IF NOT EXISTS idx_services_tenant_id ON services(tenant_id);
CREATE INDEX IF NOT EXISTS idx_customers_tenant_id ON customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transactions_tenant_id ON transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transaction_items_tenant_id ON transaction_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_tenant_id ON stock_movements(tenant_id);
CREATE INDEX IF NOT EXISTS idx_devices_tenant_id ON devices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_app_settings_tenant_id ON app_settings(tenant_id);

-- Create a function to set the tenant context for a session
CREATE OR REPLACE FUNCTION set_tenant_context(tenant_id UUID)
RETURNS VOID AS $$
BEGIN
  PERFORM set_config('app.current_tenant_id', tenant_id::TEXT, true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION set_tenant_context TO authenticated;
GRANT EXECUTE ON FUNCTION get_current_tenant_id TO authenticated;

-- Create a trigger function to automatically set tenant_id on insert
CREATE OR REPLACE FUNCTION set_tenant_id_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  -- If tenant_id is not set, use the current tenant from context
  IF NEW.tenant_id IS NULL THEN
    NEW.tenant_id := get_current_tenant_id();
  END IF;
  
  -- Ensure the tenant_id matches the current tenant
  IF NEW.tenant_id != get_current_tenant_id() THEN
    RAISE EXCEPTION 'Tenant ID mismatch';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create triggers to automatically set tenant_id on insert for all tables
DO $$
DECLARE
    trigger_record RECORD;
BEGIN
    -- Drop existing tenant_id triggers if they exist
    FOR trigger_record IN
        SELECT trigger_name, event_object_table
        FROM information_schema.triggers
        WHERE trigger_schema = 'public'
        AND trigger_name LIKE '%_tenant_id'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I',
                      trigger_record.trigger_name,
                      trigger_record.event_object_table);
    END LOOP;
END $$;

-- Create new triggers
CREATE TRIGGER set_products_tenant_id
  BEFORE INSERT ON products
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

CREATE TRIGGER set_services_tenant_id
  BEFORE INSERT ON services
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

CREATE TRIGGER set_customers_tenant_id
  BEFORE INSERT ON customers
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

CREATE TRIGGER set_transactions_tenant_id
  BEFORE INSERT ON transactions
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

CREATE TRIGGER set_transaction_items_tenant_id
  BEFORE INSERT ON transaction_items
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

CREATE TRIGGER set_payments_tenant_id
  BEFORE INSERT ON payments
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

CREATE TRIGGER set_stock_movements_tenant_id
  BEFORE INSERT ON stock_movements
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

CREATE TRIGGER set_devices_tenant_id
  BEFORE INSERT ON devices
  FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert();

-- Backfill any existing records that don't have tenant_id set
-- This is a safety measure for existing data
UPDATE products SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;
UPDATE services SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;
UPDATE customers SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;
UPDATE transactions SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;
UPDATE transaction_items SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;
UPDATE payments SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;
UPDATE stock_movements SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;
UPDATE devices SET tenant_id = (SELECT MIN(tenant_id) FROM users) WHERE tenant_id IS NULL;

-- Make tenant_id columns NOT NULL after backfill
ALTER TABLE products ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE services ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE customers ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE transactions ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE transaction_items ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE payments ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE stock_movements ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE devices ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE role_pins ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE users ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE app_settings ALTER COLUMN tenant_id SET NOT NULL;

-- Create a view to easily check tenant isolation
CREATE OR REPLACE VIEW tenant_data_summary AS
SELECT 
  t.id as tenant_id,
  t.name as tenant_name,
  COUNT(DISTINCT u.id) as user_count,
  COUNT(DISTINCT p.id) as product_count,
  COUNT(DISTINCT s.id) as service_count,
  COUNT(DISTINCT c.id) as customer_count,
  COUNT(DISTINCT tr.id) as transaction_count
FROM tenants t
LEFT JOIN users u ON t.id = u.tenant_id
LEFT JOIN products p ON t.id = p.tenant_id AND p.is_deleted = false
LEFT JOIN services s ON t.id = s.tenant_id AND s.is_deleted = false
LEFT JOIN customers c ON t.id = c.tenant_id AND c.is_deleted = false
LEFT JOIN transactions tr ON t.id = tr.tenant_id AND tr.is_deleted = false
GROUP BY t.id, t.name
ORDER BY t.name;

-- Grant access to the view for authenticated users
GRANT SELECT ON tenant_data_summary TO authenticated;

-- Create a function to test tenant isolation
CREATE OR REPLACE FUNCTION test_tenant_isolation(test_tenant_id UUID)
RETURNS TABLE(
  table_name TEXT,
  record_count BIGINT,
  isolation_status TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 'products'::TEXT, COUNT(*), 
         CASE WHEN COUNT(*) = 0 THEN 'ISOLATED' ELSE 'LEAK' END::TEXT
  FROM products WHERE tenant_id != test_tenant_id
  
  UNION ALL
  
  SELECT 'services'::TEXT, COUNT(*), 
         CASE WHEN COUNT(*) = 0 THEN 'ISOLATED' ELSE 'LEAK' END::TEXT
  FROM services WHERE tenant_id != test_tenant_id
  
  UNION ALL
  
  SELECT 'customers'::TEXT, COUNT(*), 
         CASE WHEN COUNT(*) = 0 THEN 'ISOLATED' ELSE 'LEAK' END::TEXT
  FROM customers WHERE tenant_id != test_tenant_id
  
  UNION ALL
  
  SELECT 'transactions'::TEXT, COUNT(*), 
         CASE WHEN COUNT(*) = 0 THEN 'ISOLATED' ELSE 'LEAK' END::TEXT
  FROM transactions WHERE tenant_id != test_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION test_tenant_isolation TO authenticated;

-- Create a function to validate cross-tenant relationships
CREATE OR REPLACE FUNCTION validate_cross_tenant_relationships()
RETURNS TABLE(
  table_name TEXT,
  violation_count BIGINT,
  violation_type TEXT
) AS $$
BEGIN
  RETURN QUERY
  -- Check for transaction items referencing transactions from other tenants
  SELECT 'transaction_items'::TEXT, COUNT(*), 'cross_tenant_transaction'::TEXT
  FROM transaction_items ti
  JOIN transactions t ON ti.transaction_id = t.id
  WHERE ti.tenant_id != t.tenant_id
  
  UNION ALL
  
  -- Check for payments referencing transactions from other tenants
  SELECT 'payments'::TEXT, COUNT(*), 'cross_tenant_transaction'::TEXT
  FROM payments p
  JOIN transactions t ON p.transaction_id = t.id
  WHERE p.tenant_id != t.tenant_id
  
  UNION ALL
  
  -- Check for stock movements referencing products from other tenants
  SELECT 'stock_movements'::TEXT, COUNT(*), 'cross_tenant_product'::TEXT
  FROM stock_movements sm
  JOIN products p ON sm.product_id = p.id
  WHERE sm.tenant_id != p.tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION validate_cross_tenant_relationships TO authenticated;