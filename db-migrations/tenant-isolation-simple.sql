-- Multi-tenant data isolation migration (Simple Version)
-- This script adds proper Row Level Security (RLS) policies and constraints
-- to ensure strict tenant isolation

-- Create a function to get the current tenant ID from the JWT token
CREATE OR REPLACE FUNCTION get_current_tenant_id()
RETURNS UUID AS $$
BEGIN
  -- Try to get tenant_id from the JWT claims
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

-- Enable Row Level Security on tables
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

-- Drop all existing policies
DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(pol.policyname) || ' ON public.' || quote_ident(pol.tablename);
    END LOOP;
END;
$$;

-- Create RLS policies for each table
CREATE POLICY "users_select_policy" ON users FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "users_insert_policy" ON users FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "users_update_policy" ON users FOR UPDATE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "role_pins_select_policy" ON role_pins FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "role_pins_insert_policy" ON role_pins FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "role_pins_update_policy" ON role_pins FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "role_pins_delete_policy" ON role_pins FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "products_select_policy" ON products FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "products_insert_policy" ON products FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "products_update_policy" ON products FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "products_delete_policy" ON products FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "services_select_policy" ON services FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "services_insert_policy" ON services FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "services_update_policy" ON services FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "services_delete_policy" ON services FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "customers_select_policy" ON customers FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "customers_insert_policy" ON customers FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "customers_update_policy" ON customers FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "customers_delete_policy" ON customers FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "transactions_select_policy" ON transactions FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "transactions_insert_policy" ON transactions FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "transactions_update_policy" ON transactions FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "transactions_delete_policy" ON transactions FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "transaction_items_select_policy" ON transaction_items FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "transaction_items_insert_policy" ON transaction_items FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "transaction_items_update_policy" ON transaction_items FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "transaction_items_delete_policy" ON transaction_items FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "payments_select_policy" ON payments FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "payments_insert_policy" ON payments FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "payments_update_policy" ON payments FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "payments_delete_policy" ON payments FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "stock_movements_select_policy" ON stock_movements FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "stock_movements_insert_policy" ON stock_movements FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "stock_movements_update_policy" ON stock_movements FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "stock_movements_delete_policy" ON stock_movements FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "devices_select_policy" ON devices FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "devices_insert_policy" ON devices FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "devices_update_policy" ON devices FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "devices_delete_policy" ON devices FOR DELETE USING (tenant_id = get_current_tenant_id());

CREATE POLICY "app_settings_select_policy" ON app_settings FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "app_settings_insert_policy" ON app_settings FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "app_settings_update_policy" ON app_settings FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "app_settings_delete_policy" ON app_settings FOR DELETE USING (tenant_id = get_current_tenant_id());

-- Clean up existing data that would violate unique constraints
-- Only update empty strings to unique values within each tenant, keep NULL values as NULL
UPDATE products
SET barcode = 'AUTO-' || id::TEXT
WHERE barcode = '';

-- Only update empty phone numbers to unique values within each tenant, keep NULL values as NULL
UPDATE customers
SET no_hp = 'AUTO-' || id::TEXT
WHERE no_hp = '';

-- Create unique indexes for tenant isolation
-- Use partial indexes to exclude NULL values
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_tenant_barcode_unique
ON products(tenant_id, barcode)
WHERE barcode IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_services_tenant_name_unique
ON services(tenant_id, nama);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_tenant_phone_unique
ON customers(tenant_id, no_hp)
WHERE no_hp IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_tenant_number_unique
ON transactions(tenant_id, nomor_transaksi);

CREATE UNIQUE INDEX IF NOT EXISTS idx_devices_tenant_device_unique
ON devices(tenant_id, device_id);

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

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS set_products_tenant_id ON products;
DROP TRIGGER IF EXISTS set_services_tenant_id ON services;
DROP TRIGGER IF EXISTS set_customers_tenant_id ON customers;
DROP TRIGGER IF EXISTS set_transactions_tenant_id ON transactions;
DROP TRIGGER IF EXISTS set_transaction_items_tenant_id ON transaction_items;
DROP TRIGGER IF EXISTS set_payments_tenant_id ON payments;
DROP TRIGGER IF EXISTS set_stock_movements_tenant_id ON stock_movements;
DROP TRIGGER IF EXISTS set_devices_tenant_id ON devices;

-- Create triggers to automatically set tenant_id on insert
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

-- Drop existing validation triggers if they exist
DROP TRIGGER IF EXISTS validate_transaction_items_tenant ON transaction_items;
DROP TRIGGER IF EXISTS validate_payments_tenant ON payments;
DROP TRIGGER IF EXISTS validate_stock_movements_tenant ON stock_movements;

-- Create validation triggers for related tables
CREATE TRIGGER validate_transaction_items_tenant
BEFORE INSERT OR UPDATE ON transaction_items
FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();

CREATE TRIGGER validate_payments_tenant
BEFORE INSERT OR UPDATE ON payments
FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();

CREATE TRIGGER validate_stock_movements_tenant
BEFORE INSERT OR UPDATE ON stock_movements
FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();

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

-- Backfill any existing records that don't have tenant_id set
DO $$
DECLARE
    default_tenant_id UUID;
BEGIN
    -- Get a default tenant_id from users table
    SELECT tenant_id INTO default_tenant_id
    FROM users
    LIMIT 1;
    
    IF default_tenant_id IS NOT NULL THEN
        -- Update products
        UPDATE products SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update services
        UPDATE services SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update customers
        UPDATE customers SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update transactions
        UPDATE transactions SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update transaction_items
        UPDATE transaction_items SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update payments
        UPDATE payments SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update stock_movements
        UPDATE stock_movements SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update devices
        UPDATE devices SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
        
        -- Update app_settings
        UPDATE app_settings SET tenant_id = default_tenant_id WHERE tenant_id IS NULL;
    END IF;
END $$;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Tenant isolation migration completed successfully!';
    RAISE NOTICE 'Remember to set tenant context in your application: SELECT set_tenant_context(your_tenant_id);';
END $$;