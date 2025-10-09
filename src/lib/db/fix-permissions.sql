-- First, disable RLS on all tables to allow service role access
ALTER TABLE IF EXISTS tenants DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS users DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS role_pins DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS app_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS products DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS services DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS transactions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS transaction_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS stock_movements DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS devices DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS applied_changes DISABLE ROW LEVEL SECURITY;

-- Grant all permissions to the service role
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Grant usage on schemas
GRANT USAGE ON SCHEMA public TO service_role;
GRANT USAGE ON SCHEMA information_schema TO service_role;

-- Now re-enable RLS with proper policies
ALTER TABLE IF EXISTS tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS role_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS services ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS applied_changes ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Tenants are viewable by everyone" ON tenants;
DROP POLICY IF EXISTS "Tenants are insertable by service role" ON tenants;
DROP POLICY IF EXISTS "Tenants are updatable by service role" ON tenants;
DROP POLICY IF EXISTS "Users can view own tenant users" ON users;
DROP POLICY IF EXISTS "Users can insert users for own tenant" ON users;
DROP POLICY IF EXISTS "Users can update users for own tenant" ON users;
DROP POLICY IF EXISTS "Service role bypass RLS" ON tenants;
DROP POLICY IF EXISTS "Service role bypass RLS" ON users;
DROP POLICY IF EXISTS "Service role bypass RLS" ON role_pins;
DROP POLICY IF EXISTS "Service role bypass RLS" ON app_settings;
DROP POLICY IF EXISTS "Service role bypass RLS" ON products;
DROP POLICY IF EXISTS "Service role bypass RLS" ON services;
DROP POLICY IF EXISTS "Service role bypass RLS" ON customers;
DROP POLICY IF EXISTS "Service role bypass RLS" ON transactions;
DROP POLICY IF EXISTS "Service role bypass RLS" ON transaction_items;
DROP POLICY IF EXISTS "Service role bypass RLS" ON payments;
DROP POLICY IF EXISTS "Service role bypass RLS" ON stock_movements;
DROP POLICY IF EXISTS "Service role bypass RLS" ON devices;
DROP POLICY IF EXISTS "Service role bypass RLS" ON applied_changes;

-- Create new policies that allow service role to bypass RLS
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

-- Create basic policies for regular users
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