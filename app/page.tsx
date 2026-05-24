'use client';

import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();

  return (
    <div style={{ background: '#080b14' }}>
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          33%       { transform: translateY(-20px) rotate(1deg); }
          66%       { transform: translateY(-10px) rotate(-1deg); }
        }
        @keyframes orbit {
          from { transform: rotate(0deg) translateX(120px) rotate(0deg); }
          to   { transform: rotate(360deg) translateX(120px) rotate(-360deg); }
        }
        @keyframes pulse-ring {
          0%   { transform: scale(1); opacity: 0.8; }
          100% { transform: scale(2.5); opacity: 0; }
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(40px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }
        @keyframes glow {
          0%, 100% { box-shadow: 0 0 30px rgba(124,58,237,0.4); }
          50%       { box-shadow: 0 0 80px rgba(236,72,153,0.6); }
        }
        @keyframes count-up {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .gradient-text {
          background: linear-gradient(135deg, #a78bfa, #f472b6, #a78bfa);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
      `}</style>

      {/* NAVBAR */}
      <nav style={{ background: 'rgba(8,11,20,0.8)', backdropFilter: 'blur(20px)', borderBottom: '1px solid #1e2a45' }}
        className="fixed top-0 w-full z-50 h-16 flex items-center justify-between px-8">

        <span className="gradient-text text-2xl font-black">B2B Morocco</span>

        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/login')}
            style={{ color: '#94a3b8', border: '1px solid #1e2a45' }}
            className="px-5 py-2 rounded-full text-sm font-medium hover:border-purple-500/50 hover:text-white transition-all">
            Connexion
          </button>
          <button onClick={() => router.push('/signup/factory')}
            style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
            className="px-5 py-2 rounded-full text-sm font-bold text-white hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-purple-500/30">
            Commencer →
          </button>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section style={{ background: '#080b14', minHeight: '100vh', paddingTop: '64px' }}
        className="relative flex items-center justify-center overflow-hidden">

        <div style={{
          position: 'absolute', top: '10%', left: '10%',
          width: '600px', height: '600px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(124,58,237,0.15) 0%, transparent 70%)',
          animation: 'float 8s ease-in-out infinite'
        }} />
        <div style={{
          position: 'absolute', bottom: '10%', right: '10%',
          width: '500px', height: '500px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(236,72,153,0.12) 0%, transparent 70%)',
          animation: 'float 10s ease-in-out infinite reverse'
        }} />

        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: 'linear-gradient(#1e2a4520 1px, transparent 1px), linear-gradient(90deg, #1e2a4520 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }} />

        <div style={{
          position: 'absolute', top: '20%', right: '8%',
          background: 'rgba(14,18,32,0.9)', border: '1px solid #2d1b69',
          borderRadius: '16px', padding: '16px 20px',
          backdropFilter: 'blur(20px)',
          animation: 'float 6s ease-in-out infinite',
          boxShadow: '0 25px 50px rgba(124,58,237,0.2)'
        }}>
          <p style={{ color: '#64748b', fontSize: '11px' }}>Commandes ce mois</p>
          <p style={{ color: '#a78bfa', fontSize: '24px', fontWeight: 900 }}>+2,847</p>
          <p style={{ color: '#10b981', fontSize: '11px' }}>↑ 32% vs mois dernier</p>
        </div>

        <div style={{
          position: 'absolute', bottom: '25%', left: '6%',
          background: 'rgba(14,18,32,0.9)', border: '1px solid #ec489944',
          borderRadius: '16px', padding: '16px 20px',
          backdropFilter: 'blur(20px)',
          animation: 'float 8s ease-in-out infinite 2s',
          boxShadow: '0 25px 50px rgba(236,72,153,0.15)'
        }}>
          <p style={{ color: '#64748b', fontSize: '11px' }}>Usines partenaires</p>
          <p style={{ color: '#f472b6', fontSize: '24px', fontWeight: 900 }}>340+</p>
          <div className="flex gap-1 mt-1">
            {[...Array(5)].map((_, i) => (
              <div key={i} style={{ width: 20, height: 20, borderRadius: '50%', background: `hsl(${270 + i*20}, 70%, 60%)`, border: '2px solid #080b14', marginLeft: i > 0 ? '-6px' : 0 }} />
            ))}
          </div>
        </div>

        <div style={{
          position: 'absolute', top: '55%', right: '12%',
          background: 'rgba(14,18,32,0.9)', border: '1px solid #1e2a45',
          borderRadius: '16px', padding: '12px 16px',
          animation: 'float 7s ease-in-out infinite 1s',
        }}>
          <div className="flex items-center gap-2">
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }} />
            <p style={{ color: '#94a3b8', fontSize: '12px' }}>Nouvelle commande reçue</p>
          </div>
          <p style={{ color: '#f1f5f9', fontSize: '13px', fontWeight: 600, marginTop: 4 }}>Textile × 500 unités</p>
        </div>

        <div className="relative z-10 text-center max-w-4xl px-6">

          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.3)',
            borderRadius: '100px', padding: '6px 16px', marginBottom: '24px',
            animation: 'slide-up 0.6s ease forwards'
          }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#a78bfa', boxShadow: '0 0 8px #a78bfa' }} />
            <span style={{ color: '#a78bfa', fontSize: '13px', fontWeight: 600 }}>
              Plateforme B2B #1 au Maroc
            </span>
          </div>

          <h1 style={{ fontSize: 'clamp(3rem, 8vw, 5.5rem)', fontWeight: 900, lineHeight: 1.1, marginBottom: '24px',
            animation: 'slide-up 0.7s ease forwards 0.1s', opacity: 0 }}>
            <span style={{ color: '#f1f5f9' }}>Commerce B2B</span><br/>
            <span className="gradient-text">Sans Frontières</span>
          </h1>

          <p style={{ color: '#64748b', fontSize: '1.1rem', maxWidth: '500px', margin: '0 auto 40px',
            animation: 'slide-up 0.7s ease forwards 0.2s', opacity: 0 }}>
            Connectez vos usines avec des acheteurs professionnels.
            Négociez, commandez et livrez — tout en un seul endroit.
          </p>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center',
            animation: 'slide-up 0.7s ease forwards 0.3s', opacity: 0 }}>
            <button onClick={() => router.push('/signup/factory')}
              style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)', animation: 'glow 3s ease-in-out infinite' }}
              className="px-8 py-4 rounded-2xl text-white font-bold text-base hover:opacity-90 active:scale-95 transition-all shadow-xl">
              Je suis une Usine →
            </button>
            <button onClick={() => router.push('/signup/buyer')}
              style={{ background: 'rgba(14,18,32,0.8)', border: '1px solid #2d1b69', color: '#a78bfa' }}
              className="px-8 py-4 rounded-2xl font-bold text-base hover:bg-purple-900/20 active:scale-95 transition-all">
              Je suis un Acheteur
            </button>
          </div>
        </div>
      </section>

      {/* STATS SECTION */}
      <section style={{ background: '#0a0d1a', borderTop: '1px solid #1e2a45', borderBottom: '1px solid #1e2a45' }}
        className="py-16 px-8">
        <div className="max-w-5xl mx-auto grid grid-cols-4 gap-8">
          {[
            { value: '340+', label: 'Usines partenaires', color: '#a78bfa' },
            { value: '12K+', label: 'Commandes traitées', color: '#f472b6' },
            { value: '98%', label: 'Taux de satisfaction', color: '#10b981' },
            { value: '5%',  label: 'Commission seulement', color: '#f59e0b' }
          ].map((stat, i) => (
            <div key={i} className="text-center" style={{ animation: `count-up 0.5s ease forwards ${i * 0.1}s`, opacity: 0 }}>
              <p style={{ fontSize: '3rem', fontWeight: 900, color: stat.color }}>{stat.value}</p>
              <p style={{ color: '#64748b', fontSize: '14px' }}>{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section className="py-24 px-8" style={{ background: '#080b14' }}>
        <div className="max-w-5xl mx-auto">
          <h2 className="text-center gradient-text text-4xl font-black mb-4">Comment ça marche ?</h2>
          <p style={{ color: '#64748b', textAlign: 'center', marginBottom: '64px' }}>3 étapes simples pour commencer</p>

          <div className="grid grid-cols-3 gap-8">
            {[
              { step: '01', icon: '🏭', title: 'Inscrivez votre usine', desc: 'Créez votre profil et listez vos produits avec prix et MOQ' },
              { step: '02', icon: '💬', title: 'Négociez en temps réel', desc: 'Recevez des demandes de devis et négociez directement en chat' },
              { step: '03', icon: '🚀', title: 'Concluez la vente', desc: 'Confirmez la commande et gérez la livraison — tout sur la plateforme' }
            ].map((item, i) => (
              <div key={i} style={{
                background: '#0e1220', border: '1px solid #1e2a45',
                borderRadius: '24px', padding: '32px',
                transition: 'all 0.3s ease'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.border = '1px solid #7c3aed44';
                e.currentTarget.style.transform = 'translateY(-8px)';
                e.currentTarget.style.boxShadow = '0 20px 60px rgba(124,58,237,0.15)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.border = '1px solid #1e2a45';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                  <span style={{ fontSize: '2rem' }}>{item.icon}</span>
                  <span style={{ color: '#1e2a45', fontSize: '3rem', fontWeight: 900 }}>{item.step}</span>
                </div>
                <h3 style={{ color: '#f1f5f9', fontSize: '1.1rem', fontWeight: 700, marginBottom: '12px' }}>{item.title}</h3>
                <p style={{ color: '#64748b', fontSize: '14px', lineHeight: 1.6 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER CTA */}
      <section style={{ background: 'linear-gradient(135deg, #1a0b2e, #0d1b2a)', borderTop: '1px solid #2d1b69' }}
        className="py-24 px-8 text-center">
        <h2 style={{ color: '#f1f5f9', fontSize: '3rem', fontWeight: 900, marginBottom: '16px' }}>
          Prêt à développer<br/>
          <span className="gradient-text">votre business ?</span>
        </h2>
        <p style={{ color: '#64748b', marginBottom: '40px' }}>Rejoignez 340+ usines marocaines sur B2B Morocco</p>
        <div className="flex gap-4 justify-center">
          <button onClick={() => router.push('/signup/factory')}
            style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
            className="px-10 py-4 rounded-2xl text-white font-bold text-lg active:scale-95 transition-all shadow-xl shadow-purple-500/30">
            Commencer gratuitement
          </button>
        </div>
      </section>
    </div>
  );
}
