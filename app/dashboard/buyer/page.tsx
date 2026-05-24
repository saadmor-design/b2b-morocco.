'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

interface User {
  id: string;
  email?: string;
  user_metadata?: {
    name?: string;
    company_name?: string;
    contact_email?: string;
  };
}

interface Product {
  id: string;
  title: string;
  category?: string;
  description?: string;
  unit?: string;
  base_price_mad: number;
  marketplace_price_mad: number;
  moq: number;
  stock: number;
  image_urls?: string[];
  image_url?: string;
  video_url?: string;
  factory_id?: string;
  is_on_sale?: boolean;
  sale_price_mad?: number | null;
  in_stock?: boolean;
  created_at: string;
}

interface CartItem {
  product: Product;
  quantity: number;
}

interface Order {
  id: string;
  quantity: number;
  total_amount: number;
  unit_price_paid: number;
  platform_commission?: number;
  status: string;
  checkout_status?: string;
  created_at: string;
  product_id: string;
  product?: Product;
}

type NavTab = 'marketplace' | 'orders' | 'profile';

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500',
  processing: 'bg-blue-500',
  shipped: 'bg-purple-500',
  delivered: 'bg-green-500',
  confirmed: 'bg-blue-500',
  completed: 'bg-green-500',
  cancelled: 'bg-red-500',
};

const categories = [
  'All Products', 'Textile', 'Leather', 'Food', 'Ceramics',
  'Electronics', 'Furniture', 'Beauty', 'Sports'
];

export default function BuyerDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Products');
  const [loading, setLoading] = useState(true);
  const [showCart, setShowCart] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('marketplace');
  const [profileForm, setProfileForm] = useState({ company_name: '', contact_email: '' });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isDark, setIsDark] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  const [productPage, setProductPage] = useState<Product | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [orderQty, setOrderQty] = useState(1);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const profile = user?.user_metadata;

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { router.push('/login'); return; }
        setUser(user);
      } catch { router.push('/login'); }
      finally { setLoading(false); }
    };
    checkAuth();
  }, [router]);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;
      const supabase = createClient();

      const [productsRes, ordersRes, profileRes] = await Promise.all([
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('buyer_orders').select('*').eq('buyer_id', user.id).order('created_at', { ascending: false }),
        supabase.from('profiles').select('company_name, contact_email').eq('id', user.id).single(),
      ]);

      if (productsRes.data) setProducts(productsRes.data);
      if (ordersRes.data) setOrders(ordersRes.data);

      if (!profileRes.error && profileRes.data) {
        setProfileForm({
          company_name: profileRes.data.company_name || '',
          contact_email: profileRes.data.contact_email || user.email || '',
        });
      } else {
        setProfileForm(prev => ({ ...prev, contact_email: user.email || '' }));
      }
    };

    if (user) fetchData();
  }, [user]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
  };

  const handleUpdateProfile = async () => {
    if (!user) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ company_name: profileForm.company_name, contact_email: profileForm.contact_email })
      .eq('id', user.id);

    if (error) {
      setToast({ message: `Error updating profile: ${error.message}`, type: 'error' });
      return;
    }
    setToast({ message: 'Profile updated successfully!', type: 'success' });
  };

  const handleAddToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setToast({ message: `${product.title} added to cart`, type: 'success' });
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const handleUpdateCartQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return;
    setCart(prev =>
      prev.map(item =>
        item.product.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.product.marketplace_price_mad * item.quantity, 0);

  const handleProductClick = (product: Product) => {
    setProductPage(product);
    setActiveImage(0);
  };

  const handleOrder = (product: Product, qty?: number) => {
    const quantity = qty ?? 1;
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [...prev, { product, quantity }];
    });
    setToast({ message: `${product.title} added to cart`, type: 'success' });
  };

  const handleProceedToCheckout = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const orderPromises = cart.map(item =>
      supabase.from('buyer_orders').insert({
        buyer_id: session.user.id,
        product_id: item.product.id,
        quantity: item.quantity,
        unit_price_paid: item.product.marketplace_price_mad,
        total_amount: item.product.marketplace_price_mad * item.quantity,
        platform_commission: 5 * item.quantity,
        status: 'confirmed',
        checkout_status: 'pending',
        payment_method: 'pending'
      }).select().single()
    );

    const results = await Promise.all(orderPromises);
    const firstOrder = results[0]?.data;

    if (!firstOrder) {
      console.error('Order creation failed');
      return;
    }

    setCart([]);
    setShowCart(false);
    router.push(`/checkout/${firstOrder.id}`);
  };

  const fetchOrders = async () => {
    if (!user) return;
    const supabase = createClient();
    const { data } = await supabase.from('buyer_orders').select('*').eq('buyer_id', user.id).order('created_at', { ascending: false });
    if (data) setOrders(data);
  };

  const getImageUrl = (product: Product): string | null => {
    if (product.image_urls && product.image_urls.length > 0) return product.image_urls[0];
    if (product.image_url) return product.image_url;
    return null;
  };

  const filteredProducts = products.filter(product => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = product.title.toLowerCase().includes(q);
    const matchesCategory = selectedCategory === 'All Products' ||
      (product.category?.toLowerCase() === selectedCategory.toLowerCase()) ||
      product.title.toLowerCase().includes(selectedCategory.toLowerCase());
    return matchesSearch && matchesCategory;
  });

  const getTotalSpent = () => orders.reduce((sum, o) => sum + o.total_amount, 0);

  const featuredProduct = filteredProducts[0] || products[0];

  if (loading) {
    return (
      <div style={{ background: '#080b14' }} className="min-h-screen flex items-center justify-center">
        <div style={{ color: '#64748b' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div style={{ background: '#080b14', minHeight: '100vh' }}>
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-8px); }
        }
        @keyframes glow-pulse {
          0%, 100% { box-shadow: 0 0 20px rgba(124,58,237,0.3); }
          50%       { box-shadow: 0 0 40px rgba(236,72,153,0.5); }
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* NAVBAR */}
      <nav style={{ background: 'rgba(8,11,20,0.85)', backdropFilter: 'blur(20px)', borderBottom: '1px solid #1e2a45' }}
        className="sticky top-0 z-50 h-16 flex items-center justify-between px-8">

        <span style={{
          background: 'linear-gradient(135deg, #7c3aed, #ec4899)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          fontSize: '1.4rem', fontWeight: 900
        }}>
          B2B Morocco
        </span>

        <div className="relative w-96">
          <input
            placeholder="Rechercher des produits..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setActiveTab('marketplace'); }}
            style={{ background: '#0e1220', border: '1px solid #1e2a45', color: '#f1f5f9' }}
            className="w-full rounded-full px-5 py-2.5 text-sm outline-none focus:border-purple-500 transition-colors"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500">⌘K</span>
        </div>

        <div className="flex gap-1">
          {['Marketplace', 'Orders', 'Profile'].map(tab => {
            const sectionKey = tab.toLowerCase() as NavTab;
            return (
              <button key={tab} onClick={() => setActiveTab(sectionKey)}
                style={activeTab === sectionKey ? {
                  background: 'linear-gradient(135deg, #7c3aed22, #ec489922)',
                  border: '1px solid #7c3aed55', color: '#a78bfa'
                } : { color: '#64748b' }}
                className="px-4 py-1.5 rounded-full text-sm font-medium transition-all hover:text-white">
                {tab}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <button onClick={() => setShowCart(true)} className="relative p-2 rounded-xl hover:bg-white/5 transition text-slate-400 hover:text-white">
            🛒
            {cart.length > 0 && (
              <span style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                {cart.reduce((s, i) => s + i.quantity, 0)}
              </span>
            )}
          </button>

          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              style={{
                width: '40px', height: '40px', borderRadius: '12px',
                background: 'linear-gradient(135deg, #7c3aed, #ec4899)',
                border: 'none', cursor: 'pointer', color: 'white',
                fontWeight: 900, fontSize: '16px',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
              {profile?.company_name?.[0]?.toUpperCase() ?? 'B'}
            </button>

            {showProfileMenu && (
              <>
                {/* Backdrop to close on outside click */}
                <div
                  onClick={() => setShowProfileMenu(false)}
                  style={{ position: 'fixed', inset: 0, zIndex: 40 }}
                />

                {/* Dropdown menu */}
                <div style={{
                  position: 'absolute', top: '48px', right: 0,
                  background: '#0e1220', border: '1px solid #1e2a45',
                  borderRadius: '16px', padding: '8px',
                  minWidth: '220px', zIndex: 50,
                  boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                  animation: 'fadeUp 0.2s ease forwards'
                }}>
                  {/* User info header */}
                  <div style={{
                    padding: '12px 16px', marginBottom: '4px',
                    borderBottom: '1px solid #1e2a45'
                  }}>
                    <p style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '14px' }}>
                      {profile?.company_name ?? 'Mon compte'}
                    </p>
                    <p style={{ color: '#64748b', fontSize: '12px' }}>
                      {profile?.contact_email ?? ''}
                    </p>
                  </div>

                  {/* Menu items */}
                  {[
                    { icon: '👤', label: 'Mon Profil', action: () => { setActiveTab('profile'); setShowProfileMenu(false) } },
                    { icon: '📦', label: 'Mes Commandes', action: () => { setActiveTab('orders'); setShowProfileMenu(false) } },
                  ].map(item => (
                    <button key={item.label}
                      onClick={item.action}
                      style={{
                        width: '100%', padding: '10px 16px',
                        display: 'flex', alignItems: 'center', gap: '10px',
                        background: 'transparent', border: 'none',
                        borderRadius: '10px', cursor: 'pointer',
                        color: '#94a3b8', fontSize: '13px', fontWeight: 500,
                        textAlign: 'left', transition: 'all 0.15s'
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.background = '#131929'
                        e.currentTarget.style.color = '#f1f5f9'
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.background = 'transparent'
                        e.currentTarget.style.color = '#94a3b8'
                      }}>
                      <span>{item.icon}</span>
                      {item.label}
                    </button>
                  ))}

                  {/* Divider + Sign out */}
                  <div style={{ borderTop: '1px solid #1e2a45', marginTop: '4px', paddingTop: '4px' }}>
                    <button
                      onClick={async () => {
                        const supabase = createClient();
                        await supabase.auth.signOut()
                        router.push('/login')
                      }}
                      style={{
                        width: '100%', padding: '10px 16px',
                        display: 'flex', alignItems: 'center', gap: '10px',
                        background: 'transparent', border: 'none',
                        borderRadius: '10px', cursor: 'pointer',
                        color: '#ef4444', fontSize: '13px', fontWeight: 600,
                        textAlign: 'left', transition: 'all 0.15s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = '#ef444411'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <span>🚪</span>
                      Se déconnecter
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ====================== MARKETPLACE TAB ====================== */}
      {activeTab === 'marketplace' && (
        <div style={{ background: '#080b14', minHeight: '100vh' }} className="flex">

          <aside style={{ borderRight: '1px solid #1e2a45' }}
            className="w-56 shrink-0 p-6 sticky top-16 h-[calc(100vh-64px)] overflow-y-auto">
            <h3 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#64748b' }}>Catégories</h3>
            <ul className="space-y-1">
              {categories.map((cat, i) => (
                <li key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  style={selectedCategory === cat ? {
                    background: 'linear-gradient(135deg, #7c3aed22, #ec489922)',
                    borderLeft: '2px solid #7c3aed', color: '#a78bfa'
                  } : { borderLeft: '2px solid transparent', color: '#64748b' }}
                  className="flex items-center justify-between px-3 py-2 rounded-r-xl cursor-pointer text-sm font-medium hover:text-white transition-all">
                  {cat}
                  {selectedCategory === cat && <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />}
                </li>
              ))}
            </ul>
          </aside>

          <main className="flex-1 p-8">

            <div style={{
              background: 'linear-gradient(135deg, #1a0b2e 0%, #16213e 50%, #0d1b2a 100%)',
              border: '1px solid #2d1b69',
              animation: 'glow-pulse 4s ease-in-out infinite'
            }} className="rounded-3xl p-8 mb-8 flex items-center justify-between relative overflow-hidden">

              <div style={{
                position: 'absolute', top: '-40px', right: '200px',
                width: '200px', height: '200px', borderRadius: '50%',
                background: 'radial-gradient(circle, #7c3aed44, transparent)',
                animation: 'float 6s ease-in-out infinite'
              }} />
              <div style={{
                position: 'absolute', bottom: '-60px', right: '100px',
                width: '150px', height: '150px', borderRadius: '50%',
                background: 'radial-gradient(circle, #ec489944, transparent)',
                animation: 'float 8s ease-in-out infinite reverse'
              }} />

              <div className="relative z-10">
                <span style={{ color: '#a78bfa' }} className="text-sm font-semibold mb-2 block">
                  ✦ Marché B2B Exclusif
                </span>
                <h1 className="text-5xl font-black text-white leading-tight mb-4">
                  Produits<br/>
                  <span style={{
                    background: 'linear-gradient(135deg, #7c3aed, #ec4899)',
                    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
                  }}>Marocains</span>
                </h1>
                <p style={{ color: '#64748b' }} className="text-sm mb-6">
                  Direct d'usine • Prix négociables • Livraison garantie
                </p>
                <button
                  onClick={() => setSelectedCategory('All Products')}
                  style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                  className="px-8 py-3 rounded-full text-white font-bold text-sm hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-purple-500/30">
                  Explorer →
                </button>
              </div>

              {featuredProduct?.image_url && (
                <div style={{ animation: 'float 6s ease-in-out infinite' }}
                  className="relative z-10 w-48 h-48 rounded-2xl overflow-hidden shrink-0">
                  <img src={featuredProduct.image_url} className="w-full h-full object-cover" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredProducts.length === 0 ? (
                <div className="col-span-full text-center py-16">
                  <div className="text-4xl mb-4 text-slate-600">📦</div>
                  <h3 className="text-lg font-medium" style={{ color: '#64748b' }}>Aucun produit trouvé</h3>
                  <p style={{ color: '#475569' }} className="text-sm mt-1">Essayez de modifier votre recherche</p>
                </div>
              ) : (
                filteredProducts.map((product, i) => (
                  <div key={product.id}
                    onClick={() => handleProductClick(product)}
                    style={{
                      background: '#0e1220',
                      border: '1px solid #1e2a45',
                      animation: `slide-up 0.5s ease forwards`,
                      animationDelay: `${i * 0.08}s`,
                      opacity: 0,
                      cursor: 'pointer'
                    }}
                    className="rounded-2xl overflow-hidden hover:border-purple-500/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-purple-500/10 group">

                    <div style={{ background: '#131929', height: '180px' }} className="relative overflow-hidden">
                      {getImageUrl(product) ? (
                        <img src={getImageUrl(product)!} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-600 text-4xl">📦</div>
                      )}

                      <div style={{ background: 'linear-gradient(to top, #0e1220dd, transparent)' }}
                        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                      <span style={{ background: '#1e2a45', color: '#a78bfa', border: '1px solid #2d1b69' }}
                        className="absolute top-3 left-3 text-xs px-2.5 py-1 rounded-full font-medium">
                        {product.category}
                      </span>

                      {product.is_on_sale && (
                        <span style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                          className="absolute top-3 right-3 text-xs px-2.5 py-1 rounded-full text-white font-bold">
                          PROMO
                        </span>
                      )}
                    </div>

                    <div className="p-4">
                      <h4 style={{ color: '#f1f5f9' }} className="font-semibold mb-1 truncate">{product.title}</h4>

                      <div>
                        {product.is_on_sale && product.sale_price_mad ? (
                          <div>
                            <span style={{ color:'#475569', fontSize:'12px', textDecoration:'line-through', marginRight:'6px' }}>
                              {product.marketplace_price_mad} MAD
                            </span>
                            <span style={{
                              background:'linear-gradient(135deg, #10b981, #059669)',
                              WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
                              fontSize:'1.3rem', fontWeight:900
                            }}>
                              {product.sale_price_mad} MAD
                            </span>
                            <span style={{ background:'#10b98122', color:'#10b981', border:'1px solid #10b98144',
                              borderRadius:'100px', padding:'1px 8px', fontSize:'10px', fontWeight:700, marginLeft:'6px' }}>
                              PROMO
                            </span>
                          </div>
                        ) : (
                          <span style={{
                            background:'linear-gradient(135deg, #a78bfa, #f472b6)',
                            WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
                            fontSize:'1.3rem', fontWeight:900
                          }}>
                            {product.marketplace_price_mad} MAD
                          </span>
                        )}
                        <span style={{ color: '#475569', fontSize: '12px', marginLeft: '6px' }}>
                          / unité
                        </span>
                      </div>

                      <div style={{ color: '#475569' }} className="text-xs mb-4">
                        MOQ: <span style={{ color: '#64748b' }}>{product.moq} unités</span>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleOrder(product); }}
                          style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                          className="flex-1 py-2.5 rounded-xl text-white text-sm font-bold active:scale-95 transition-transform shadow-lg shadow-purple-500/20 hover:shadow-purple-500/40">
                          Commander
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </main>
        </div>
      )}

      {/* ====================== ORDERS TAB ====================== */}
      {activeTab === 'orders' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h2 className="text-2xl font-bold mb-6 text-white">My Orders</h2>
          {orders.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-5xl mb-4 text-slate-600">📋</div>
              <h3 className="text-lg font-medium" style={{ color: '#64748b' }}>No orders yet</h3>
              <p style={{ color: '#475569' }} className="mt-1 text-sm">Browse the marketplace and place your first order</p>
              <button onClick={() => setActiveTab('marketplace')}
                style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                className="mt-4 px-6 py-2 rounded-full text-white text-sm font-bold">Browse Products</button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map(order => (
                <div key={order.id} style={{ background: '#0e1220', border: '1px solid #1e2a45' }}
                  className="rounded-2xl p-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl flex-shrink-0 flex items-center justify-center overflow-hidden" style={{ background: '#131929' }}>
                      {order.product?.image_url
                        ? <img src={order.product.image_url} alt="" className="w-full h-full object-cover" />
                        : <span className="text-xl font-bold" style={{ color: '#1e2a45' }}>#</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-medium text-white">{order.product?.title || `Order #${order.id.slice(0, 8)}`}</h4>
                          <p style={{ color: '#64748b' }} className="text-sm">Qty: {order.quantity} × {order.unit_price_paid?.toFixed(2) || '0.00'} MAD</p>
                        </div>
                        <div className="text-right">
                          <span style={{
                            background: 'linear-gradient(135deg, #a78bfa, #f472b6)',
                            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                            fontSize: '1.1rem', fontWeight: 800
                          }}>{order.total_amount.toFixed(2)} MAD</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white ${STATUS_COLORS[order.status] || 'bg-gray-500'}`}>
                          {order.status}
                        </span>
                        <span style={{ color: '#475569' }} className="text-xs">{new Date(order.created_at).toLocaleDateString()}</span>
                      </div>
                      {order.status === 'confirmed' && order.checkout_status === 'pending' && (
                        <button onClick={() => router.push(`/checkout/${order.id}`)}
                          style={{
                            marginTop:'10px', padding:'8px 20px', borderRadius:'10px',
                            background:'linear-gradient(135deg, #7c3aed, #ec4899)',
                            border:'none', color:'white', fontWeight:700,
                            fontSize:'13px', cursor:'pointer'
                          }}>
                          💳 Finaliser la commande
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* ====================== PROFILE TAB ====================== */}
      {activeTab === 'profile' && (
        <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h2 className="text-2xl font-bold mb-6 text-white">My Profile</h2>
          <div style={{ background: '#0e1220', border: '1px solid #1e2a45' }} className="rounded-2xl p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#64748b' }}>Company Name</label>
              <input
                type="text"
                value={profileForm.company_name}
                onChange={(e) => setProfileForm(prev => ({ ...prev, company_name: e.target.value }))}
                style={{ background: '#080b14', border: '1px solid #1e2a45', color: '#f1f5f9' }}
                className="w-full px-4 py-2 rounded-xl outline-none focus:border-purple-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#64748b' }}>Contact Email</label>
              <input
                type="email"
                value={profileForm.contact_email}
                onChange={(e) => setProfileForm(prev => ({ ...prev, contact_email: e.target.value }))}
                style={{ background: '#080b14', border: '1px solid #1e2a45', color: '#f1f5f9' }}
                className="w-full px-4 py-2 rounded-xl outline-none focus:border-purple-500 transition-colors"
              />
            </div>
            <div className="pt-4" style={{ borderTop: '1px solid #1e2a45' }}>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#475569' }}>Total Orders</label>
                  <p className="text-xl font-bold text-white">{orders.length}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: '#475569' }}>Total Spent</label>
                  <p style={{
                    background: 'linear-gradient(135deg, #a78bfa, #f472b6)',
                    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                    fontSize: '1.25rem', fontWeight: 800
                  }}>{getTotalSpent().toFixed(2)} MAD</p>
                </div>
              </div>
            </div>
            <button onClick={handleUpdateProfile}
              style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
              className="w-full py-2.5 rounded-xl text-white font-bold text-sm active:scale-95 transition-transform">Save Profile</button>
            <button onClick={handleSignOut}
              style={{ border: '1px solid #1e2a45', color: '#64748b' }}
              className="w-full py-2.5 rounded-xl font-medium text-sm hover:bg-white/5 transition-colors">Sign Out</button>
          </div>
        </main>
      )}


      {/* ====================== PRODUCT PAGE OVERLAY ====================== */}
      {productPage && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: '#080b14',
          overflowY: 'auto',
          animation: 'slideInRight 0.3s ease'
        }}>
          <style>{`
            @keyframes slideInRight {
              from { opacity: 0; transform: translateX(40px); }
              to { opacity: 1; transform: translateX(0); }
            }
          `}</style>

          {/* Top bar */}
          <div style={{
            position: 'sticky', top: 0, zIndex: 10,
            background: 'rgba(8,11,20,0.95)', backdropFilter: 'blur(20px)',
            borderBottom: '1px solid #1e2a45',
            padding: '16px 32px',
            display: 'flex', alignItems: 'center', gap: '16px'
          }}>
            <button onClick={() => setProductPage(null)}
              style={{ background:'#131929', border:'1px solid #1e2a45',
                borderRadius:'10px', padding:'8px 16px', color:'#94a3b8',
                cursor:'pointer', fontSize:'14px', display:'flex', alignItems:'center', gap:'8px' }}>
              ← Retour
            </button>
            <span style={{ color:'#64748b', fontSize:'14px' }}>
              Marketplace → {productPage.category} → {productPage.title}
            </span>
          </div>

          <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px' }}>

            {/* ═══════════════════════════════════ */}
            {/* TOP SECTION: Images + Order Panel  */}
            {/* ═══════════════════════════════════ */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px', marginBottom: '40px' }}>

              {/* LEFT: Image Gallery */}
              <div>
                {/* Main image */}
                <div style={{
                  borderRadius: '20px', overflow: 'hidden',
                  height: '400px', background: '#0e1220',
                  border: '1px solid #1e2a45', marginBottom: '12px',
                  position: 'relative'
                }}>
                  {productPage.image_urls?.[activeImage] || productPage.image_url ? (
                    <img
                      src={productPage.image_urls?.[activeImage] ?? productPage.image_url}
                      style={{ width:'100%', height:'100%', objectFit:'cover' }}
                    />
                  ) : (
                    <div style={{ width:'100%', height:'100%', display:'flex',
                      alignItems:'center', justifyContent:'center', fontSize:'5rem' }}>
                      📦
                    </div>
                  )}

                  {/* Promo badge */}
                  {productPage.is_on_sale && (
                    <span style={{
                      position:'absolute', top:'16px', left:'16px',
                      background:'linear-gradient(135deg, #10b981, #059669)',
                      color:'white', padding:'4px 12px', borderRadius:'100px',
                      fontSize:'12px', fontWeight:800
                    }}>
                      PROMO
                    </span>
                  )}
                </div>

                {/* Thumbnail strip */}
                <div style={{ display:'flex', gap:'8px', overflowX:'auto', paddingBottom:'4px' }}>
                  {(productPage.image_urls ?? [productPage.image_url]).filter(Boolean).map((url, i) => (
                    <img key={i} src={url}
                      onClick={() => setActiveImage(i)}
                      style={{
                        width:'72px', height:'72px', borderRadius:'12px',
                        objectFit:'cover', cursor:'pointer', flexShrink:0,
                        border: activeImage === i
                          ? '2px solid #7c3aed'
                          : '1px solid #1e2a45',
                        transition: 'all 0.2s'
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* RIGHT: Product Info + Order Panel */}
              <div>
                {/* Category badge */}
                <span style={{
                  background:'#1e2a45', color:'#a78bfa',
                  padding:'4px 12px', borderRadius:'100px',
                  fontSize:'12px', fontWeight:600, marginBottom:'12px',
                  display:'inline-block'
                }}>
                  {productPage.category}
                </span>

                {/* Title */}
                <h1 style={{
                  color:'#f1f5f9', fontSize:'1.8rem', fontWeight:900,
                  lineHeight:1.2, marginBottom:'16px'
                }}>
                  {productPage.title}
                </h1>

                {/* Price */}
                <div style={{ marginBottom:'20px' }}>
                  {productPage?.is_on_sale && productPage?.sale_price_mad ? (
                    <div>
                      <span style={{
                        color:'#475569', fontSize:'14px',
                        textDecoration:'line-through', marginRight:'10px'
                      }}>
                        {productPage.marketplace_price_mad} MAD
                      </span>
                      <span style={{
                        background:'linear-gradient(135deg, #10b981, #059669)',
                        WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
                        fontSize:'2rem', fontWeight:900
                      }}>
                        {productPage.sale_price_mad} MAD
                      </span>
                      <span style={{
                        background:'#10b98122', color:'#10b981',
                        border:'1px solid #10b98144', borderRadius:'100px',
                        padding:'2px 10px', fontSize:'12px', fontWeight:700,
                        marginLeft:'10px'
                      }}>
                        PROMO
                      </span>
                    </div>
                  ) : (
                    <span style={{
                      background:'linear-gradient(135deg, #a78bfa, #f472b6)',
                      WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
                      fontSize:'2rem', fontWeight:900
                    }}>
                      {productPage?.marketplace_price_mad} MAD
                    </span>
                  )}
                  <span style={{ color:'#475569', fontSize:'13px', marginLeft:'8px' }}>/ unité</span>
                </div>

                {/* MOQ + Stock info */}
                <div style={{
                  background:'#0e1220', border:'1px solid #1e2a45',
                  borderRadius:'16px', padding:'16px', marginBottom:'24px'
                }}>
                  {[
                    { label:'MOQ minimum', value:`${productPage.moq} unités` },
                    { label:'Stock disponible', value:`${productPage.stock ?? '∞'} unités` },
                    { label:'Unité', value: productPage.unit ?? 'pièce' },
                  ].map(row => (
                    <div key={row.label} style={{
                      display:'flex', justifyContent:'space-between',
                      padding:'8px 0', borderBottom:'1px solid #131929',
                      fontSize:'14px'
                    }}>
                      <span style={{ color:'#64748b' }}>{row.label}</span>
                      <span style={{ color:'#f1f5f9', fontWeight:600 }}>{row.value}</span>
                    </div>
                  ))}
                </div>

                {/* Quantity selector */}
                <div style={{ marginBottom:'20px' }}>
                  <label style={{ color:'#94a3b8', fontSize:'13px',
                    fontWeight:600, marginBottom:'8px', display:'block' }}>
                    Quantité
                  </label>
                  <div style={{ display:'flex', alignItems:'center', gap:'12px' }}>
                    <button onClick={() => setOrderQty(Math.max(productPage.moq, orderQty - 1))}
                      style={{ width:'40px', height:'40px', borderRadius:'10px',
                        background:'#131929', border:'1px solid #1e2a45',
                        color:'#f1f5f9', fontSize:'18px', cursor:'pointer' }}>
                      −
                    </button>
                    <input
                      type="number"
                      value={orderQty}
                      min={productPage.moq}
                      onChange={e => setOrderQty(Math.max(productPage.moq, parseInt(e.target.value) || productPage.moq))}
                      style={{ width:'80px', textAlign:'center', background:'#131929',
                        border:'1px solid #1e2a45', color:'#f1f5f9', borderRadius:'10px',
                        padding:'10px', fontSize:'16px', fontWeight:700, outline:'none' }}
                    />
                    <button onClick={() => setOrderQty(orderQty + 1)}
                      style={{ width:'40px', height:'40px', borderRadius:'10px',
                        background:'#131929', border:'1px solid #1e2a45',
                        color:'#f1f5f9', fontSize:'18px', cursor:'pointer' }}>
                      +
                    </button>
                    <span style={{ color:'#64748b', fontSize:'13px' }}>
                      = {((productPage.is_on_sale ? (productPage.sale_price_mad ?? productPage.marketplace_price_mad) : productPage.marketplace_price_mad) * orderQty).toFixed(2)} MAD
                    </span>
                  </div>
                </div>

                {/* Action buttons */}
                <div style={{ display:'flex', flexDirection:'column', gap:'12px' }}>

                  {/* Commander */}
                  <button onClick={() => { handleOrder(productPage, orderQty); setProductPage(null) }}
                    style={{
                      padding:'16px', borderRadius:'16px', border:'none',
                      background:'linear-gradient(135deg, #7c3aed, #ec4899)',
                      color:'white', fontWeight:800, fontSize:'16px', cursor:'pointer',
                      boxShadow:'0 8px 30px rgba(124,58,237,0.4)'
                    }}>
                    🛒 Commander maintenant
                  </button>

                </div>
              </div>
            </div>

            {/* ═══════════════════════════════════ */}
            {/* FACTORY PROFILE SECTION            */}
            {/* ═══════════════════════════════════ */}
            <FactoryProfileSection factoryId={productPage.factory_id} supabase={supabase} />

            {/* ═══════════════════════════════════ */}
            {/* DESCRIPTION + VIDEO                */}
            {/* ═══════════════════════════════════ */}
            <div style={{
              background:'#0e1220', border:'1px solid #1e2a45',
              borderRadius:'24px', padding:'32px', marginTop:'24px'
            }}>
              <h2 style={{ color:'#f1f5f9', fontWeight:800, fontSize:'1.2rem', marginBottom:'20px' }}>
                📝 Description du produit
              </h2>
              <p style={{
                color:'#94a3b8', fontSize:'15px', lineHeight:'1.8',
                whiteSpace:'pre-wrap', wordBreak:'break-word'
              }}>
                {productPage.description ?? 'Aucune description disponible.'}
              </p>

              {/* Video */}
              {productPage.video_url && (
                <div style={{ marginTop:'32px' }}>
                  <h2 style={{ color:'#f1f5f9', fontWeight:800, fontSize:'1.2rem', marginBottom:'16px' }}>
                    🎥 Vidéo de démonstration
                  </h2>
                  <div style={{ borderRadius:'16px', overflow:'hidden', border:'1px solid #1e2a45' }}>
                    <video
                      src={productPage.video_url}
                      controls
                      style={{ width:'100%', maxHeight:'500px', background:'#000' }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================== CART DRAWER ====================== */}
      {showCart && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex justify-end">
          <div className="w-full max-w-md h-full overflow-y-auto shadow-xl" style={{ background: '#0e1220', borderLeft: '1px solid #1e2a45' }}>
            <div className="p-4 border-b flex justify-between items-center" style={{ borderColor: '#1e2a45' }}>
              <h3 className="text-lg font-bold text-white">Cart ({cart.reduce((s, i) => s + i.quantity, 0)} items)</h3>
              <button onClick={() => setShowCart(false)} style={{ color: '#64748b' }} className="hover:text-white">✕</button>
            </div>
            <div className="p-4 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-8"><p style={{ color: '#64748b' }}>Your cart is empty</p></div>
              ) : (
                <>
                  {cart.map(item => (
                    <div key={item.product.id} className="flex gap-4 pb-4" style={{ borderBottom: '1px solid #1e2a45' }}>
                      <div className="w-20 h-20 rounded-xl flex-shrink-0 overflow-hidden" style={{ background: '#131929' }}>
                        {getImageUrl(item.product)
                          ? <img src={getImageUrl(item.product)!} alt={item.product.title} className="w-full h-full object-cover" />
                          : <div className="w-full h-full flex items-center justify-center" style={{ color: '#1e2a45' }}>📦</div>}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between">
                          <h4 className="font-medium text-sm text-white">{item.product.title}</h4>
                          <button onClick={() => handleRemoveFromCart(item.product.id)} className="text-red-500 hover:text-red-700 text-sm">✕</button>
                        </div>
                        <p style={{
                          background: 'linear-gradient(135deg, #a78bfa, #f472b6)',
                          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                          fontWeight: 700
                        }}>{item.product.marketplace_price_mad.toFixed(2)} MAD/unit</p>
                        <div className="flex items-center gap-2 mt-1">
                          <button onClick={() => handleUpdateCartQuantity(item.product.id, item.quantity - 1)}
                            style={{ border: '1px solid #1e2a45', color: '#64748b' }}
                            className="w-7 h-7 rounded flex items-center justify-center text-sm hover:bg-white/5">-</button>
                          <span className="text-sm font-medium text-white">{item.quantity}</span>
                          <button onClick={() => handleUpdateCartQuantity(item.product.id, item.quantity + 1)}
                            style={{ border: '1px solid #1e2a45', color: '#64748b' }}
                            className="w-7 h-7 rounded flex items-center justify-center text-sm hover:bg-white/5">+</button>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="pt-4" style={{ borderTop: '1px solid #1e2a45' }}>
                    <div className="flex justify-between text-sm font-bold">
                      <span style={{ color: '#f1f5f9' }}>Total</span>
                      <span style={{ color: '#10b981' }}>{cartTotal.toFixed(2)} MAD</span>
                    </div>
                    <button onClick={handleProceedToCheckout}
                      style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                      className="w-full py-3 rounded-xl text-white font-bold text-sm active:scale-95 transition-transform">Proceed to Checkout</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}


      {/* Toast */}
      {toast && (
        <div style={{ background: toast.type === 'success' ? 'linear-gradient(135deg, #7c3aed, #ec4899)' : '#dc2626' }}
          className="fixed bottom-4 right-4 px-5 py-3 rounded-2xl shadow-lg z-50 text-white text-sm font-bold">
          {toast.message}
        </div>
      )}
    </div>
  );
}

function FactoryProfileSection({ factoryId, supabase }: { factoryId?: string; supabase: any }) {
  const [factory, setFactory] = useState<any>(null);
  const [orderCount, setOrderCount] = useState(0);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', factoryId)
        .single();
      setFactory(data);

      const { data: products } = await supabase
        .from('products')
        .select('id')
        .eq('factory_id', factoryId);
      const productIds = products?.map((p: { id: string }) => p.id) ?? [];
      if (productIds.length > 0) {
        const { count } = await supabase
          .from('buyer_orders')
          .select('id', { count: 'exact' })
          .eq('status', 'confirmed')
          .in('product_id', productIds);
        setOrderCount(count ?? 0);
      }
    };
    if (factoryId) fetch();
  }, [factoryId, supabase]);

  if (!factory) return null;

  const rating = factory.rating ?? 4.5;
  const ratingCount = factory.rating_count ?? 0;

  return (
    <div style={{
      background:'#0e1220', border:'1px solid #1e2a45',
      borderRadius:'24px', padding:'24px',
      display:'flex', alignItems:'center', justifyContent:'space-between',
      flexWrap:'wrap', gap:'20px'
    }}>
      <div style={{ display:'flex', alignItems:'center', gap:'16px' }}>
        <div style={{
          width:'64px', height:'64px', borderRadius:'16px',
          background:'linear-gradient(135deg, #7c3aed22, #ec489922)',
          border:'1px solid #7c3aed44',
          display:'flex', alignItems:'center', justifyContent:'center',
          fontSize:'24px', fontWeight:900, color:'#a78bfa'
        }}>
          {factory.company_name?.[0]?.toUpperCase() ?? 'F'}
        </div>

        <div>
          <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'4px' }}>
            <h3 style={{ color:'#f1f5f9', fontWeight:800, fontSize:'1.1rem' }}>
              {factory.company_name}
            </h3>
            {factory.verified ? (
              <span style={{
                background:'#10b98122', color:'#10b981',
                border:'1px solid #10b98133',
                padding:'2px 10px', borderRadius:'100px',
                fontSize:'11px', fontWeight:700
              }}>
                ✅ Fournisseur Vérifié
              </span>
            ) : (
              <span style={{
                background:'#f59e0b22', color:'#f59e0b',
                border:'1px solid #f59e0b33',
                padding:'2px 10px', borderRadius:'100px',
                fontSize:'11px', fontWeight:700
              }}>
                ⏳ Non vérifié
              </span>
            )}
          </div>

          <div style={{ display:'flex', alignItems:'center', gap:'6px', marginBottom:'6px' }}>
            {[1,2,3,4,5].map(s => (
              <span key={s} style={{
                color: s <= Math.round(rating) ? '#f59e0b' : '#1e2a45',
                fontSize:'16px'
              }}>★</span>
            ))}
            <span style={{ color:'#f59e0b', fontWeight:700, fontSize:'14px' }}>{rating.toFixed(1)}</span>
            {ratingCount > 0 && (
              <span style={{ color:'#64748b', fontSize:'13px' }}>({ratingCount} avis)</span>
            )}
          </div>

          <div style={{ display:'flex', gap:'16px' }}>
            <span style={{ color:'#64748b', fontSize:'13px' }}>
              📦 {orderCount} commandes
            </span>
            <span style={{ color:'#64748b', fontSize:'13px' }}>
              📅 Membre depuis {new Date(factory.created_at).getFullYear()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
