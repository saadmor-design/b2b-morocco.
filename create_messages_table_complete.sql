-- ============================================
-- MESSAGES TABLE SETUP FOR B2B MARKETPLACE
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. Create the messages table
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  read BOOLEAN DEFAULT FALSE
);

-- 2. Add comment for documentation
COMMENT ON TABLE messages IS 'Stores messages between buyers and factories regarding products';

-- 3. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_product ON messages(product_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(sender_id, receiver_id, product_id);

-- 4. Enable Row Level Security
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- 5. Drop existing policies if any (to avoid conflicts)
DROP POLICY IF EXISTS "Users can view their messages" ON messages;
DROP POLICY IF EXISTS "Users can send messages" ON messages;
DROP POLICY IF EXISTS "Users can mark messages as read" ON messages;
DROP POLICY IF EXISTS "Enable all access for authenticated" ON messages;

-- 6. Create RLS Policies

-- Policy: Users can view messages they sent or received
CREATE POLICY "Users can view their messages" 
ON messages 
FOR SELECT 
TO authenticated 
USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- Policy: Users can insert messages (must be the sender)
CREATE POLICY "Users can send messages" 
ON messages 
FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = sender_id);

-- Policy: Users can update (mark as read) messages they received
CREATE POLICY "Users can mark messages as read" 
ON messages 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = receiver_id) 
WITH CHECK (auth.uid() = receiver_id);

-- 7. Add factory_id to products table (if not exists)
-- This links products to the factory (user) that created them
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS factory_id UUID REFERENCES auth.users(id);

-- 8. Create a function to automatically set factory_id on product insert
CREATE OR REPLACE FUNCTION set_product_factory_id()
RETURNS TRIGGER AS $$
BEGIN
  NEW.factory_id = auth.uid();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Create trigger to auto-set factory_id
DROP TRIGGER IF EXISTS set_product_factory_id_trigger ON products;
CREATE TRIGGER set_product_factory_id_trigger
  BEFORE INSERT ON products
  FOR EACH ROW
  EXECUTE FUNCTION set_product_factory_id();

-- 10. Update existing products to set factory_id if null
-- (You may need to manually assign these based on your data)
UPDATE products 
SET factory_id = (
  SELECT id FROM auth.users LIMIT 1
) 
WHERE factory_id IS NULL;

-- ============================================
-- VERIFICATION QUERIES
-- Run these to verify everything is set up
-- ============================================

-- Check if table exists and has correct columns
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'messages' 
ORDER BY ordinal_position;

-- Check RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies 
WHERE tablename = 'messages';

-- Check indexes
SELECT indexname, indexdef 
FROM pg_indexes 
WHERE tablename = 'messages';
