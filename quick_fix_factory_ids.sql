-- ============================================
-- QUICK FIX: Assign factory_id to all unassigned products
-- Run this in Supabase SQL Editor
-- ============================================

-- Check current status
SELECT 
  COUNT(*) as total_products,
  COUNT(factory_id) as with_factory_id,
  COUNT(*) - COUNT(factory_id) as missing_factory_id
FROM products;

-- Get list of available users (factories) to assign
SELECT id, email, raw_user_meta_data->>'company_name' as company
FROM auth.users
LIMIT 5;

-- ============================================
-- OPTION 1: Assign ALL unassigned products to a specific user
-- Replace USER_UUID_HERE with an actual user ID from the query above
-- ============================================
-- UPDATE products 
-- SET factory_id = 'USER_UUID_HERE'
-- WHERE factory_id IS NULL;

-- ============================================
-- OPTION 2: Auto-assign to first available user (simplest solution)
-- This finds the first user in your system and assigns all products to them
-- ============================================
DO $$
DECLARE
  first_user_id UUID;
BEGIN
  -- Get the first user ID
  SELECT id INTO first_user_id FROM auth.users LIMIT 1;
  
  IF first_user_id IS NOT NULL THEN
    -- Update all products without factory_id
    UPDATE products 
    SET factory_id = first_user_id
    WHERE factory_id IS NULL;
    
    RAISE NOTICE 'Assigned factory_id % to all unassigned products', first_user_id;
  ELSE
    RAISE NOTICE 'No users found in the system!';
  END IF;
END $$;

-- ============================================
-- OPTION 3: Assign based on product creator (if tracking exists)
-- This assumes products were created by the factory user
-- ============================================
-- UPDATE products p
-- SET factory_id = (
--   SELECT created_by 
--   FROM some_audit_table 
--   WHERE table_name = 'products' AND record_id = p.id
-- )
-- WHERE p.factory_id IS NULL;

-- Verify the fix
SELECT 
  COUNT(*) as total_products,
  COUNT(factory_id) as with_factory_id,
  COUNT(*) - COUNT(factory_id) as missing_factory_id
FROM products;

-- Show sample of products with their factory assignments
SELECT p.id, p.title, p.factory_id, u.email as factory_email
FROM products p
LEFT JOIN auth.users u ON p.factory_id = u.id
LIMIT 10;
