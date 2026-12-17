import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2, XCircle, AlertTriangle, Copy, Check, Printer,
  ArrowRight, KeyRound, Loader2
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import QGenixLogo from '../components/QGenixLogo';
import ThemeToggle from '../components/ThemeToggle';
import { API_BASE } from '../config';

export default function PaymentResult() {
  const [searchParams] = useSearchParams();
  const statusParam = (searchParams.get('status') || 'success').toLowerCase();
  const tranId = searchParams.get('tran_id') || '';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(tranId));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!tranId) return;
    const fetchStatus = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/payment/status/?tran_id=${encodeURIComponent(tranId)}`);
        const data = await res.json();
        if (res.ok && data.order) {
          setOrder(data.order);
        }
      } catch (err) {
        console.error('Failed to fetch order status:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStatus();
  }, [tranId]);

  const handleCopyKey = () => {
    if (!order?.licenseKey) return;
    navigator.clipboard.writeText(order.licenseKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isSuccess = statusParam === 'success' && (!order || order.status === 'Active');
  const isCancel = statusParam === 'cancel' || order?.status === 'Cancelled';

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
            <Link to="/login" className="btn btn-secondary" style={{ padding: '8px 18px' }}>Portal Login</Link>
          </div>
        </header>

        <main style={{ flex: 1, padding: '44px 20px 72px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '680px', padding: 'clamp(24px, 4vw, 40px)', borderRadius: '22px', border: '1px solid var(--border-color)' }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '32px' }}>
                <Loader2 size={32} style={{ margin: '0 auto 12px', color: 'var(--accent-primary)', animation: 'spin 1s linear infinite' }} />
                <p style={{ color: 'var(--text-secondary)' }}>Loading verified receipt from database...</p>
              </div>
            ) : isSuccess ? (
              <>
                <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                  <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.16)', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                    <CheckCircle2 size={34} />
                  </div>
                  <h1 style={{ fontSize: '1.75rem', fontWeight: 900, marginBottom: '6px' }}>Subscription Activated!</h1>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
                    Your payment has been verified and saved in the QGenix database.
                  </p>
                </div>

                {order && (
                  <>
                    <div style={{ padding: '16px 20px', borderRadius: '14px', background: 'rgba(139, 92, 246, 0.12)', border: '1px solid rgba(139, 92, 246, 0.35)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '22px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <KeyRound size={20} color="#A78BFA" />
                        <div>
                          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 700 }}>Official License Key</div>
                          <div style={{ fontSize: '1.05rem', fontWeight: 800, fontFamily: 'monospace' }}>{order.licenseKey}</div>
                        </div>
                      </div>
                      <button type="button" onClick={handleCopyKey} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy Key</>}
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', fontSize: '0.88rem', marginBottom: '24px', padding: '18px', borderRadius: '14px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)' }}>
                      <div><span style={{ color: 'var(--text-muted)' }}>Invoice No:</span> <strong>{order.invoiceNo}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Transaction ID:</span> <strong style={{ fontFamily: 'monospace' }}>{order.tran_id}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Client Name:</span> <strong>{order.name}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Institution:</span> <strong>{order.userRole}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Plan Tier:</span> <strong>{order.planTier} ({order.billingCycle})</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Amount Paid:</span> <strong style={{ color: '#10B981' }}>{order.amountPaid}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Payment Channel:</span> <strong>{order.paymentMethod}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Valid Until:</span> <strong>{order.expiryDate}</strong></div>
                    </div>
                  </>
                )}

                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => window.print()} className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '11px 20px' }}>
                    <Printer size={16} /> Print / Save Invoice
                  </button>
                  <Link to="/login" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '11px 24px' }}>
                    Proceed to Login <ArrowRight size={16} />
                  </Link>
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: isCancel ? 'rgba(245, 158, 11, 0.16)' : 'rgba(239, 68, 68, 0.16)', color: isCancel ? '#F59E0B' : '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                  {isCancel ? <AlertTriangle size={34} /> : <XCircle size={34} />}
                </div>
                <h1 style={{ fontSize: '1.65rem', fontWeight: 900, marginBottom: '8px' }}>
                  {isCancel ? 'Payment Cancelled' : 'Payment Failed'}
                </h1>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                  {isCancel
                    ? 'You cancelled the checkout session. No charges were recorded.'
                    : 'The sandbox payment simulation failed. You can retry the checkout anytime.'}
                </p>
                {tranId && (
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontFamily: 'monospace', marginBottom: '24px' }}>
                    Reference: {tranId}
                  </p>
                )}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  {tranId && (
                    <Link to={`/payment-checkout?tran_id=${encodeURIComponent(tranId)}`} className="btn btn-primary">
                      Retry Checkout
                    </Link>
                  )}
                  <Link to="/get-started" className="btn btn-secondary">Back to Pricing</Link>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
