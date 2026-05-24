-- ============================================
-- UPDATE BUYER_ORDERS TABLE TO SUPPORT FACTORY_ID
-- Run this in Supabase SQL Editor
-- ============================================

-- Check if factory_id column exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'buyer_orders' 
    AND column_name = 'factory_id'
  ) THEN
    -- Add factory_id column
    ALTER TABLE buyer_orders 
    ADD COLUMN factory_id UUID REFERENCES auth.users(id);
    
    RAISE NOTICE 'Added factory_id column to buyer_orders table';
  ELSE
    RAISE NOTICE 'factory_id column already exists in buyer_orders table';
  END IF;
END $$;

-- Update existing orders to set factory_id based on product's factory
UPDATE buyer_orders bo
SET factory_id = p.factory_id
FROM products p
WHERE bo.product_id = p.id 
AND bo.factory_id IS NULL;

-- Verify the column was added
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'buyer_orders' 
ORDER BY ordinal_position;

-- Check for any orders still missing factory_id
SELECT COUNT(*) as orders_missing_factory_id
FROM buyer_orders 
WHERE factory_id IS NULL;
