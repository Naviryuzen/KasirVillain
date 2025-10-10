-- Migration script to fix NULL barcodes that were incorrectly updated
-- This script will restore NULL values for barcodes that were set to "AUTO-" + ID

-- Fix products table - restore NULL barcodes that were set to AUTO- values
UPDATE products 
SET barcode = NULL 
WHERE barcode LIKE 'AUTO-%' AND id::TEXT = REPLACE(barcode, 'AUTO-', '');

-- Fix customers table - restore NULL phone numbers that were set to AUTO- values
UPDATE customers 
SET no_hp = NULL 
WHERE no_hp LIKE 'AUTO-%' AND id::TEXT = REPLACE(no_hp, 'AUTO-', '');

-- Verify the fixes
SELECT 'products' as table_name, COUNT(*) as null_count 
FROM products 
WHERE barcode IS NULL

UNION ALL

SELECT 'customers' as table_name, COUNT(*) as null_count 
FROM customers 
WHERE no_hp IS NULL;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'NULL barcodes and phone numbers have been restored!';
END $$;