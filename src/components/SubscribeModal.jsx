import React, { useEffect, useState } from 'react';
import { X, Lock, Check } from 'lucide-react';
import { api } from '../utils/api';

export default function SubscribeModal({ open, paymentProvider, monthlyPrice, onClose, onActivated }) {
  const [mode, setMode] = useState('subscribe');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setError('');
    setLoading(false);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Please enter a password (at least 6 characters).');
      return;
    }

    setLoading(true);
    try {
      const authRes = await api.authSubscriber({
        email: cleanEmail,
        password,
        mode: mode === 'login' ? 'login' : 'register'
      });

      if (mode === 'login') {
        if (authRes.subscriber?.active) {
          onActivated(authRes.subscriber, authRes.appliedIds || []);
          return;
        }
        setError('Your subscription is not active yet. Click "Get Access" to complete checkout.');
        setMode('subscribe');
        return;
      }

      if (authRes.subscriber?.active) {
        onActivated(authRes.subscriber, authRes.appliedIds || []);
        return;
      }

      const checkout = await api.startCheckout(cleanEmail);
      if (checkout.checkoutUrl) {
        window.location.href = checkout.checkoutUrl;
        return;
      }
      onActivated(checkout.subscriber, authRes.appliedIds || []);
    } catch (err) {
      setError(err.message || 'Unable to continue. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const priceText = monthlyPrice || '$9/mo';
  const isLivePayment = paymentProvider && paymentProvider !== 'demo';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sub-modal-title" onClick={onClose}>
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="sub-modal-title">
            {mode === 'login' ? 'Sign In to Apply' : 'Unlock Job Applications'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p className="modal-subtitle">
          {mode === 'login'
            ? 'Enter the email and password linked to your monthly pass.'
            : 'One simple monthly pass gives you instant access to apply for all entry-level remote jobs.'}
        </p>

        {mode === 'subscribe' && (
          <>
            <div className="plan-summary">
              <div>
                <strong>Remot1va Monthly Pass</strong>
                <span>Cancel anytime · Instant apply access</span>
              </div>
              <div className="plan-price mono">{priceText}</div>
            </div>

            <ul className="mini-checks">
              <li><Check size={15} /> Direct contact application on every open job</li>
              <li><Check size={15} /> Secure international card checkout</li>
            </ul>
          </>
        )}

        <form onSubmit={handleSubmit} className="stack-form" noValidate>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              required
              maxLength={120}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </label>

          <label className="field">
            <span>Password (to keep your access on any device)</span>
            <input
              type="password"
              required
              minLength={6}
              maxLength={100}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            <Lock size={15} />{' '}
            {loading
              ? 'Processing…'
              : mode === 'login'
                ? 'Sign In'
                : `Continue to Checkout — ${priceText}`}
          </button>

          {mode === 'subscribe' && (
            <p className="form-hint">
              By continuing, you agree to our{' '}
              <a href="#/terms-and-conditions" target="_blank" rel="noopener noreferrer" className="text-link">
                Terms &amp; Conditions
              </a>{' '}
              and{' '}
              <a href="#/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-link">
                Privacy Policy
              </a>.
            </p>
          )}

          {!isLivePayment && mode === 'subscribe' && (
            <p className="form-hint">
              Test mode active: unlocks access immediately until live payment keys are added.
            </p>
          )}

          <p className="form-hint">
            {mode === 'subscribe' ? (
              <>
                Already have an active pass?{' '}
                <button type="button" className="text-link" onClick={() => { setMode('login'); setError(''); }}>
                  Sign in
                </button>
              </>
            ) : (
              <>
                Need a monthly pass?{' '}
                <button type="button" className="text-link" onClick={() => { setMode('subscribe'); setError(''); }}>
                  Get access
                </button>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
