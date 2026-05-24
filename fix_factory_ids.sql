-- ============================================
-- FIX EXISTING PRODUCTS WITHOUT FACTORY_ID
-- Run this in Supabase SQL Editor
-- ============================================

-- First, let's see which products are missing factory_id
SELECT id, title, factory_id, created_at 
FROM products 
WHERE factory_id IS NULL;

-- Option 1: If you know which user (factory) created these products, 
-- replace 'USER_ID_HERE' with that user's UUID
-- UPDATE products 
-- SET factory_id = 'USER_ID_HERE'
-- WHERE factory_id IS NULL;

-- Option 2: Assign all unassigned products to the first factory user found
-- (Use this if you have at least one factory user in your system)
UPDATE products 
SET factory_id = (
  SELECT id 
  FROM auth.users 
  WHERE id IN (
    SELECT DISTINCT factory_id FROM products WHERE factory_id IS NOT NULL
  )
  LIMIT 1
)
WHERE factory_id IS NULL 
AND EXISTS (
  SELECT 1 FROM products WHERE factory_id IS NOT NULL LIMIT 1
);

-- Option 3: If NO products have factory_id yet, 
-- you need to manually assign based on your knowledge
-- First, list all users to find the factory:
-- SELECT id, email, raw_user_meta_data FROM auth.users;

-- Then update with the specific factory user ID:
-- UPDATE products 
-- SET factory_id = 'SPECIFIC_FACTORY_USER_ID'
-- WHERE factory_id IS NULL;

-- Option 4: Assign to current authenticated user (for testing)
-- This will only work if you run this as a factory user
UPDATE products 
SET factory_id = auth.uid()
WHERE factory_id IS NULL;

-- Verify the fix
SELECT id, title, factory_id, created_at 
FROM products 
WHERE factory_id IS NULL;

-- Count should be 0 now
SELECT COUNT(*) as unassigned_products 
FROM products 
WHERE factory_id IS NULL;
