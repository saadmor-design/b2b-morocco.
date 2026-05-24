'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

export default function FactorySignup() {
  const supabase = createClient();
  const router = useRouter();
  const [formData, setFormData] = useState({
    company_name: '',
    email: '',
    password: '',
    phone: '',
    city: '',
    industry_sector: '',
    factory_size: '',
    minimum_order_quantity: '',
    business_registration_number: ''
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.company_name.trim()) {
      setError('Company name is required');
      return;
    }
    if (!formData.email.trim()) {
      setError('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Please enter a valid email address');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            role: 'factory',
            company_name: formData.company_name,
            phone: formData.phone,
            city: formData.city,
            industry_sector: formData.industry_sector,
            factory_size: formData.factory_size,
            minimum_order_quantity: formData.minimum_order_quantity,
            business_registration_number: formData.business_registration_number
          }
        }
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      const user = data.user;
      if (!user) {
        setError('Failed to get user after signup');
        return;
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          role: 'factory',
          company_name: formData.company_name,
          contact_email: formData.email,
          verified: false
        });

      if (profileError) {
        setError(profileError.message);
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password
      });

      if (signInError) {
        setError('Account created but auto-login failed. Please log in manually.');
        setTimeout(() => router.push('/login'), 2000);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/dashboard/factory');
      }, 1500);

    } catch (err) {
      setError('An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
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

      <div style={{ background: 'rgba(14,18,32,0.95)', border: '1px solid #1e2a45',
        borderRadius: '28px', padding: '40px', width: '100%', maxWidth: '440px',
        backdropFilter: 'blur(20px)', position: 'relative', zIndex: 10, maxHeight: '90vh', overflowY: 'auto' }}>

        <div className="text-center mb-6">
          <h1 className="gradient-text text-3xl font-black mb-2">B2B Morocco</h1>
          <p style={{ color: '#64748b', fontSize: '14px' }}>Register your factory</p>
        </div>

        <button onClick={handleGoogleSignup} disabled={googleLoading}
          style={{ background: '#ffffff', color: '#1a1a2e', border: 'none',
            width: '100%', padding: '12px', borderRadius: '14px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
            fontWeight: 700, fontSize: '14px', cursor: 'pointer',
            marginBottom: '16px', transition: 'all 0.2s',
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
          {googleLoading ? 'Redirecting...' : 'Sign up with Google'}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '16px' }}>
          <div style={{ flex: 1, height: 1, background: '#1e2a45' }} />
          <span style={{ color: '#475569', fontSize: '12px' }}>or sign up with email</span>
          <div style={{ flex: 1, height: 1, background: '#1e2a45' }} />
        </div>

        {success && (
          <div style={{ marginBottom: '16px', padding: '12px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: '12px', color: '#4ade80', fontSize: '13px', textAlign: 'center' }}>
            Registration successful! Redirecting to dashboard...
          </div>
        )}

        {error && (
          <div style={{ marginBottom: '16px', padding: '12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '12px', color: '#ef4444', fontSize: '13px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <label htmlFor="company_name" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Company Name</label>
            <input type="text" id="company_name" name="company_name" value={formData.company_name} onChange={handleChange} required placeholder="Enter your company name"
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>

          <div>
            <label htmlFor="email" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Email</label>
            <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} required placeholder="Enter your email"
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>

          <div>
            <label htmlFor="password" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Password</label>
            <input type="password" id="password" name="password" value={formData.password} onChange={handleChange} required minLength={6} placeholder="Create a password"
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>

          <div>
            <label htmlFor="phone" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Phone</label>
            <input type="tel" id="phone" name="phone" value={formData.phone} onChange={handleChange} required placeholder="Enter your phone number"
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>

          <div>
            <label htmlFor="city" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>City</label>
            <input type="text" id="city" name="city" value={formData.city} onChange={handleChange} required placeholder="Enter your city"
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>

          <div>
            <label htmlFor="industry_sector" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Industry Sector</label>
            <select id="industry_sector" name="industry_sector" value={formData.industry_sector} onChange={handleChange} required
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}>
              <option value="">Select industry</option>
              <option value="Textile">Textile</option>
              <option value="Leather">Leather</option>
              <option value="Food">Food</option>
              <option value="Ceramics">Ceramics</option>
              <option value="Electronics">Electronics</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="factory_size" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Factory Size</label>
            <select id="factory_size" name="factory_size" value={formData.factory_size} onChange={handleChange} required
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}>
              <option value="">Select size</option>
              <option value="Small 1-50">Small (1-50 employees)</option>
              <option value="Medium 50-200">Medium (50-200 employees)</option>
              <option value="Large 200+">Large (200+ employees)</option>
            </select>
          </div>

          <div>
            <label htmlFor="minimum_order_quantity" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Minimum Order Quantity</label>
            <input type="text" id="minimum_order_quantity" name="minimum_order_quantity" value={formData.minimum_order_quantity} onChange={handleChange} required placeholder="Enter MOQ"
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>

          <div>
            <label htmlFor="business_registration_number" style={{ color: '#94a3b8', fontSize: '12px', display: 'block', marginBottom: '4px' }}>Business Registration Number (ICE)</label>
            <input type="text" id="business_registration_number" name="business_registration_number" value={formData.business_registration_number} onChange={handleChange} required placeholder="Enter ICE number"
              style={{ background: '#131929', border: '1px solid #1e2a45', color: '#f1f5f9', width: '100%', borderRadius: '14px', padding: '10px 14px', fontSize: '13px', outline: 'none' }}
              onFocus={e => e.target.style.border = '1px solid #7c3aed'}
              onBlur={e => e.target.style.border = '1px solid #1e2a45'} />
          </div>

          <button type="submit" disabled={loading}
            style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)',
              border: 'none', color: 'white', padding: '12px',
              borderRadius: '14px', fontWeight: 700, fontSize: '14px',
              cursor: 'pointer', marginTop: '4px', transition: 'all 0.2s',
              opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Creating account...' : 'Create Account →'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '20px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <p style={{ color: '#64748b', fontSize: '13px' }}>
            Already have an account?{' '}
            <span onClick={() => router.push('/login')}
              style={{ color: '#a78bfa', cursor: 'pointer', fontWeight: 600 }}>
              Sign in
            </span>
          </p>
          <p style={{ color: '#64748b', fontSize: '13px' }}>
            Are you a buyer?{' '}
            <span onClick={() => router.push('/signup/buyer')}
              style={{ color: '#f472b6', cursor: 'pointer', fontWeight: 600 }}>
              Sign up as buyer
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
