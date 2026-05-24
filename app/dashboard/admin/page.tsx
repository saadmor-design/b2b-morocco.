'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { getCommissionPerUnit } from '@/lib/pricing';

type NavSection = 'overview' | 'factories' | 'buyers' | 'orders' | 'revenue';

interface Session {
  access_token: string;
  user: { id: string; email?: string };
}

interface Profile {
  id: string;
  company_name: string;
  contact_email: string;
  phone?: string;
  city?: string;
  role: string;
  verified: boolean;
  is_suspended?: boolean;
  suspension_reason?: string | null;
  created_at: string;
  products?: { count: number }[];
}

interface Order {
  id: string;
  quantity: number;
  total_amount: number;
  unit_price_paid?: number;
  platform_commission?: number;
  status: string;
  placed_at: string;
  created_at: string;
  buyer_id?: string;
  product_id?: string;
  profiles?: { company_name: string; contact_email: string };
  products?: {
    title: string;
    factory_id: string;
    factories?: { company_name: string };
  };
  product?: { title: string };
}

interface FactoryRevenue {
  orders: number;
  revenue: number;
  commission: number;
}

const navItems = [
  { id: 'overview' as NavSection, label: 'Vue d\'ensemble', icon: '🏠' },
  { id: 'factories' as NavSection, label: 'Usines', icon: '🏭' },
  { id: 'buyers' as NavSection, label: 'Acheteurs', icon: '🛒' },
  { id: 'orders' as NavSection, label: 'Commandes', icon: '📦' },
  { id: 'revenue' as NavSection, label: 'Revenus', icon: '💰' },
];

const sectionTitles: Record<NavSection, string> = {
  overview: 'Vue d\'ensemble',
  factories: 'Gestion des usines',
  buyers: 'Gestion des acheteurs',
  orders: 'Toutes les commandes',
  revenue: 'Revenus & Commissions',
};

export default function AdminDashboard() {
  const supabase = createClient();
  const router = useRouter();

  const [adminSession, setAdminSession] = useState<Session | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [loading, setLoading] = useState(true);

  // Overview stats
  const [stats, setStats] = useState({
    factories: 0, buyers: 0, orders: 0, products: 0,
    pendingRFQs: 0, totalRevenue: 0, totalCommission: 0,
  });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);

  // Factories & Buyers
  const [factories, setFactories] = useState<Profile[]>([]);
  const [buyers, setBuyers] = useState<(Profile & { orderCount?: number; totalSpent?: number })[]>([]);

  // All orders
  const [allOrders, setAllOrders] = useState<any[]>([]);

  // Revenue
  const [revenueData, setRevenueData] = useState<Record<string, FactoryRevenue>>({});

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push('/login'); return; }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .single();

      if (profile?.role !== 'admin') { router.push('/login'); return; }

      setAdminSession({ access_token: session.access_token, user: { id: session.user.id, email: session.user.email } });
      fetchAllData();
    };
    checkAdmin();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    await Promise.all([
      fetchStats(),
      fetchFactories(),
      fetchBuyers(),
      fetchAllOrders(),
      fetchRevenue(),
    ]);
    setLoading(false);
  };

  const fetchStats = async () => {
    const [factoriesRes, buyersRes, ordersRes, productsRes, rfqsRes] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact' }).eq('role', 'factory'),
      supabase.from('profiles').select('id', { count: 'exact' }).eq('role', 'buyer'),
      supabase.from('buyer_orders').select('total_amount, platform_commission, quantity, status, id, placed_at, created_at, profiles!buyer_id(company_name), product:product_id(title)'),
      supabase.from('products').select('id', { count: 'exact' }),
      supabase.from('rfq_requests').select('id', { count: 'exact' }).eq('status', 'pending'),
    ]);

    const confirmedOrders = (ordersRes.data || []).filter(o => o.status === 'confirmed');
    const totalGMV = confirmedOrders.reduce((s, o) => s + (o.total_amount || 0), 0);
    const totalCommission = confirmedOrders.reduce((s, o) => s + (o.platform_commission || 0), 0);

    setStats({
      factories: factoriesRes.count ?? 0,
      buyers: buyersRes.count ?? 0,
      orders: ordersRes.data?.length ?? 0,
      products: productsRes.count ?? 0,
      pendingRFQs: rfqsRes.count ?? 0,
      totalRevenue: totalGMV,
      totalCommission,
    });

    setRecentOrders((ordersRes.data || []).slice(0, 5));
  };

  const fetchFactories = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*, products(count)')
      .eq('role', 'factory')
      .order('created_at', { ascending: false });
    setFactories(data || []);
  };

  const fetchBuyers = async () => {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'buyer')
      .order('created_at', { ascending: false });

    const enriched = await Promise.all((profiles || []).map(async (p) => {
      const { data: orders } = await supabase
        .from('buyer_orders')
        .select('total_amount')
        .eq('buyer_id', p.id);
      return {
        ...p,
        orderCount: orders?.length ?? 0,
        totalSpent: orders?.reduce((s, o) => s + (o.total_amount || 0), 0) ?? 0,
      };
    }));
    setBuyers(enriched);
  };

  const fetchAllOrders = async () => {
    const { data } = await supabase
      .from('buyer_orders')
      .select(`
        *,
        profiles!buyer_id (company_name, contact_email),
        products (title, factory_id,
          factories:profiles!factory_id (company_name)
        )
      `)
      .order('placed_at', { ascending: false });
    setAllOrders(data || []);
  };

  const fetchRevenue = async () => {
    const { data } = await supabase
      .from('buyer_orders')
      .select(`
        quantity, total_amount, platform_commission,
        products!inner (factory_id,
          factory:profiles!factory_id (company_name)
        )
      `)
      .eq('status', 'confirmed');

    const byFactory: Record<string, FactoryRevenue> = {};
    (data || []).forEach(order => {
      const name = (order as any).products?.factory?.company_name ?? 'Unknown';
      if (!byFactory[name]) byFactory[name] = { orders: 0, revenue: 0, commission: 0 };
      byFactory[name].orders++;
      byFactory[name].revenue += order.total_amount || 0;
      byFactory[name].commission += order.platform_commission || 0;
    });
    setRevenueData(byFactory);
  };

  const toggleVerify = async (id: string, current: boolean) => {
    await supabase.from('profiles').update({ verified: !current }).eq('id', id);
    fetchFactories();
  };

  const handleSuspend = async (factoryId: string, reason: string) => {
    await supabase.from('profiles').update({ is_suspended: true, suspension_reason: reason }).eq('id', factoryId);
    fetchFactories();
  };

  const handleUnsuspend = async (factoryId: string) => {
    await supabase.from('profiles').update({ is_suspended: false, suspension_reason: null }).eq('id', factoryId);
    fetchFactories();
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const statCards = [
    { label: 'Usines', value: stats.factories, icon: '🏭', color: '#7c3aed', sub: 'partenaires actifs' },
    { label: 'Acheteurs', value: stats.buyers, icon: '🛒', color: '#ec4899', sub: 'inscrits' },
    { label: 'Commandes', value: stats.orders, icon: '📦', color: '#10b981', sub: 'au total' },
    { label: 'Produits', value: stats.products, icon: '🏷️', color: '#f59e0b', sub: 'listés' },
    { label: 'GMV Total', value: `${stats.totalRevenue.toFixed(2)} MAD`, icon: '💵', color: '#06b6d4', sub: 'total transactions plateforme' },
    { label: 'Revenus B2B Morocco', value: `${stats.totalCommission.toFixed(2)} MAD`, icon: '💰', color: '#a78bfa', sub: 'commission gagnée' },
  ];

  if (loading) {
    return (
      <div style={{ background: '#080b14', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 40, height: 40, border: '3px solid #1e2a45', borderTopColor: '#7c3aed', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
          <p style={{ color: '#64748b', fontSize: '14px' }}>Loading dashboard...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen" style={{ background: '#080b14', color: '#f1f5f9' }}>
      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateX(-20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }
        .gradient-text {
          background: linear-gradient(135deg, #a78bfa, #f472b6, #a78bfa);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
      `}</style>

      {/* SIDEBAR */}
      <aside style={{ width: 240, position: 'fixed', left: 0, top: 0, height: '100vh', background: '#0a0d1a', borderRight: '1px solid #1e2a45', zIndex: 50, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #1e2a45' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="gradient-text" style={{ fontSize: '18px', fontWeight: 900 }}>B2B Morocco</span>
            <span style={{ background: '#ef4444', color: 'white', fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '100px', letterSpacing: '0.05em' }}>ADMIN</span>
          </div>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {navItems.map((item, i) => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 14px', borderRadius: '10px', fontSize: '13px', fontWeight: 500,
                border: 'none', cursor: 'pointer', textAlign: 'left',
                animation: `fadeSlideIn 0.3s ease forwards ${i * 0.05}s`, opacity: 0,
                background: activeSection === item.id ? 'rgba(124,58,237,0.1)' : 'transparent',
                color: activeSection === item.id ? '#a78bfa' : '#64748b',
                borderLeft: activeSection === item.id ? '2px solid #7c3aed' : '2px solid transparent',
                transition: 'all 0.2s',
              }}
              onMouseEnter={e => { if (activeSection !== item.id) { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.color = '#94a3b8'; } }}
              onMouseLeave={e => { if (activeSection !== item.id) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748b'; } }}
            >
              <span style={{ fontSize: '18px' }}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ padding: '12px', borderTop: '1px solid #1e2a45' }}>
          <button onClick={handleSignOut}
            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: '10px', fontSize: '13px', border: 'none', cursor: 'pointer', textAlign: 'left', background: 'transparent', color: '#64748b', transition: 'all 0.2s' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = '#ef4444'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748b'; }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main style={{ flex: 1, marginLeft: 240 }}>
        <header style={{ position: 'sticky', top: 0, zIndex: 40, background: 'rgba(8,11,20,0.8)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #1e2a45', padding: '0 32px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 style={{ fontSize: '18px', fontWeight: 600 }}>{sectionTitles[activeSection]}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #7c3aed, #ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '12px', fontWeight: 700 }}>
              {adminSession?.user?.email?.[0]?.toUpperCase() ?? 'A'}
            </div>
          </div>
        </header>

        <div style={{ padding: '32px' }}>
          {activeSection === 'overview' && renderOverview()}
          {activeSection === 'factories' && renderFactories()}
          {activeSection === 'buyers' && renderBuyers()}
          {activeSection === 'orders' && renderOrdersTable()}
          {activeSection === 'revenue' && renderRevenue()}
        </div>
      </main>
    </div>
  );

  function renderOverview() {
    return (
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
          {statCards.map((card, i) => (
            <div key={card.label}
              style={{
                background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px',
                padding: '24px', borderTop: `3px solid ${card.color}`,
                transition: 'all 0.3s', opacity: 0,
                animation: `fadeUp 0.5s ease forwards ${i * 0.08}s`,
              }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: '1.6rem' }}>{card.icon}</span>
                <span style={{ color: card.color, fontSize: '11px', fontWeight: 700, background: `${card.color}22`, padding: '3px 8px', borderRadius: '100px' }}>
                  LIVE
                </span>
              </div>
              <p style={{ color: '#64748b', fontSize: '12px', marginBottom: 4 }}>{card.label}</p>
              <p style={{ color: '#f1f5f9', fontSize: '1.8rem', fontWeight: 900 }}>{card.value}</p>
              <p style={{ color: '#475569', fontSize: '11px', marginTop: 4 }}>{card.sub}</p>
            </div>
          ))}
        </div>

        <div style={{ background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px', padding: '24px', marginTop: 24 }}>
          <h3 style={{ color: '#f1f5f9', fontWeight: 700, marginBottom: 16 }}>Commandes récentes</h3>
          {recentOrders.length === 0 ? (
            <p style={{ color: '#475569', fontSize: '13px' }}>Aucune commande récente.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e2a45' }}>
                  {['#', 'Acheteur', 'Produit', 'Qté', 'Total', 'Statut', 'Date'].map(h => (
                    <th key={h} style={{ color: '#475569', fontSize: '11px', textAlign: 'left', padding: '8px 12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order, i) => (
                  <tr key={order.id} style={{ borderBottom: '1px solid #0e1220', transition: 'background 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#131929'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <td style={{ color: '#475569', fontSize: '12px', padding: '12px', fontFamily: 'monospace' }}>#{order.id.slice(0, 8)}</td>
                    <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{order.profiles?.company_name ?? 'N/A'}</td>
                    <td style={{ color: '#f1f5f9', fontSize: '13px', padding: '12px', fontWeight: 600 }}>{(order as any).product?.title ?? 'N/A'}</td>
                    <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{order.quantity}</td>
                    <td style={{ color: '#10b981', fontSize: '13px', padding: '12px', fontWeight: 700 }}>{order.total_amount?.toFixed(2)} MAD</td>
                    <td style={{ padding: '12px' }}>
                      <span style={{
                        background: order.status === 'confirmed' ? '#10b98122' : order.status === 'pending' ? '#f59e0b22' : '#7c3aed22',
                        color: order.status === 'confirmed' ? '#10b981' : order.status === 'pending' ? '#f59e0b' : '#a78bfa',
                        padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700,
                      }}>
                        {order.status}
                      </span>
                    </td>
                    <td style={{ color: '#475569', fontSize: '12px', padding: '12px' }}>
                      {new Date(order.placed_at || order.created_at).toLocaleDateString('fr-MA')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  function renderFactories() {
    return (
      <div style={{ background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ color: '#f1f5f9', fontWeight: 700 }}>Usines ({factories.length})</h3>
          <button onClick={fetchFactories} style={{ background: 'rgba(124,58,237,0.1)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.3)', padding: '6px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
            Rafraîchir
          </button>
        </div>
        {factories.length === 0 ? (
          <p style={{ color: '#475569', fontSize: '13px' }}>Aucune usine inscrite.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e2a45' }}>
                  {['#', 'Entreprise', 'Email', 'Produits', 'Vérifié', 'Inscrit le', 'Actions'].map(h => (
                    <th key={h} style={{ color: '#475569', fontSize: '11px', textAlign: 'left', padding: '10px 12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {factories.map((f, i) => (
                  <tr key={f.id} style={{ borderBottom: '1px solid #0e1220', transition: 'background 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#131929'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <td style={{ color: '#475569', fontSize: '12px', padding: '12px', fontFamily: 'monospace' }}>{i + 1}</td>
                    <td style={{ color: '#f1f5f9', fontSize: '13px', padding: '12px', fontWeight: 600 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {f.company_name || 'N/A'}
                        {f.is_suspended && (
                          <span style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444', padding: '2px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700 }}>
                            🚫 Suspendu
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{f.contact_email || 'N/A'}</td>
                    <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{f.products?.[0]?.count ?? 0}</td>
                    <td style={{ padding: '12px' }}>
                      <button onClick={() => toggleVerify(f.id, f.verified)}
                        style={{
                          background: f.verified ? '#10b98122' : '#f59e0b22',
                          color: f.verified ? '#10b981' : '#f59e0b',
                          border: `1px solid ${f.verified ? '#10b98144' : '#f59e0b44'}`,
                          padding: '4px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer',
                        }}>
                        {f.verified ? '✅ Vérifié' : '⏳ Vérifier'}
                      </button>
                    </td>
                    <td style={{ color: '#475569', fontSize: '12px', padding: '12px' }}>{new Date(f.created_at).toLocaleDateString('fr-MA')}</td>
                    <td style={{ padding: '12px', display: 'flex', gap: 6 }}>
                      {f.is_suspended ? (
                        <button onClick={() => handleUnsuspend(f.id)}
                          style={{ background: '#10b98122', color: '#10b981', border: '1px solid #10b98144', padding: '4px 12px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer' }}>
                          ✅ Réactiver
                        </button>
                      ) : (
                        <button onClick={() => { const reason = prompt('Raison de suspension (ex: commission impayée):'); if (reason) handleSuspend(f.id, reason); }}
                          style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444', padding: '4px 12px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer' }}>
                          🚫 Suspendre
                        </button>
                      )}
                      <button onClick={() => { if (confirm('Supprimer cette usine ?')) { supabase.from('profiles').delete().eq('id', f.id).then(fetchFactories); } }}
                        style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444', padding: '4px 12px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer' }}>
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  function renderBuyers() {
    return (
      <div style={{ background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ color: '#f1f5f9', fontWeight: 700 }}>Acheteurs ({buyers.length})</h3>
          <button onClick={fetchBuyers} style={{ background: 'rgba(124,58,237,0.1)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.3)', padding: '6px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
            Rafraîchir
          </button>
        </div>
        {buyers.length === 0 ? (
          <p style={{ color: '#475569', fontSize: '13px' }}>Aucun acheteur inscrit.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e2a45' }}>
                  {['#', 'Entreprise', 'Email', 'Commandes', 'Total dépensé', 'Inscrit le', 'Actions'].map(h => (
                    <th key={h} style={{ color: '#475569', fontSize: '11px', textAlign: 'left', padding: '10px 12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {buyers.map((b, i) => (
                  <tr key={b.id} style={{ borderBottom: '1px solid #0e1220', transition: 'background 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#131929'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <td style={{ color: '#475569', fontSize: '12px', padding: '12px', fontFamily: 'monospace' }}>{i + 1}</td>
                    <td style={{ color: '#f1f5f9', fontSize: '13px', padding: '12px', fontWeight: 600 }}>{b.company_name || 'N/A'}</td>
                    <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{b.contact_email || 'N/A'}</td>
                    <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{b.orderCount}</td>
                    <td style={{ color: '#10b981', fontSize: '13px', padding: '12px', fontWeight: 700 }}>{(b.totalSpent || 0).toFixed(2)} MAD</td>
                    <td style={{ color: '#475569', fontSize: '12px', padding: '12px' }}>{new Date(b.created_at).toLocaleDateString('fr-MA')}</td>
                    <td style={{ padding: '12px' }}>
                      <button onClick={() => { if (confirm('Supprimer cet acheteur ?')) { supabase.from('profiles').delete().eq('id', b.id).then(fetchBuyers); } }}
                        style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444', padding: '4px 12px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer' }}>
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  function renderOrdersTable() {
    return (
      <div style={{ background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ color: '#f1f5f9', fontWeight: 700 }}>Toutes les commandes ({allOrders.length})</h3>
          <button onClick={fetchAllOrders} style={{ background: 'rgba(124,58,237,0.1)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.3)', padding: '6px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
            Rafraîchir
          </button>
        </div>
        {allOrders.length === 0 ? (
          <p style={{ color: '#475569', fontSize: '13px' }}>Aucune commande.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e2a45' }}>
                  {['#', 'Acheteur', 'Usine', 'Produit', 'Qté', 'Total', 'Commission', 'Statut', 'Actions'].map(h => (
                    <th key={h} style={{ color: '#475569', fontSize: '11px', textAlign: 'left', padding: '10px 12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allOrders.map(order => {
                  const comm = order.platform_commission || 0;
                  return (
                    <tr key={order.id} style={{ borderBottom: '1px solid #0e1220', transition: 'background 0.2s' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#131929'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <td style={{ color: '#475569', fontSize: '12px', padding: '12px', fontFamily: 'monospace' }}>#{order.id.slice(0, 8)}</td>
                      <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{order.profiles?.company_name ?? 'N/A'}</td>
                      <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{order.products?.factories?.company_name ?? 'N/A'}</td>
                      <td style={{ color: '#f1f5f9', fontSize: '13px', padding: '12px', fontWeight: 600 }}>{order.products?.title ?? 'N/A'}</td>
                      <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{order.quantity}</td>
                      <td style={{ color: '#10b981', fontSize: '13px', padding: '12px', fontWeight: 700 }}>{order.total_amount?.toFixed(2)} MAD</td>
                      <td style={{ color: '#a78bfa', fontSize: '13px', padding: '12px', fontWeight: 600 }}>{comm.toFixed(2)} MAD</td>
                      <td style={{ padding: '12px' }}>
                        <select value={order.status}
                          onChange={async (e) => {
                            await supabase.from('buyer_orders').update({ status: e.target.value }).eq('id', order.id);
                            fetchAllOrders();
                          }}
                          style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', borderRadius: '8px', padding: '4px 8px', fontSize: '12px', outline: 'none' }}>
                          <option value="pending">pending</option>
                          <option value="confirmed">confirmed</option>
                          <option value="processing">processing</option>
                          <option value="shipped">shipped</option>
                          <option value="delivered">delivered</option>
                          <option value="cancelled">cancelled</option>
                        </select>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <button onClick={() => { if (confirm('Supprimer cette commande ?')) { supabase.from('buyer_orders').delete().eq('id', order.id).then(fetchAllOrders); } }}
                          style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444', padding: '4px 10px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer' }}>
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  function renderRevenue() {
    const factoryNames = Object.keys(revenueData);
    const totalFactoryRevenue = factoryNames.reduce((s, name) => s + revenueData[name].revenue, 0);
    const totalFactoryCommission = factoryNames.reduce((s, name) => s + revenueData[name].commission, 0);
    const avgCommission = factoryNames.length > 0 ? totalFactoryCommission / factoryNames.length : 0;

    const summaryCards = [
      { label: 'GMV Total', value: `${totalFactoryRevenue.toFixed(2)} MAD`, icon: '💵', color: '#06b6d4' },
      { label: 'Revenus B2B Morocco', value: `${totalFactoryCommission.toFixed(2)} MAD`, icon: '💰', color: '#a78bfa' },
      { label: 'Commission moyenne / usine', value: `${avgCommission.toFixed(2)} MAD`, icon: '📊', color: '#f59e0b' },
    ];

    return (
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, marginBottom: 24 }}>
          {summaryCards.map((card, i) => (
            <div key={card.label} style={{
              background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px',
              padding: '24px', borderTop: `3px solid ${card.color}`, opacity: 0,
              animation: `fadeUp 0.5s ease forwards ${i * 0.1}s`,
            }}>
              <span style={{ fontSize: '1.6rem', display: 'block', marginBottom: 8 }}>{card.icon}</span>
              <p style={{ color: '#64748b', fontSize: '12px', marginBottom: 4 }}>{card.label}</p>
              <p style={{ color: '#f1f5f9', fontSize: '1.6rem', fontWeight: 900 }}>{card.value}</p>
            </div>
          ))}
        </div>

        <div style={{ background: '#0e1220', border: '1px solid #1e2a45', borderRadius: '20px', padding: '24px' }}>
          <h3 style={{ color: '#f1f5f9', fontWeight: 700, marginBottom: 16 }}>Détail par usine</h3>
          {factoryNames.length === 0 ? (
            <p style={{ color: '#475569', fontSize: '13px' }}>Aucune donnée de revenus.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e2a45' }}>
                  {['Usine', 'Nb commandes', 'CA total', 'Commission due'].map(h => (
                    <th key={h} style={{ color: '#475569', fontSize: '11px', textAlign: 'left', padding: '10px 12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {factoryNames.map((name, i) => {
                  const rd = revenueData[name];
                  return (
                    <tr key={name} style={{ borderBottom: '1px solid #0e1220', transition: 'background 0.2s' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#131929'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <td style={{ color: '#f1f5f9', fontSize: '13px', padding: '12px', fontWeight: 600 }}>{name}</td>
                      <td style={{ color: '#94a3b8', fontSize: '13px', padding: '12px' }}>{rd.orders}</td>
                      <td style={{ color: '#10b981', fontSize: '13px', padding: '12px', fontWeight: 700 }}>{rd.revenue.toFixed(2)} MAD</td>
                      <td style={{ color: '#a78bfa', fontSize: '13px', padding: '12px', fontWeight: 700 }}>{rd.commission.toFixed(2)} MAD</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }
}
