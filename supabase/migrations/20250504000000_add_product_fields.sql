-- Migration: Add new fields to products table
-- Created: May 4, 2026
-- Description: Add description, category, and unit columns to products table

-- Add description column (text, nullable)
ALTER TABLE products
ADD COLUMN IF NOT EXISTS description TEXT;

-- Add category column (varchar, nullable)
-- Categories: Textile, Leather, Food, Ceramics, Electronics, Agriculture, Chemical, Other
ALTER TABLE products
ADD COLUMN IF NOT EXISTS category VARCHAR(50);

-- Add unit column (varchar, default 'Piece')
-- Units: Piece, Kg, Liter, Meter, Box, Ton
ALTER TABLE products
ADD COLUMN IF NOT EXISTS unit VARCHAR(20) DEFAULT 'Piece';

-- Add comment to document the fields
COMMENT ON COLUMN products.description IS 'Detailed product description and specifications';
COMMENT ON COLUMN products.category IS 'Product category: Textile, Leather, Food, Ceramics, Electronics, Agriculture, Chemical, Other';
COMMENT ON COLUMN products.unit IS 'Unit of measurement: Piece, Kg, Liter, Meter, Box, Ton';

-- Update existing products to have a default unit if null
UPDATE products 
SET unit = 'Piece' 
WHERE unit IS NULL;
