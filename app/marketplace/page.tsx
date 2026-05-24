'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { getCommissionPerUnit } from '@/lib/pricing';

interface Product {
  id: string;
  title: string;
  description?: string;
  category?: string;
  unit?: string;
  base_price_mad: number;
  marketplace_price_mad: number;
  moq: number;
  stock: number;
  image_urls?: string[];
  image_url?: string;
  factory_id?: string;
  is_on_sale?: boolean;
  sale_price_mad?: number | null;
  in_stock?: boolean;
  created_at: string;
}

interface Factory {
  id: string;
  company_name?: string;
  city?: string;
}

const categories = [
  'All Products', 'Textile', 'Leather', 'Food', 'Ceramics',
  'Electronics', 'Furniture', 'Beauty', 'Sports'
];

export default function MarketplacePage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [factories, setFactories] = useState<Record<string, Factory>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Products');
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const init = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);

      const [productsRes, factoriesRes] = await Promise.all([
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').eq('role', 'factory'),
      ]);

      if (productsRes.data) setProducts(productsRes.data);
      if (factoriesRes.data) {
        const map: Record<string, Factory> = {};
        factoriesRes.data.forEach(f => { map[f.id] = f; });
        setFactories(map);
      }
      setLoading(false);
    };
    init();
  }, []);

  const filteredProducts = products.filter(p => {
    const matchSearch = !searchQuery || p.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchCategory = selectedCategory === 'All Products' || p.category === selectedCategory;
    return matchSearch && matchCategory;
  });

  const getImageUrl = (p: Product) => {
    if (p.image_urls && p.image_urls.length > 0) return p.image_urls[0];
    return p.image_url;
  };

  return (
    <div style={{ background: '#080b14', minHeight: '100vh' }}>
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50%      { transform: translateY(-10px); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .gradient-text {
          background: linear-gradient(135deg, #a78bfa, #f472b6, #a78bfa);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
      `}</style>

      {/* NAV */}
      <nav style={{ background: 'rgba(8,11,20,0.9)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #1e2a45', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="gradient-text" style={{ fontSize: '20px', fontWeight: 900 }}>B2B Morocco</span>
            <span style={{ background: '#1e2a45', color: '#64748b', fontSize: '10px', padding: '2px 8px', borderRadius: '100px', fontWeight: 600 }}>MARKETPLACE</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {user ? (
              <button onClick={() => router.push('/dashboard/buyer')}
                style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)', color: 'white', border: 'none', padding: '8px 20px', borderRadius: '10px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                Dashboard
              </button>
            ) : (
              <>
                <button onClick={() => router.push('/login')}
                  style={{ background: 'transparent', color: '#94a3b8', border: '1px solid #1e2a45', padding: '8px 20px', borderRadius: '10px', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>
                  Sign In
                </button>
                <button onClick={() => router.push('/signup/buyer')}
                  style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)', color: 'white', border: 'none', padding: '8px 20px', borderRadius: '10px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <div style={{ position: 'relative', overflow: 'hidden', padding: '80px 24px', textAlign: 'center' }}>
        <div style={{ position: 'absolute', top: '-150px', left: '50%', transform: 'translateX(-50%)', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(124,58,237,0.15), transparent)', animation: 'float 8s ease-in-out infinite' }} />
        <div style={{ position: 'absolute', bottom: '-100px', right: '-100px', width: '400px', height: '400px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(236,72,153,0.1), transparent)', animation: 'float 10s ease-in-out infinite reverse' }} />
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 800, margin: '0 auto' }}>
          <span style={{ color: '#a78bfa', fontSize: '13px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>B2B Made in Morocco</span>
          <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 900, color: '#f1f5f9', marginTop: 12, lineHeight: 1.1 }}>
            Premium Moroccan<br />
            <span className="gradient-text">Manufacturing Network</span>
          </h1>
          <p style={{ color: '#64748b', fontSize: '15px', marginTop: 16, maxWidth: 500, margin: '16px auto 0' }}>
            Direct access to Morocco&apos;s premier factories. Source textiles, leather, ceramics, and more — factory-direct pricing.
          </p>
          <button onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })}
            style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)', color: 'white', border: 'none', padding: '14px 36px', borderRadius: '14px', fontWeight: 700, fontSize: '15px', cursor: 'pointer', marginTop: 28, boxShadow: '0 8px 32px rgba(124,58,237,0.3)' }}>
            Browse Products ↓
          </button>
        </div>
      </div>

      {/* SEARCH + FILTERS */}
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px 32px' }} id="products">
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ flex: 1, minWidth: 250, position: 'relative' }}>
            <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', width: 16, height: 16 }} viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input type="text" placeholder="Search products..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              style={{ width: '100%', background: '#0e1220', border: '1px solid #1e2a45', color: '#f1f5f9', borderRadius: '12px', padding: '12px 14px 12px 40px', fontSize: '14px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>
        </div>

        {/* Category pills */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 32 }}>
          {categories.map(cat => (
            <button key={cat} onClick={() => setSelectedCategory(cat)}
              style={{
                background: selectedCategory === cat ? 'linear-gradient(135deg, #7c3aed, #ec4899)' : '#0e1220',
                color: selectedCategory === cat ? 'white' : '#64748b',
                border: selectedCategory === cat ? 'none' : '1px solid #1e2a45',
                padding: '8px 18px', borderRadius: '100px', fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                transition: 'all 0.2s',
              }}>
              {cat}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 80 }}>
            <div style={{ width: 36, height: 36, border: '3px solid #1e2a45', borderTopColor: '#7c3aed', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 80 }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: 12 }}>📦</span>
            <p style={{ color: '#64748b', fontSize: '16px' }}>No products found</p>
            <p style={{ color: '#475569', fontSize: '13px', marginTop: 4 }}>Try a different search or category</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
            {filteredProducts.map((product, i) => {
              const commissionPerUnit = getCommissionPerUnit(product.moq);
              const displayPrice = product.base_price_mad + commissionPerUnit;
              const factory = product.factory_id ? factories[product.factory_id] : null;
              return (
                <div key={product.id} onClick={() => router.push(`/marketplace/${product.id}`)}
                  style={{
                    background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px',
                    overflow: 'hidden', cursor: 'pointer', transition: 'all 0.3s',
                    animation: `fadeUp 0.5s ease forwards ${i * 0.05}s`, opacity: 0,
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = '#7c3aed'; e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 12px 40px rgba(124,58,237,0.15)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#1e2a45'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}>
                  <style>{`@keyframes fadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }`}</style>

                  <div style={{ background: '#131929', height: 200, position: 'relative', overflow: 'hidden' }}>
                    {getImageUrl(product) ? (
                      <img src={getImageUrl(product)!} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '3rem' }}>📦</div>
                    )}
                    <span style={{ background: '#1e2a45', color: '#a78bfa', border: '1px solid #2d1b69', position: 'absolute', top: 12, left: 12, fontSize: '11px', padding: '3px 10px', borderRadius: '100px', fontWeight: 600 }}>
                      {product.category || 'General'}
                    </span>
                  </div>

                  <div style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <h3 style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '15px', lineHeight: 1.3, flex: 1 }}>{product.title}</h3>
                      {product.is_on_sale && (
                        <span style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)', color: 'white', fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '100px', marginLeft: 8, whiteSpace: 'nowrap' }}>SALE</span>
                      )}
                    </div>

                    {factory && (
                      <p style={{ color: '#475569', fontSize: '12px', marginBottom: 12 }}>
                        🏭 {factory.company_name || 'Factory'} {factory.city ? `· ${factory.city}` : ''}
                      </p>
                    )}

                    <div style={{ marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <span style={{ color: '#64748b', fontSize: '12px', textDecoration: 'line-through' }}>{product.base_price_mad} MAD</span>
                        <span style={{ background: 'linear-gradient(135deg, #a78bfa, #f472b6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontSize: '1.3rem', fontWeight: 900 }}>{displayPrice} MAD</span>
                        <span style={{ color: '#475569', fontSize: '11px' }}>/u</span>
                      </div>
                      <span style={{ color: '#475569', fontSize: '11px' }}>+{commissionPerUnit} MAD commission / unité</span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#475569', fontSize: '12px' }}>MOQ: <span style={{ color: '#64748b', fontWeight: 600 }}>{product.moq}</span></span>
                      <button onClick={(e) => { e.stopPropagation(); router.push(`/marketplace/${product.id}`); }}
                        style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)', color: 'white', border: 'none', padding: '6px 16px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* FOOTER */}
      <footer style={{ borderTop: '1px solid #1e2a45', padding: '32px 24px', marginTop: 48 }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="gradient-text" style={{ fontWeight: 900, fontSize: '16px' }}>B2B Morocco</span>
            <span style={{ color: '#475569', fontSize: '12px' }}>© 2026 — Premium Manufacturing Network</span>
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            <span style={{ color: '#475569', fontSize: '12px', cursor: 'pointer' }} onClick={() => router.push('/signup/factory')}>For Factories</span>
            <span style={{ color: '#475569', fontSize: '12px', cursor: 'pointer' }} onClick={() => router.push('/signup/buyer')}>For Buyers</span>
            <span style={{ color: '#475569', fontSize: '12px', cursor: 'pointer' }} onClick={() => router.push('/login')}>Sign In</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
