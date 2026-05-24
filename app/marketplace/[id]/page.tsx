'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import Link from 'next/link';

interface Product {
  id: string;
  title: string;
  base_price_mad: number;
  marketplace_price_mad: number;
  moq: number;
  stock: number;
  image_urls?: string[];
  image_url?: string; // Legacy support
  created_at: string;
  factory_id?: string;
  description?: string;
  category?: string;
}

interface Factory {
  id: string;
  company_name?: string;
  email?: string;
}

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  
  const [product, setProduct] = useState<Product | null>(null);
  const [factory, setFactory] = useState<Factory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    checkAuth();
  }, []);

  useEffect(() => {
    const fetchProduct = async () => {
      if (!productId) return;
      
      try {
        const supabase = createClient();
        
        const { data, error } = await supabase
          .from('products')
          .select('*')
          .eq('id', productId)
          .single();
        
        if (error) {
          setError('Product not found');
          return;
        }
        
        setProduct(data);
        
        // Fetch factory details
        if (data.factory_id) {
          const { data: factoryData } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.factory_id)
            .single();
          
          setFactory(factoryData);
        }
      } catch (err) {
        setError('Error loading product');
      } finally {
        setLoading(false);
      }
    };
    
    fetchProduct();
  }, [productId]);

  const handleContactSupplier = () => {
    if (!user) {
      router.push('/login');
      return;
    }
    
    // Redirect to buyer dashboard with product pre-selected for chat
    router.push(`/dashboard/buyer?chatProductId=${productId}`);
  };

  const handleOrderNow = () => {
    if (!user) {
      router.push('/login');
      return;
    }
    
    // Redirect to buyer dashboard with product pre-selected for order
    router.push(`/dashboard/buyer?orderProductId=${productId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600 dark:text-slate-300">Loading product...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 text-xl">{error || 'Product not found'}</p>
          <Link 
            href="/dashboard/buyer" 
            className="mt-4 inline-block text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            ← Back to Marketplace
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <Link 
              href="/dashboard/buyer" 
              className="flex items-center space-x-2 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Back to Marketplace</span>
            </Link>
            
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Product Details</h1>
            
            <div className="w-24"></div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Product Info Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Image Gallery */}
          <div className="space-y-4">
            <div className="aspect-square bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-gray-200 dark:border-slate-800 shadow-lg relative">
              {(product.image_urls && product.image_urls.length > 0) || product.image_url ? (
                <div className="flex overflow-x-auto h-full snap-x snap-mandatory scrollbar-hide">
                  {(product.image_urls || [product.image_url]).filter(Boolean).map((url, idx) => (
                    <div key={idx} className="flex-shrink-0 w-full h-full snap-center">
                      <img 
                        src={url} 
                        alt={`${product.title} - ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-100 dark:bg-slate-800">
                  <svg className="w-24 h-24 text-gray-400 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              )}
              {/* Image counter */}
              {product.image_urls && product.image_urls.length > 1 && (
                <div className="absolute bottom-4 right-4 bg-black/70 text-white px-3 py-1 rounded-full text-sm">
                  {product.image_urls.length} images • swipe to view
                </div>
              )}
            </div>
            
            {/* Thumbnail Gallery */}
            {(product.image_urls && product.image_urls.length > 0) && (
              <div className="flex space-x-2 overflow-x-auto scrollbar-hide pb-2">
                {product.image_urls.map((url, idx) => (
                  <div key={idx} className="flex-shrink-0 w-20 h-20 rounded-lg border-2 border-blue-500 overflow-hidden cursor-pointer">
                    <img 
                      src={url} 
                      alt={`${product.title} - ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                {product.title}
              </h1>
              {product.category && (
                <span className="inline-block px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-sm rounded-full">
                  {product.category}
                </span>
              )}
            </div>

            {/* Price Section */}
            <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-gray-200 dark:border-slate-800">
              <div className="flex items-baseline space-x-2 mb-2">
                <span className="text-4xl font-bold text-green-600">
                  {product.marketplace_price_mad.toFixed(2)} MAD
                </span>
                <span className="text-slate-500 dark:text-slate-400">/ unit</span>
              </div>
              
              <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                <p>Base Price: <span className="line-through">{product.base_price_mad.toFixed(2)} MAD</span></p>
                <p>Platform Discount Applied</p>
              </div>
            </div>

            {/* MOQ & Stock */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-orange-50 dark:bg-orange-900/20 rounded-xl p-4 border border-orange-200 dark:border-orange-800">
                <p className="text-sm text-orange-600 dark:text-orange-400 font-medium">Minimum Order</p>
                <p className="text-2xl font-bold text-orange-700 dark:text-orange-300">{product.moq} units</p>
              </div>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">Available Stock</p>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{product.stock} units</p>
              </div>
            </div>

            {/* Factory Info */}
            {factory && (
              <div className="bg-gray-100 dark:bg-slate-800 rounded-xl p-4">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Supplier</p>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {factory.company_name || 'Verified Factory'}
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-3">
              <button
                onClick={handleContactSupplier}
                className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-lg transition-colors shadow-lg hover:shadow-xl"
              >
                <span className="flex items-center justify-center space-x-2">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <span>Contact Supplier</span>
                </span>
              </button>
              
              <button
                onClick={handleOrderNow}
                className="w-full py-4 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-semibold text-lg transition-colors shadow-lg hover:shadow-xl"
              >
                <span className="flex items-center justify-center space-x-2">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <span>Order Now</span>
                </span>
              </button>
            </div>

            {/* Trust Badges */}
            <div className="flex items-center space-x-6 text-sm text-slate-600 dark:text-slate-400">
              <div className="flex items-center space-x-1">
                <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Verified Factory</span>
              </div>
              <div className="flex items-center space-x-1">
                <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Secure Payment</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full Description Section */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-gray-200 dark:border-slate-800">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Product Description</h2>
          <div className="prose dark:prose-invert max-w-none">
            {product.description ? (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            ) : (
              <div className="space-y-4 text-slate-600 dark:text-slate-300">
                <p className="leading-relaxed">
                  This high-quality product is sourced directly from verified Moroccan factories. 
                  Perfect for B2B wholesale buyers looking for competitive pricing and reliable supply.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                  <div className="p-4 bg-gray-50 dark:bg-slate-800 rounded-lg">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Quality Assurance</h3>
                    <p className="text-sm">All products undergo strict quality control before shipping.</p>
                  </div>
                  <div className="p-4 bg-gray-50 dark:bg-slate-800 rounded-lg">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Bulk Pricing</h3>
                    <p className="text-sm">Special discounts available for orders above 100 units.</p>
                  </div>
                  <div className="p-4 bg-gray-50 dark:bg-slate-800 rounded-lg">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Fast Shipping</h3>
                    <p className="text-sm">Express delivery available to major global destinations.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Contact CTA */}
        <div className="mt-8 bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-bold text-white mb-2">Ready to Negotiate?</h2>
          <p className="text-blue-100 mb-6">Contact the supplier directly to discuss pricing, shipping, and customization options.</p>
          <button
            onClick={handleContactSupplier}
            className="px-8 py-3 bg-white text-blue-600 rounded-xl font-semibold hover:bg-blue-50 transition-colors"
          >
            Start Negotiation
          </button>
        </div>
      </main>
    </div>
  );
}
