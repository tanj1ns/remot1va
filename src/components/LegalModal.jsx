import React, { useEffect } from 'react';
import { X, Check } from 'lucide-react';

const DOCS = {
  pricing: {
    title: 'Simple Monthly Pricing',
    content: (onOpenSubscribe) => (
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
              <span className="mono">$9</span>
              <span className="pricing-period">/ month</span>
            </div>
          </div>
          <ul className="pricing-list">
            <li><Check size={16} /> Unlimited direct applications to all entry-level listings</li>
            <li><Check size={16} /> Curated no-experience remote roles updated weekly</li>
            <li><Check size={16} /> One-step contact application — no long resumes required</li>
            <li><Check size={16} /> Cancel anytime with no hidden fees</li>
          </ul>
          <button type="button" className="btn btn-primary btn-full" onClick={onOpenSubscribe}>
            Get Monthly Access
          </button>
        </div>
      </div>
    )
  },
  terms: {
    title: 'Terms of Service',
    content: () => (
      <div className="legal-body">
        <p><strong>Effective date:</strong> December 2026</p>
        <p>
          Remot1va operates an online job board connecting beginners with entry-level remote opportunities.
          By accessing this website or purchasing a monthly subscription, you agree to these Terms.
        </p>
        <h4>1. Membership & Billing</h4>
        <p>
          Browsing job listings is free. Submitting applications requires an active monthly subscription ($9/month),
          billed automatically each month through our authorized payment processor until cancelled.
        </p>
        <h4>2. No Employment Guarantee</h4>
        <p>
          Remot1va curates remote job openings and forwards applicant contact details to hiring teams.
          We do not guarantee interviews or employment offers.
        </p>
        <h4>3. Acceptable Use</h4>
        <p>
          You agree to submit accurate contact information and not to scrape, resell, or automate submissions on the platform.
        </p>
        <h4>4. Contact</h4>
        <p>Questions regarding these terms may be sent to support@remot1va.com.</p>
      </div>
    )
  },
  privacy: {
    title: 'Privacy Policy',
    content: () => (
      <div className="legal-body">
        <p><strong>Effective date:</strong> December 2026</p>
        <p>
          Remot1va collects only the minimum information required to provide subscription access and transmit your job applications.
        </p>
        <h4>1. Data We Collect</h4>
        <p>
          When you subscribe or apply to a job, we collect your name, email address, and optional contact handle or short note.
          Payment card details are processed directly by our third-party payment provider and are never stored on our servers.
        </p>
        <h4>2. Cookies</h4>
        <p>
          We use essential cookies to remember your cookie choice and selected color theme (dark or light).
          Optional preference cookies are only set if you choose "Accept all".
        </p>
        <h4>3. Data Deletion</h4>
        <p>
          You may request access to or deletion of your personal data at any time by contacting support@remot1va.com.
        </p>
      </div>
    )
  },
  refund: {
    title: 'Refund Policy',
    content: () => (
      <div className="legal-body">
        <p><strong>Effective date:</strong> December 2026</p>
        <p>
          We keep billing transparent and straightforward.
        </p>
        <h4>1. Cancellation</h4>
        <p>
          You may cancel your monthly subscription at any time before your next billing date.
          Access remains active through the end of the current paid period.
        </p>
        <h4>2. 7-Day Refund Window</h4>
        <p>
          If you subscribed by mistake or are unsatisfied within 7 days of your initial charge,
          contact support@remot1va.com with your subscription email for a full refund.
        </p>
      </div>
    )
  }
};

export default function LegalModal({ docKey, onClose, onOpenSubscribe }) {
  useEffect(() => {
    if (!docKey) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docKey, onClose]);

  if (!docKey || !DOCS[docKey]) return null;
  const doc = DOCS[docKey];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="legal-modal-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="legal-modal-title">{doc.title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {doc.content(() => {
          onClose();
          onOpenSubscribe();
        })}
      </div>
    </div>
  );
}
