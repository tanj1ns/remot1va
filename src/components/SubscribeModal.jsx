import React, { useEffect, useState } from 'react';
import { X, Lock, Check } from 'lucide-react';

export default function SubscribeModal({ open, onClose, onActivated }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setError('');
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
      setError('Please enter a valid email address.');
      return;
    }
    onActivated(clean);
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sub-modal-title" onClick={onClose}>
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="sub-modal-title">Unlock Job Applications</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p className="modal-subtitle">
          One simple monthly pass gives you instant access to apply for all entry-level remote jobs. No complex dashboard needed.
        </p>

        <div className="plan-summary">
          <div>
            <strong>Remot1va Monthly Pass</strong>
            <span>Cancel anytime · Instant apply access</span>
          </div>
          <div className="plan-price mono">$9<span>/mo</span></div>
        </div>

        <ul className="mini-checks">
          <li><Check size={15} /> Direct contact application on every open job</li>
          <li><Check size={15} /> International card checkout (Stripe / Paddle ready)</li>
        </ul>

        <form onSubmit={handleSubmit} className="stack-form" noValidate>
          <label className="field">
            <span>Your email for membership access</span>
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

          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary btn-full">
            <Lock size={15} /> Continue to Checkout — $9/mo
          </button>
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
          <p className="form-hint">
            Interactive preview: activates instant demo access locally without charging a card.
          </p>
        </form>
      </div>
    </div>
  );
}
