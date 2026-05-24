'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();

    if (profile?.role === 'admin') router.push('/dashboard/admin');
    else if (profile?.role === 'factory') router.push('/dashboard/factory');
    else router.push('/dashboard/buyer');
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    });
  };

  return (
    <div style={{ background: '#080b14', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      className="relative overflow-hidden">

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-10px); }
        }
        .gradient-text {
          background: linear-gradient(135deg, #a78bfa, #f472b6, #a78bfa);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }
      `}</style>

      <div style={{ position: 'absolute', top: '-100px', left: '-100px', width: '500px', height: '500px',
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(124,58,237,0.2), transparent)',
        animation: 'float 8s ease-in-out infinite' }} />
      <div style={{ position: 'absolute', bottom: '-100px', right: '-100px', width: '400px', height: '400px',
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(236,72,153,0.15), transparent)',
        animation: 'float 10s ease-in-out infinite reverse' }} />

      <div style={{ background: 'rgba(14,18,32,0.9)', border: '1px solid #1e2a45',
        borderRadius: '28px', padding: '48px', width: '100%', maxWidth: '420px',
        backdropFilter: 'blur(20px)', position: 'relative', zIndex: 10 }}>

        <div className="text-center mb-8">
          <h1 className="gradient-text text-3xl font-black mb-2">B2B Morocco</h1>
          <p style={{ color: '#64748b', fontSize: '14px' }}>Connectez-vous à votre compte</p>
        </div>

        <button onClick={handleGoogleLogin} disabled={googleLoading}
          style={{ background: '#ffffff', color: '#1a1a2e', border: 'none',
            width: '100%', padding: '12px', borderRadius: '14px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
            fontWeight: 700, fontSize: '14px', cursor: 'pointer',
            marginBottom: '20px', transition: 'all 0.2s',
            boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}>
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path fill="#4285F4" d="M16.51 8H8.98v3h4.3c-.18 1-.74 1.48-1.6 2.04v2.01h2.6a7.8 7.8 0 002.38-5.88c0-.57-.05-.66-.15-1.18z"/>
            <path fill="#34A853" d="M8.98 17c2.16 0 3.97-.72 5.3-1.94l-2.6-2a4.8 4.8 0 01-7.18-2.54H1.83v2.07A8 8 0 008.98 17z"/>
            <path fill="#FBBC05" d="M4.5 10.52a4.8 4.8 0 010-3.04V5.41H1.83a8 8 0 000 7.18l2.67-2.07z"/>
            <path fill="#EA4335" d="M8.98 4.18c1.17 0 2.23.4 3.06 1.2l2.3-2.3A8 8 0 001.83 5.4L4.5 7.49a4.77 4.77 0 014.48-3.31z"/>
          </svg>
          {googleLoading ? 'Connexion...' : 'Continuer avec Google'}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '20px' }}>
          <div style={{ flex: 1, height: 1, background: '#1e2a45' }} />
          <span style={{ color: '#475569', fontSize: '12px' }}>ou par email</span>
          <div style={{ flex: 1, height: 1, background: '#1e2a45' }} />
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input type="email" placeholder="Email" value={email}
            onChange={e => setEmail(e.target.value)} required
            style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9',
              borderRadius: '14px', padding: '12px 16px', fontSize: '14px', outline: 'none' }}
            onFocus={e => e.target.style.border = '1px solid #7c3aed'}
            onBlur={e => e.target.style.border = '1px solid #1e2a45'}
          />
          <input type="password" placeholder="Mot de passe" value={password}
            onChange={e => setPassword(e.target.value)} required
            style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9',
              borderRadius: '14px', padding: '12px 16px', fontSize: '14px', outline: 'none' }}
            onFocus={e => e.target.style.border = '1px solid #7c3aed'}
            onBlur={e => e.target.style.border = '1px solid #1e2a45'}
          />

          {error && (
            <p style={{ color: '#ef4444', fontSize: '13px', textAlign: 'center' }}>⚠️ {error}</p>
          )}

          <button type="submit" disabled={loading}
            style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)',
              border: 'none', color: 'white', padding: '14px',
              borderRadius: '14px', fontWeight: 700, fontSize: '15px',
              cursor: 'pointer', marginTop: '4px', transition: 'all 0.2s',
              opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Connexion...' : 'Se connecter →'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ color: '#64748b', fontSize: '13px' }}>
            Pas encore de compte ?{' '}
            <span onClick={() => router.push('/signup/buyer')}
              style={{ color: '#a78bfa', cursor: 'pointer', fontWeight: 600 }}>
              S'inscrire
            </span>
          </p>
          <p style={{ color: '#64748b', fontSize: '13px' }}>
            Vous êtes une usine ?{' '}
            <span onClick={() => router.push('/signup/factory')}
              style={{ color: '#f472b6', cursor: 'pointer', fontWeight: 600 }}>
              Créer un compte usine
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
