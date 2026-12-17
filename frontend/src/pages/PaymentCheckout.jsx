import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck, Smartphone, CreditCard, CheckCircle2, XCircle,
  AlertTriangle, Lock, ArrowLeft, Loader2
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import QGenixLogo from '../components/QGenixLogo';
import ThemeToggle from '../components/ThemeToggle';
import { API_BASE } from '../config';

const MFS_CHANNELS = [
  { id: 'bKash Merchant', label: 'bKash', color: '#E2136E', hint: 'Test Wallet: 01711-000000 • Test PIN: 1234' },
  { id: 'Nagad Wallet', label: 'Nagad', color: '#F7941D', hint: 'Test Wallet: 01811-000000 • Test PIN: 1234' },
  { id: 'Rocket DBBL', label: 'Rocket', color: '#8C3494', hint: 'Test Account: 01911-0000001 • Test PIN: 1234' },
];

const CARD_CHANNELS = [
  { id: 'Visa Card (Sandbox)', label: 'Visa', color: '#1A1F71' },
  { id: 'Mastercard (Sandbox)', label: 'Mastercard', color: '#EB001B' },
];

export default function PaymentCheckout() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tranId = searchParams.get('tran_id') || '';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('mfs'); // 'mfs' | 'card'
  const [selectedChannel, setSelectedChannel] = useState(MFS_CHANNELS[0].id);
  const [walletNumber, setWalletNumber] = useState('01711000000');
  const [walletPin, setWalletPin] = useState('1234');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('424');
  const [submittingAction, setSubmittingAction] = useState('');

  useEffect(() => {
    if (!tranId) {
      setError('Missing transaction reference.');
      setLoading(false);
      return;
    }
    const loadOrder = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/payment/status/?tran_id=${encodeURIComponent(tranId)}`);
        const data = await res.json();
        if (!res.ok || !data.order) {
          throw new Error(data.error || 'Could not load payment session.');
        }
        setOrder(data.order);
      } catch (err) {
        setError(err.message || 'Failed to load payment order.');
      } finally {
        setLoading(false);
      }
    };
    loadOrder();
  }, [tranId]);

  const handleTabSwitch = (nextTab) => {
    setTab(nextTab);
    setSelectedChannel(nextTab === 'mfs' ? MFS_CHANNELS[0].id : CARD_CHANNELS[0].id);
  };

  const completePayment = async (action) => {
    if (!order || submittingAction) return;
    setSubmittingAction(action);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/auth/payment/sandbox/complete/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tran_id: order.tran_id,
          action,
          payment_method: selectedChannel,
          account_ref: tab === 'mfs' ? walletNumber : cardNumber.replace(/\s+/g, '')
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not process sandbox transaction.');
      }
      navigate(`/payment-result?status=${action}&tran_id=${encodeURIComponent(order.tran_id)}`);
    } catch (err) {
      setError(err.message || 'Sandbox payment error.');
      setSubmittingAction('');
    }
  };

  return (
    <div style={{ position: 'relative', minHeight: '100vh', width: '100%', overflow: 'hidden' }}>
      <AnimatedBackground />
      <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        <header className="public-header" style={{ backdropFilter: 'blur(12px)' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', color: 'inherit' }}>
            <QGenixLogo height={36} />
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ThemeToggle />
            <Link to="/get-started" className="btn btn-secondary" style={{ padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ArrowLeft size={15} /> Back to Plans
            </Link>
          </div>
        </header>

        <main style={{ flex: 1, padding: '36px 20px 64px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '100%', maxWidth: '880px' }}>
            {loading ? (
              <div className="glass-panel" style={{ padding: '48px', textAlign: 'center', borderRadius: '20px' }}>
                <Loader2 size={32} style={{ margin: '0 auto 12px', color: 'var(--accent-primary)', animation: 'spin 1s linear infinite' }} />
                <p style={{ color: 'var(--text-secondary)' }}>Initializing secure sandbox payment session...</p>
              </div>
            ) : error && !order ? (
              <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', borderRadius: '20px' }}>
                <XCircle size={40} style={{ margin: '0 auto 12px', color: '#EF4444' }} />
                <h2 style={{ marginBottom: '8px' }}>Session Unavailable</h2>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>{error}</p>
                <Link to="/get-started" className="btn btn-primary">Return to Pricing</Link>
              </div>
            ) : order ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '24px' }}>
                {/* Order Summary Card */}
                <div className="glass-panel" style={{ padding: '28px', borderRadius: '20px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.14)', color: '#10B981', fontSize: '0.75rem', fontWeight: 700, marginBottom: '16px' }}>
                    <ShieldCheck size={14} /> FREE SANDBOX GATEWAY (TEST MODE)
                  </div>
                  <h2 style={{ margin: '0 0 6px', fontSize: '1.35rem', fontWeight: 800 }}>Order Summary</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginBottom: '20px' }}>
                    No real money is charged in sandbox mode.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Transaction ID</span>
                      <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>{order.tran_id}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Client / Name</span>
                      <span style={{ fontWeight: 600 }}>{order.name}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Institution</span>
                      <span style={{ fontWeight: 600 }}>{order.userRole}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Email</span>
                      <span style={{ fontWeight: 600 }}>{order.email}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Selected Plan</span>
                      <span style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>{order.planTier} ({order.billingCycle})</span>
                    </div>
                  </div>

                  <div style={{ height: '1px', background: 'var(--border-color)', margin: '20px 0' }} />

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Payable Total</span>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.75rem', fontWeight: 900, color: '#10B981' }}>
                        ৳{Number(order.amount_bdt || 0).toLocaleString()} BDT
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        (${Number(order.amount_usd || 0).toFixed(0)} USD)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sandbox Payment Channels Card */}
                <div className="glass-panel" style={{ padding: '28px', borderRadius: '20px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                    <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>Select Payment Channel</h2>
                    <Lock size={16} color="var(--text-muted)" />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '18px' }}>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('mfs')}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: `1.5px solid ${tab === 'mfs' ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                        background: tab === 'mfs' ? 'rgba(139, 92, 246, 0.14)' : 'transparent',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                        cursor: 'pointer'
                      }}
                    >
                      <Smartphone size={16} /> Mobile Banking
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('card')}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: `1.5px solid ${tab === 'card' ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                        background: tab === 'card' ? 'rgba(139, 92, 246, 0.14)' : 'transparent',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                        cursor: 'pointer'
                      }}
                    >
                      <CreditCard size={16} /> Visa / Mastercard
                    </button>
                  </div>

                  {tab === 'mfs' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                        {MFS_CHANNELS.map(ch => {
                          const active = selectedChannel === ch.id;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => setSelectedChannel(ch.id)}
                              style={{
                                padding: '10px 8px',
                                borderRadius: '10px',
                                border: `2px solid ${active ? ch.color : 'var(--border-color)'}`,
                                background: active ? `${ch.color}20` : 'transparent',
                                color: 'var(--text-primary)',
                                fontWeight: 800,
                                fontSize: '0.85rem',
                                cursor: 'pointer'
                              }}
                            >
                              {ch.label}
                            </button>
                          );
                        })}
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                          Sandbox Mobile Wallet Number
                        </label>
                        <input
                          type="text"
                          className="input-field"
                          value={walletNumber}
                          onChange={(e) => setWalletNumber(e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                          Sandbox PIN / OTP
                        </label>
                        <input
                          type="password"
                          className="input-field"
                          value={walletPin}
                          onChange={(e) => setWalletPin(e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        {CARD_CHANNELS.map(ch => {
                          const active = selectedChannel === ch.id;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => setSelectedChannel(ch.id)}
                              style={{
                                padding: '10px 8px',
                                borderRadius: '10px',
                                border: `2px solid ${active ? ch.color : 'var(--border-color)'}`,
                                background: active ? 'rgba(59,130,246,0.14)' : 'transparent',
                                color: 'var(--text-primary)',
                                fontWeight: 800,
                                fontSize: '0.85rem',
                                cursor: 'pointer'
                              }}
                            >
                              {ch.label}
                            </button>
                          );
                        })}
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                          Test Card Number
                        </label>
                        <input
                          type="text"
                          className="input-field"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>Expiry</label>
                          <input type="text" className="input-field" value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} style={{ width: '100%' }} />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>CVV</label>
                          <input type="text" className="input-field" value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} style={{ width: '100%' }} />
                        </div>
                      </div>
                    </div>
                  )}

                  {error && (
                    <div style={{ marginTop: '14px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.14)', color: '#EF4444', fontSize: '0.84rem' }}>
                      {error}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '22px' }}>
                    <button
                      type="button"
                      disabled={Boolean(submittingAction)}
                      onClick={() => completePayment('success')}
                      className="btn btn-primary"
                      style={{ width: '100%', padding: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                    >
                      <CheckCircle2 size={18} />
                      {submittingAction === 'success' ? 'Verifying Transaction...' : `Confirm & Pay ৳${Number(order.amount_bdt || 0).toLocaleString()} (Success)`}
                    </button>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <button
                        type="button"
                        disabled={Boolean(submittingAction)}
                        onClick={() => completePayment('fail')}
                        className="btn btn-secondary"
                        style={{ padding: '10px', fontSize: '0.82rem', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        <AlertTriangle size={14} /> Simulate Fail
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(submittingAction)}
                        onClick={() => completePayment('cancel')}
                        className="btn btn-secondary"
                        style={{ padding: '10px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        <XCircle size={14} /> Cancel Payment
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
