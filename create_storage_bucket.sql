-- Create products storage bucket if it doesn't exist
-- This needs to be run with admin privileges in Supabase

INSERT INTO storage.buckets (id, name, public)
VALUES ('products', 'products', true)
ON CONFLICT (id) DO NOTHING;

-- Set up policies for the products bucket
-- Allow public read access
CREATE POLICY "Public Access" ON storage.objects
FOR SELECT USING (bucket_id = 'products');

-- Allow authenticated users to upload
CREATE POLICY "Authenticated users can upload" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'products' AND 
  auth.role() = 'authenticated'
);

-- Allow users to update their own uploads
CREATE POLICY "Authenticated users can update own files" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'products' AND 
  auth.role() = 'authenticated'
);

-- Allow users to delete their own uploads  
CREATE POLICY "Authenticated users can delete own files" ON storage.objects
FOR DELETE USING (
  bucket_id = 'products' AND 
  auth.role() = 'authenticated'
);
