-- Migration script to add PIN verification functions
-- These functions are used by the API to verify role-based PINs

-- Function to get role pins for a tenant
CREATE OR REPLACE FUNCTION get_role_pins(p_tenant_id UUID)
RETURNS TABLE(
  role TEXT,
  pin_hash TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT role, pin_hash
  FROM role_pins
  WHERE tenant_id = p_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to upsert a role pin for a tenant
CREATE OR REPLACE FUNCTION upsert_role_pin(
  p_tenant_id UUID,
  p_role TEXT,
  p_pin_hash TEXT
)
RETURNS TABLE(
  id UUID,
  tenant_id UUID,
  role TEXT,
  pin_hash TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
) AS $$
BEGIN
  -- Update existing pin or insert new one
  INSERT INTO role_pins (tenant_id, role, pin_hash, created_at, updated_at)
  VALUES (p_tenant_id, p_role, p_pin_hash, NOW(), NOW())
  ON CONFLICT (tenant_id, role) 
  DO UPDATE SET 
    pin_hash = p_pin_hash,
    updated_at = NOW()
  RETURNING id, tenant_id, role, pin_hash, created_at, updated_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to verify a role pin for a tenant
CREATE OR REPLACE FUNCTION verify_role_pin(
  p_tenant_id UUID,
  p_role TEXT,
  p_pin TEXT
)
RETURNS TABLE(
  valid BOOLEAN,
  source TEXT
) AS $$
DECLARE
  stored_pin_hash TEXT;
  default_pin TEXT;
BEGIN
  -- Get the stored pin hash for this role and tenant
  SELECT pin_hash INTO stored_pin_hash
  FROM role_pins
  WHERE tenant_id = p_tenant_id AND role = p_role;
  
  -- If no pin is found, check against default pins
  IF stored_pin_hash IS NULL THEN
    -- Define default pins
    IF p_role = 'owner' THEN
      default_pin := '123456';
    ELSIF p_role = 'karyawan' THEN
      default_pin := '654321';
    ELSE
      default_pin := NULL;
    END IF;
    
    -- Check against default pin
    IF default_pin IS NOT NULL AND p_pin = default_pin THEN
      RETURN QUERY SELECT true, 'default';
    ELSE
      RETURN QUERY SELECT false, 'default';
    END IF;
  ELSE
    -- Check against stored pin hash (in a real app, you'd use bcrypt.compare)
    -- For this example, we're doing a simple string comparison
    IF stored_pin_hash = p_pin THEN
      RETURN QUERY SELECT true, 'database';
    ELSE
      RETURN QUERY SELECT false, 'database';
    END IF;
  END IF;
  
  RETURN;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION get_role_pins TO authenticated;
GRANT EXECUTE ON FUNCTION upsert_role_pin TO authenticated;
GRANT EXECUTE ON FUNCTION verify_role_pin TO authenticated;

-- Create RLS policies for role_pins if they don't exist
DROP POLICY IF EXISTS "role_pins_select_policy" ON role_pins;
DROP POLICY IF EXISTS "role_pins_insert_policy" ON role_pins;
DROP POLICY IF EXISTS "role_pins_update_policy" ON role_pins;
DROP POLICY IF EXISTS "role_pins_delete_policy" ON role_pins;

CREATE POLICY "role_pins_select_policy" ON role_pins FOR SELECT USING (tenant_id = get_current_tenant_id());
CREATE POLICY "role_pins_insert_policy" ON role_pins FOR INSERT WITH CHECK (tenant_id = get_current_tenant_id());
CREATE POLICY "role_pins_update_policy" ON role_pins FOR UPDATE USING (tenant_id = get_current_tenant_id());
CREATE POLICY "role_pins_delete_policy" ON role_pins FOR DELETE USING (tenant_id = get_current_tenant_id());

-- Enable RLS on role_pins if not already enabled
ALTER TABLE role_pins ENABLE ROW LEVEL SECURITY;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'PIN verification functions created successfully!';
END $$;