-- Test script to verify the tags field fix
-- This script tests the apply_product_change function with different tag formats

-- First, let's create a test function to verify our fix
CREATE OR REPLACE FUNCTION test_tags_conversion()
RETURNS TABLE(test_name TEXT, success BOOLEAN, message TEXT) AS $$
DECLARE
  test_tenant_id UUID;
  test_product_id UUID;
  result JSONB;
BEGIN
  -- Create a test tenant
  INSERT INTO tenants (name) VALUES ('Test Tenant') RETURNING id INTO test_tenant_id;
  
  -- Test 1: Empty tags array
  BEGIN
    SELECT apply_changes(
      test_tenant_id,
      'products',
      '[{"operation": "upsert", "payload": {"id": "' || gen_random_uuid()::TEXT || '", "nama": "Test Product 1", "barcode": "123456", "harga_beli": 1000, "harga_jual": 1500, "tags": [], "stok": 10}}]'
    ) INTO result;
    
    RETURN QUERY SELECT 'Empty tags array'::TEXT, true::BOOLEAN, 'Successfully processed empty tags array'::TEXT;
  EXCEPTION WHEN OTHERS THEN
    RETURN QUERY SELECT 'Empty tags array'::TEXT, false::BOOLEAN, 'Error: ' || SQLERRM::TEXT;
  END;
  
  -- Test 2: Tags array with values
  BEGIN
    SELECT apply_changes(
      test_tenant_id,
      'products',
      '[{"operation": "upsert", "payload": {"id": "' || gen_random_uuid()::TEXT || '", "nama": "Test Product 2", "barcode": "789012", "harga_beli": 2000, "harga_jual": 2500, "tags": ["tag1", "tag2", "tag3"], "stok": 20}}]'
    ) INTO result;
    
    RETURN QUERY SELECT 'Tags array with values'::TEXT, true::BOOLEAN, 'Successfully processed tags array with values'::TEXT;
  EXCEPTION WHEN OTHERS THEN
    RETURN QUERY SELECT 'Tags array with values'::TEXT, false::BOOLEAN, 'Error: ' || SQLERRM::TEXT;
  END;
  
  -- Test 3: Null tags
  BEGIN
    SELECT apply_changes(
      test_tenant_id,
      'products',
      '[{"operation": "upsert", "payload": {"id": "' || gen_random_uuid()::TEXT || '", "nama": "Test Product 3", "barcode": "345678", "harga_beli": 3000, "harga_jual": 3500, "stok": 30}}]'
    ) INTO result;
    
    RETURN QUERY SELECT 'Null tags'::TEXT, true::BOOLEAN, 'Successfully processed null tags'::TEXT;
  EXCEPTION WHEN OTHERS THEN
    RETURN QUERY SELECT 'Null tags'::TEXT, false::BOOLEAN, 'Error: ' || SQLERRM::TEXT;
  END;
  
  -- Clean up test tenant
  DELETE FROM tenants WHERE id = test_tenant_id;
  
  RETURN;
END;
$$ LANGUAGE plpgsql;

-- Run the test
SELECT * FROM test_tags_conversion();

-- Drop the test function
DROP FUNCTION IF EXISTS test_tags_conversion();