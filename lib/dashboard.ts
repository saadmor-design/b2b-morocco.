import { createClient } from './supabase';

export interface Product {
  id: string;
  title: string;
  base_price_mad: number;
  marketplace_price_mad: number;
  moq: number;
  stock: number;
  image_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  buyer_id: string;
  factory_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  order_date: string;
  created_at: string;
  updated_at: string;
}

export interface BuyerOrder {
  id: string;
  buyer_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  message: string;
  order_id?: string;
  read: boolean;
  created_at: string;
}

export interface DashboardStats {
  totalProducts: number;
  totalOrders: number;
  pendingOrders: number;
  totalRevenue: number;
}

export async function getFactoryDashboardStats(factoryId: string): Promise<DashboardStats> {
  const supabase = createClient();
  
  // Get total products
  const { data: products, error: productsError } = await supabase
    .from('products')
    .select('id')
    .eq('factory_id', factoryId);
  
  // Get total orders and revenue
  const { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select('total_amount, status')
    .eq('factory_id', factoryId);
  
  // Get pending orders
  const { data: pendingOrders, error: pendingError } = await supabase
    .from('orders')
    .select('id')
    .eq('factory_id', factoryId)
    .eq('status', 'pending');
  
  if (productsError || ordersError || pendingError) {
    console.error('Error fetching dashboard stats:', productsError || ordersError || pendingError);
    return {
      totalProducts: 0,
      totalOrders: 0,
      pendingOrders: 0,
      totalRevenue: 0
    };
  }
  
  const totalRevenue = orders?.reduce((sum, order) => sum + Number(order.total_amount), 0) || 0;
  
  return {
    totalProducts: products?.length || 0,
    totalOrders: orders?.length || 0,
    pendingOrders: pendingOrders?.length || 0,
    totalRevenue
  };
}

export async function getFactoryProducts(factoryId: string): Promise<Product[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('Error fetching products:', error);
    return [];
  }
  
  return data || [];
}

export async function getFactoryOrders(factoryId: string, limit: number = 10): Promise<Order[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      buyer:profiles!orders_buyer_id_fkey (
        company_name
      ),
      product:products (
        name
      )
    `)
    .eq('factory_id', factoryId)
    .order('order_date', { ascending: false })
    .limit(limit);
  
  if (error) {
    console.error('Error fetching orders:', error);
    return [];
  }
  
  return data || [];
}

export async function uploadProductImage(file: File): Promise<string | null> {
  const supabase = createClient();
  
  try {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
    const filePath = `${fileName}`;
    
    const { error: uploadError } = await supabase.storage
      .from('products')
      .upload(filePath, file);
    
    if (uploadError) {
      console.error('Error uploading image:', uploadError);
      return null;
    }
    
    const { data: { publicUrl } } = supabase.storage
      .from('products')
      .getPublicUrl(filePath);
    
    return publicUrl;
  } catch (error) {
    console.error('Error uploading image:', error);
    return null;
  }
}

export async function createProduct(productData: {
  title: string;
  base_price_mad: number;
  moq: number;
  stock?: number;
  factory_id?: string;
  image_url?: string;
}): Promise<Product | null> {
  const supabase = createClient();
  
  // Calculate marketplace price (base_price_mad × 1.05)
  const marketplace_price_mad = productData.base_price_mad * 1.05;
  
  const { data, error } = await supabase
    .from('products')
    .insert({
      title: productData.title,
      base_price_mad: productData.base_price_mad,
      marketplace_price_mad: marketplace_price_mad,
      moq: productData.moq,
      stock: productData.stock || 0,
      factory_id: productData.factory_id,
      image_url: productData.image_url
    })
    .select()
    .single();
  
  if (error) {
    console.error('Error creating product:', error);
    return null;
  }
  
  return data;
}

export async function createBuyerOrder(orderData: {
  buyer_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
}): Promise<BuyerOrder | null> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('buyer_orders')
    .insert({
      buyer_id: orderData.buyer_id,
      product_id: orderData.product_id,
      quantity: orderData.quantity,
      unit_price: orderData.unit_price,
      total_amount: orderData.total_amount,
      status: 'pending'
    })
    .select()
    .single();
  
  if (error) {
    console.error('Error creating buyer order:', error);
    return null;
  }
  
  return data;
}

export async function createNotification(notificationData: {
  user_id: string;
  message: string;
  order_id?: string;
}): Promise<Notification | null> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('notifications')
    .insert({
      user_id: notificationData.user_id,
      message: notificationData.message,
      order_id: notificationData.order_id,
      read: false
    })
    .select()
    .single();
  
  if (error) {
    console.error('Error creating notification:', error);
    return null;
  }
  
  return data;
}

