-- This script creates the necessary functions for PIN management in Supabase
-- Execute this in the Supabase SQL editor

-- Function to get role pins for a tenant
CREATE OR REPLACE FUNCTION get_role_pins(p_tenant_id TEXT)
RETURNS TABLE(role TEXT, pin_hash TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT role, pin_hash
  FROM role_pins
  WHERE tenant_id::text = p_tenant_id;
END;
$$ LANGUAGE plpgsql;

-- Function to upsert a role pin
CREATE OR REPLACE FUNCTION upsert_role_pin(p_tenant_id TEXT, p_role TEXT, p_pin_hash TEXT)
RETURNS TABLE(id TEXT, tenant_id TEXT, role TEXT, pin_hash TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ) AS $$
DECLARE
  v_result RECORD;
BEGIN
  -- Try to update first
  UPDATE role_pins
  SET pin_hash = p_pin_hash, updated_at = NOW()
  WHERE tenant_id::text = p_tenant_id AND role = p_role
  RETURNING * INTO v_result;
  
  -- If no rows were updated, insert a new record
  IF NOT FOUND THEN
    INSERT INTO role_pins (tenant_id, role, pin_hash)
    VALUES (p_tenant_id::uuid, p_role, p_pin_hash)
    RETURNING * INTO v_result;
  END IF;
  
  RETURN QUERY
  SELECT v_result.id, v_result.tenant_id, v_result.role, v_result.pin_hash, v_result.created_at, v_result.updated_at;
END;
$$ LANGUAGE plpgsql;

-- Function to verify a role pin
CREATE OR REPLACE FUNCTION verify_role_pin(p_tenant_id TEXT, p_role TEXT, p_pin TEXT)
RETURNS TABLE(valid BOOLEAN, source TEXT) AS $$
DECLARE
  v_pin_hash TEXT;
BEGIN
  -- Get the stored pin hash
  SELECT pin_hash INTO v_pin_hash
  FROM role_pins
  WHERE tenant_id::text = p_tenant_id AND role = p_role;
  
  -- If no pin is found, check against default pins
  IF v_pin_hash IS NULL THEN
    RETURN QUERY
    SELECT 
      CASE 
        WHEN (p_role = 'owner' AND p_pin = '123456') OR
             (p_role = 'karyawan' AND p_pin = '654321')
        THEN TRUE
        ELSE FALSE
      END as valid,
      'default' as source;
  ELSE
    -- Compare the provided pin with the stored pin
    RETURN QUERY
    SELECT 
      (v_pin_hash = p_pin) as valid,
      'database' as source;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Check if role_pins table exists, create if it doesn't
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT FROM information_schema tables 
        WHERE table_schema = 'public' 
        AND table_name = 'role_pins'
    ) THEN
        CREATE TABLE role_pins (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('owner', 'karyawan')),
          pin_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        
        -- Create index for faster lookups
        CREATE INDEX idx_role_pins_tenant_role ON role_pins(tenant_id, role);
        
        RAISE NOTICE 'Table role_pins created successfully';
    ELSE
        RAISE NOTICE 'Table role_pins already exists';
    END IF;
END $$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_role_pins TO authenticated, anon;
GRANT EXECUTE ON FUNCTION upsert_role_pin TO authenticated;
GRANT EXECUTE ON FUNCTION verify_role_pin TO authenticated, anon;

-- Grant table permissions
GRANT SELECT, INSERT, UPDATE ON role_pins TO authenticated;
GRANT SELECT ON role_pins TO anon;

-- Return success message
DO $$
BEGIN
    RAISE NOTICE 'Supabase PIN management functions created successfully!';
END $$;