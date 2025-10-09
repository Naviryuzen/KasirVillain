-- Function to get role pins for a tenant
CREATE OR REPLACE FUNCTION get_role_pins(p_tenant_id TEXT)
RETURNS TABLE(role TEXT, pin_hash TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT role, pin_hash
  FROM role_pins
  WHERE tenant_id = p_tenant_id;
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
  WHERE tenant_id = p_tenant_id AND role = p_role
  RETURNING * INTO v_result;
  
  -- If no rows were updated, insert a new record
  IF NOT FOUND THEN
    INSERT INTO role_pins (tenant_id, role, pin_hash)
    VALUES (p_tenant_id, p_role, p_pin_hash)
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
  WHERE tenant_id = p_tenant_id AND role = p_role;
  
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