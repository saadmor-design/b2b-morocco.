-- Create profiles table to store user roles and additional information
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('factory', 'buyer')),
  company_name TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  
  -- Factory-specific fields
  industry_sector TEXT,
  factory_size TEXT,
  minimum_order_quantity TEXT,
  business_registration_number TEXT,
  
  -- Buyer-specific fields
  type_of_business TEXT,
  typical_order_size TEXT,
  product_categories TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id, role, company_name, phone, city,
    industry_sector, factory_size, minimum_order_quantity, business_registration_number,
    type_of_business, typical_order_size, product_categories
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'role', 'buyer'),
    COALESCE(NEW.raw_user_meta_data->>'company_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'city', ''),
    COALESCE(NEW.raw_user_meta_data->>'industry_sector', NULL),
    COALESCE(NEW.raw_user_meta_data->>'factory_size', NULL),
    COALESCE(NEW.raw_user_meta_data->>'minimum_order_quantity', NULL),
    COALESCE(NEW.raw_user_meta_data->>'business_registration_number', NULL),
    COALESCE(NEW.raw_user_meta_data->>'type_of_business', NULL),
    COALESCE(NEW.raw_user_meta_data->>'typical_order_size', NULL),
    COALESCE(NEW.raw_user_meta_data->>'product_categories', NULL)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically create profile on user signup
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create products table
CREATE TABLE IF NOT EXISTS products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  factory_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  base_price DECIMAL(10,2) NOT NULL, -- Base price in MAD
  minimum_order_quantity INTEGER NOT NULL,
  category TEXT NOT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'out_of_stock')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  buyer_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  factory_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL, -- Price per unit at time of order
  total_amount DECIMAL(10,2) NOT NULL, -- quantity * unit_price
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  order_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (Row Level Security)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Create policy for users to read their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- Create policy for users to update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Create policies for products table
CREATE POLICY "Factories can view their own products"
  ON products FOR SELECT
  USING (auth.uid() = factory_id);

CREATE POLICY "Factories can insert their own products"
  ON products FOR INSERT
  WITH CHECK (auth.uid() = factory_id);

CREATE POLICY "Factories can update their own products"
  ON products FOR UPDATE
  USING (auth.uid() = factory_id);

CREATE POLICY "Factories can delete their own products"
  ON products FOR DELETE
  USING (auth.uid() = factory_id);

-- Create policies for orders table
CREATE POLICY "Factories can view orders for their products"
  ON orders FOR SELECT
  USING (auth.uid() = factory_id);

CREATE POLICY "Buyers can view their own orders"
  ON orders FOR SELECT
  USING (auth.uid() = buyer_id);

-- Create products storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('products', 'products', true)
ON CONFLICT (id) DO NOTHING;

-- Create policies for products storage
CREATE POLICY "Authenticated users can upload product images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'products' AND 
    auth.role() = 'authenticated'
  );

CREATE POLICY "Anyone can view product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'products');

CREATE POLICY "Authenticated users can update their own product images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'products' AND 
    auth.role() = 'authenticated'
  );

CREATE POLICY "Authenticated users can delete their own product images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'products' AND 
    auth.role() = 'authenticated'
  );
