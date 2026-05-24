import { createClient } from './supabase';
import { redirect } from 'next/navigation';

export async function signUp(email: string, password: string, metadata: {
  role: 'factory' | 'buyer';
  company_name: string;
  phone: string;
  city: string;
  industry_sector?: string;
  factory_size?: string;
  minimum_order_quantity?: string;
  business_registration_number?: string;
  type_of_business?: string;
  typical_order_size?: string;
  product_categories?: string;
}) {
  const supabase = createClient();
  
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: metadata
    }
  });

  if (error) {
    return { error: error.message };
  }

  return { data };
}

export async function signIn(email: string, password: string) {
  const supabase = createClient();
  
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  return { data };
}

export async function getUserRole() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  return profile?.role;
}

export async function signOut() {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect('/');
}

export async function requireAuth() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    redirect('/login');
  }
  
  return user;
}
