-- Multi-tenant data isolation migration (Fixed Version)
-- This script adds proper Row Level Security (RLS) policies and constraints
-- to ensure strict tenant isolation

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

-- Enable Row Level Security on all tables (if not already enabled)
DO $$
DECLARE
    tbl_name TEXT;
BEGIN
    -- Enable RLS on all tables that have tenant_id
    FOR tbl_name IN
        SELECT table_name
        FROM information_schema.columns
        WHERE column_name = 'tenant_id'
        AND table_schema = 'public'
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl_name);
    END LOOP;
END $$;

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

-- Create RLS policies for all tables with tenant_id
DO $$
DECLARE
    tbl_name TEXT;
BEGIN
    -- Create policies for all tables that have tenant_id
    FOR tbl_name IN
        SELECT table_name
        FROM information_schema.columns
        WHERE column_name = 'tenant_id'
        AND table_schema = 'public'
        AND table_name != 'tenants'  -- Skip tenants table
    LOOP
        -- Create SELECT policy
        EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (tenant_id = get_current_tenant_id())',
                      tbl_name || '_select_policy', tbl_name);
        
        -- Create INSERT policy
        EXECUTE format('CREATE POLICY %I ON %I FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id())',
                      tbl_name || '_insert_policy', tbl_name);
        
        -- Create UPDATE policy
        EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE USING (tenant_id = get_current_tenant_id())',
                      tbl_name || '_update_policy', tbl_name);
        
        -- Create DELETE policy
        EXECUTE format('CREATE POLICY %I ON %I FOR DELETE USING (tenant_id = get_current_tenant_id())',
                      tbl_name || '_delete_policy', tbl_name);
    END LOOP;
END $$;

-- Create unique indexes for tenant_id columns (if they don't exist)
DO $$
DECLARE
    table_name TEXT;
    column_name TEXT;
    index_name TEXT;
BEGIN
    -- Products: unique barcode within tenant
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_products_tenant_barcode_unique') THEN
        CREATE UNIQUE INDEX idx_products_tenant_barcode_unique 
        ON products(tenant_id, barcode) 
        WHERE barcode IS NOT NULL;
    END IF;
    
    -- Services: unique name within tenant
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_services_tenant_name_unique') THEN
        CREATE UNIQUE INDEX idx_services_tenant_name_unique 
        ON services(tenant_id, nama);
    END IF;
    
    -- Customers: unique phone number within tenant
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_customers_tenant_phone_unique') THEN
        CREATE UNIQUE INDEX idx_customers_tenant_phone_unique 
        ON customers(tenant_id, no_hp) 
        WHERE no_hp IS NOT NULL;
    END IF;
    
    -- Transactions: unique transaction number within tenant
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_transactions_tenant_number_unique') THEN
        CREATE UNIQUE INDEX idx_transactions_tenant_number_unique 
        ON transactions(tenant_id, nomor_transaksi);
    END IF;
    
    -- Devices: unique device_id within tenant
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_devices_tenant_device_unique') THEN
        CREATE UNIQUE INDEX idx_devices_tenant_device_unique 
        ON devices(tenant_id, device_id);
    END IF;
END $$;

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

-- Drop existing tenant_id triggers if they exist
DO $$
DECLARE
    trigger_record RECORD;
BEGIN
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

-- Create triggers to automatically set tenant_id on insert for all tables
DO $$
DECLARE
    table_name TEXT;
BEGIN
    -- Create triggers for all tables that have tenant_id
    FOR table_name IN 
        SELECT table_name 
        FROM information_schema.columns 
        WHERE column_name = 'tenant_id' 
        AND table_schema = 'public'
        AND table_name != 'tenants'  -- Skip tenants table
    LOOP
        EXECUTE format('CREATE TRIGGER set_%_tenant_id BEFORE INSERT ON %I FOR EACH ROW EXECUTE FUNCTION set_tenant_id_on_insert()', 
                      table_name, table_name);
    END LOOP;
END $$;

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
DO $$
DECLARE
    trigger_record RECORD;
BEGIN
    FOR trigger_record IN 
        SELECT trigger_name, event_object_table 
        FROM information_schema.triggers 
        WHERE trigger_schema = 'public' 
        AND trigger_name LIKE 'validate_%_tenant'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', 
                      trigger_record.trigger_name, 
                      trigger_record.event_object_table);
    END LOOP;
END $$;

-- Create validation triggers for related tables
DO $$
BEGIN
    -- Only create if the tables exist
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'transaction_items') THEN
        CREATE TRIGGER validate_transaction_items_tenant
        BEFORE INSERT OR UPDATE ON transaction_items
        FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'payments') THEN
        CREATE TRIGGER validate_payments_tenant
        BEFORE INSERT OR UPDATE ON payments
        FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'stock_movements') THEN
        CREATE TRIGGER validate_stock_movements_tenant
        BEFORE INSERT OR UPDATE ON stock_movements
        FOR EACH ROW EXECUTE FUNCTION validate_cross_tenant_relationship_trigger();
    END IF;
END $$;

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

-- Backfill any existing records that don't have tenant_id set
-- This is a safety measure for existing data
DO $$
DECLARE
    tbl_name TEXT;
    default_tenant_id UUID;
BEGIN
    -- Get a default tenant_id from users table
    SELECT tenant_id INTO default_tenant_id
    FROM users
    LIMIT 1;
    
    IF default_tenant_id IS NOT NULL THEN
        -- Backfill all tables that have tenant_id
        FOR tbl_name IN
            SELECT table_name
            FROM information_schema.columns
            WHERE column_name = 'tenant_id'
            AND table_schema = 'public'
            AND table_name != 'users'  -- Skip users table
            AND table_name != 'tenants'  -- Skip tenants table
        LOOP
            EXECUTE format('UPDATE %I SET tenant_id = %L WHERE tenant_id IS NULL',
                          tbl_name, default_tenant_id);
        END LOOP;
    END IF;
END $$;

-- Make tenant_id columns NOT NULL after backfill (for tables that support it)
DO $$
DECLARE
    tbl_name TEXT;
    null_count INTEGER;
BEGIN
    -- Only make columns NOT NULL if they don't contain NULL values
    FOR tbl_name IN
        SELECT table_name
        FROM information_schema.columns
        WHERE column_name = 'tenant_id'
        AND table_schema = 'public'
        AND is_nullable = 'YES'
    LOOP
        -- Check if there are any NULL values
        EXECUTE format('SELECT COUNT(*) FROM %I WHERE tenant_id IS NULL', tbl_name) INTO null_count;
        
        IF null_count = 0 THEN
            EXECUTE format('ALTER TABLE %I ALTER COLUMN tenant_id SET NOT NULL', tbl_name);
        END IF;
    END LOOP;
END $$;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Tenant isolation migration completed successfully!';
    RAISE NOTICE 'Remember to set tenant context in your application: SELECT set_tenant_context(your_tenant_id);';
END $$;