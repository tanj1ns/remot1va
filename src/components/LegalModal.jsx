import React, { useEffect } from 'react';
import { X, Check } from 'lucide-react';

export default function LegalModal({ docKey, monthlyPrice = '$9/mo', onClose, onOpenSubscribe }) {
  useEffect(() => {
    if (!docKey) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docKey, onClose]);

  if (docKey !== 'pricing') return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="legal-modal-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="legal-modal-title">Simple Monthly Pricing</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="legal-body">
          <p className="legal-lead">
            Browsing all open remote jobs on Remot1va is free. A monthly pass unlocks direct applications to every listing.
          </p>
          <div className="pricing-card">
            <div className="pricing-card-head">
              <div>
                <span className="pricing-badge">All-Access Pass</span>
                <h3>Monthly Membership</h3>
              </div>
              <div className="pricing-amount">
                <span className="mono">{monthlyPrice.replace(/\/mo$/i, '')}</span>
                <span className="pricing-period">/ month</span>
              </div>
            </div>
            <ul className="pricing-list">
              <li><Check size={16} /> Unlimited direct applications to all entry-level listings</li>
              <li><Check size={16} /> Curated no-experience remote roles updated weekly</li>
              <li><Check size={16} /> One-step contact application — no long resumes required</li>
              <li><Check size={16} /> Cancel anytime with no hidden fees</li>
            </ul>
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => {
                onClose();
                onOpenSubscribe();
              }}
            >
              Get Monthly Access
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
