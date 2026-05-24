'use client'
import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

export default function CheckoutPage() {
  const { orderId } = useParams()
  const router = useRouter()
  const supabase = createClient()

  const [order, setOrder] = useState<any>(null)
  const [payMethod, setPayMethod] = useState('virement')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from('buyer_orders')
        .select(`
          *,
          products (
            title, image_url,
            factory:profiles!factory_id (company_name, verified)
          )
        `)
        .eq('id', orderId)
        .single()
      setOrder(data)
    }
    fetch()
  }, [orderId])

  if (!order) return (
    <div style={{ minHeight:'100vh', background:'#080b14',
      display:'flex', alignItems:'center', justifyContent:'center' }}>
      <p style={{ color:'#64748b' }}>Chargement...</p>
    </div>
  )

  const deposit = order.total_amount * 0.5
  const remaining = order.total_amount * 0.5

  const handlePay = async () => {
    setLoading(true)

    await supabase.from('order_payments').insert({
      order_id: order.id,
      buyer_id: order.buyer_id,
      factory_id: order.products?.factory_id,
      total_amount: order.total_amount,
      deposit_50: deposit,
      remaining_50: remaining,
      payment_method: payMethod,
      deposit_status: 'paid'
    })

    await supabase.from('buyer_orders')
      .update({ checkout_status: 'deposit_paid', status: 'processing' })
      .eq('id', order.id)

    setLoading(false)
    setDone(true)
  }

  // ── Success screen ──────────────────────────
  if (done) return (
    <div style={{
      minHeight:'100vh', background:'#080b14',
      display:'flex', alignItems:'center', justifyContent:'center',
      fontFamily:'system-ui'
    }}>
      <div style={{ textAlign:'center', maxWidth:'420px', padding:'32px' }}>
        <div style={{ fontSize:'5rem', marginBottom:'24px' }}>✅</div>
        <h2 style={{ color:'#f1f5f9', fontSize:'1.8rem', fontWeight:900, marginBottom:'12px' }}>
          Dépôt confirmé !
        </h2>
        <p style={{ color:'#64748b', lineHeight:1.6, marginBottom:'32px' }}>
          {deposit.toFixed(2)} MAD bloqués sur la plateforme.
          Le fournisseur va préparer votre commande.
          Vous paierez les {remaining.toFixed(2)} MAD restants à la livraison.
        </p>

        <div style={{ background:'#0e1220', border:'1px solid #1e2a45',
          borderRadius:'20px', padding:'20px', marginBottom:'24px', textAlign:'left' }}>
          {[
            { icon:'🏭', text:'Fournisseur prépare la commande', active:true },
            { icon:'🔍', text:'Inspection qualité', active:false },
            { icon:'🚚', text:'Livraison chez vous', active:false },
            { icon:'💰', text:`Vous payez ${remaining.toFixed(2)} MAD à la livraison`, active:false },
            { icon:'✅', text:'Commande complétée', active:false },
          ].map((s, i) => (
            <div key={i} style={{ display:'flex', gap:'12px', alignItems:'center',
              padding:'10px 0', borderBottom:'1px solid #131929' }}>
              <span style={{ fontSize:'18px' }}>{s.icon}</span>
              <span style={{ fontSize:'13px',
                color: s.active ? '#10b981' : '#475569' }}>
                {s.text}
              </span>
            </div>
          ))}
        </div>

        <button onClick={() => router.push('/dashboard/buyer')}
          style={{ width:'100%', padding:'14px', borderRadius:'14px',
            background:'linear-gradient(135deg, #7c3aed, #ec4899)',
            border:'none', color:'white', fontWeight:700,
            fontSize:'15px', cursor:'pointer' }}>
          Retour au tableau de bord
        </button>
      </div>
    </div>
  )

  // ── Checkout screen ─────────────────────────
  return (
    <div style={{
      minHeight:'100vh', background:'#080b14',
      display:'flex', alignItems:'center', justifyContent:'center',
      padding:'24px', fontFamily:'system-ui'
    }}>
      <div style={{ maxWidth:'520px', width:'100%' }}>

        {/* Back */}
        <button onClick={() => router.back()}
          style={{ background:'transparent', border:'none',
            color:'#64748b', cursor:'pointer', fontSize:'14px',
            marginBottom:'24px', display:'flex', alignItems:'center', gap:'6px' }}>
          ← Retour
        </button>

        <h1 style={{ color:'#f1f5f9', fontSize:'1.6rem',
          fontWeight:900, marginBottom:'6px' }}>
          Finaliser la commande
        </h1>
        <p style={{ color:'#64748b', fontSize:'14px', marginBottom:'28px' }}>
          Paiement sécurisé 50/50 — votre argent est protégé
        </p>

        {/* Order recap */}
        <div style={{ background:'#0e1220', border:'1px solid #1e2a45',
          borderRadius:'20px', padding:'20px', marginBottom:'16px' }}>
          <div style={{ display:'flex', gap:'14px', alignItems:'center', marginBottom:'16px' }}>
            <div style={{ width:'52px', height:'52px', borderRadius:'12px',
              background:'#131929', overflow:'hidden', flexShrink:0 }}>
              {order.products?.image_url ? (
                <img src={order.products.image_url}
                  style={{ width:'100%', height:'100%', objectFit:'cover' }} />
              ) : <div style={{ width:'100%', height:'100%',
                display:'flex', alignItems:'center', justifyContent:'center',
                fontSize:'24px' }}>📦</div>}
            </div>
            <div>
              <p style={{ color:'#f1f5f9', fontWeight:700, fontSize:'15px' }}>
                {order.products?.title}
              </p>
              <p style={{ color:'#64748b', fontSize:'13px' }}>
                {order.products?.factory?.company_name}
                {order.products?.factory?.verified && ' ✅'}
              </p>
            </div>
          </div>

          {[
            { label:'Quantité', value:`${order.quantity} unités` },
            { label:'Prix unitaire', value:`${order.unit_price_paid} MAD` },
            { label:'Total commande', value:`${order.total_amount?.toFixed(2)} MAD`, highlight:true },
          ].map(row => (
            <div key={row.label} style={{ display:'flex', justifyContent:'space-between',
              padding:'8px 0', borderTop:'1px solid #131929', fontSize:'14px' }}>
              <span style={{ color:'#64748b' }}>{row.label}</span>
              <span style={{ color: row.highlight ? '#f1f5f9' : '#94a3b8',
                fontWeight: row.highlight ? 800 : 400 }}>{row.value}</span>
            </div>
          ))}
        </div>

        {/* 50/50 breakdown */}
        <div style={{ background:'#0e1220', border:'1px solid #7c3aed33',
          borderRadius:'20px', padding:'20px', marginBottom:'16px' }}>
          <h3 style={{ color:'#a78bfa', fontWeight:700,
            fontSize:'14px', marginBottom:'14px' }}>
            🔐 Comment fonctionne le paiement ?
          </h3>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px' }}>
            <div style={{ background:'#131929', border:'2px solid #7c3aed44',
              borderRadius:'14px', padding:'14px' }}>
              <p style={{ color:'#64748b', fontSize:'11px', marginBottom:'4px' }}>
                Maintenant (50%)
              </p>
              <p style={{ color:'#a78bfa', fontSize:'1.3rem', fontWeight:900 }}>
                {deposit.toFixed(2)} MAD
              </p>
              <p style={{ color:'#475569', fontSize:'11px', marginTop:'4px' }}>
                Bloqué — protégé
              </p>
            </div>
            <div style={{ background:'#131929', border:'1px solid #1e2a45',
              borderRadius:'14px', padding:'14px' }}>
              <p style={{ color:'#64748b', fontSize:'11px', marginBottom:'4px' }}>
                À la livraison (50%)
              </p>
              <p style={{ color:'#94a3b8', fontSize:'1.3rem', fontWeight:900 }}>
                {remaining.toFixed(2)} MAD
              </p>
              <p style={{ color:'#475569', fontSize:'11px', marginTop:'4px' }}>
                Cash / Virement
              </p>
            </div>
          </div>
        </div>

        {/* Payment method */}
        <div style={{ background:'#0e1220', border:'1px solid #1e2a45',
          borderRadius:'20px', padding:'20px', marginBottom:'20px' }}>
          <h3 style={{ color:'#f1f5f9', fontWeight:700,
            fontSize:'14px', marginBottom:'14px' }}>
            Méthode de paiement (50%)
          </h3>
          <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
            {[
              { id:'virement', icon:'🏦', label:'Virement bancaire',
                sub:'Attijariwafa — RIB fourni après confirmation' },
              { id:'card', icon:'💳', label:'Carte bancaire',
                sub:'Visa, Mastercard, CIH, Banque Populaire' },
              { id:'cash_platform', icon:'💵', label:'Cash à notre agence',
                sub:'Déposez le montant dans nos bureaux' },
            ].map(m => (
              <div key={m.id} onClick={() => setPayMethod(m.id)}
                style={{ display:'flex', alignItems:'center', gap:'12px',
                  padding:'14px', borderRadius:'14px', cursor:'pointer',
                  background: payMethod === m.id ? '#7c3aed11' : '#131929',
                  border: payMethod === m.id
                    ? '1px solid #7c3aed66' : '1px solid #1e2a45',
                  transition:'all 0.2s' }}>
                <span style={{ fontSize:'22px' }}>{m.icon}</span>
                <div style={{ flex:1 }}>
                  <p style={{ color:'#f1f5f9', fontWeight:600, fontSize:'14px' }}>
                    {m.label}
                  </p>
                  <p style={{ color:'#64748b', fontSize:'12px' }}>{m.sub}</p>
                </div>
                <div style={{ width:'20px', height:'20px', borderRadius:'50%',
                  background: payMethod === m.id
                    ? 'linear-gradient(135deg, #7c3aed, #ec4899)' : 'transparent',
                  border: payMethod === m.id ? 'none' : '2px solid #1e2a45',
                  display:'flex', alignItems:'center', justifyContent:'center' }}>
                  {payMethod === m.id && (
                    <div style={{ width:'8px', height:'8px',
                      borderRadius:'50%', background:'white' }} />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pay button */}
        <div style={{ background:'#0e1220', border:'1px solid #1e2a45',
          borderRadius:'20px', padding:'20px' }}>
          <div style={{ display:'flex', justifyContent:'space-between',
            fontSize:'18px', fontWeight:900, marginBottom:'16px' }}>
            <span style={{ color:'#f1f5f9' }}>Total maintenant</span>
            <span style={{ color:'#a78bfa' }}>{deposit.toFixed(2)} MAD</span>
          </div>

          <button onClick={handlePay} disabled={loading}
            style={{ width:'100%', padding:'16px', borderRadius:'16px',
              background: loading ? '#1e2a45'
                : 'linear-gradient(135deg, #7c3aed, #ec4899)',
              border:'none', color:'white', fontWeight:800,
              fontSize:'16px', cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: loading ? 'none' : '0 8px 30px rgba(124,58,237,0.4)',
              transition:'all 0.2s' }}>
            {loading ? 'Traitement...' : `🔐 Confirmer et payer ${deposit.toFixed(2)} MAD`}
          </button>

          <p style={{ color:'#475569', fontSize:'12px',
            textAlign:'center', marginTop:'12px' }}>
            🔒 Remboursement garanti si le produit ne correspond pas
          </p>
        </div>
      </div>
    </div>
  )
}
