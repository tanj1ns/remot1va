import React, { useEffect, useRef, useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';

export default function ApplyModal({ job, subscriberEmail, onClose, onSubmit }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState(subscriberEmail || '');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [website, setWebsite] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const openedAtRef = useRef(Date.now());

  const jobId = job?.id || null;

  useEffect(() => {
    if (!jobId) return;
    openedAtRef.current = Date.now();
    setEmail(subscriberEmail || '');
    setError('');
    setSent(false);
  }, [jobId, subscriberEmail]);

  useEffect(() => {
    if (!jobId) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jobId, onClose]);

  if (!job) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (website.trim() !== '') {
      setSent(true);
      return;
    }
    if (Date.now() - openedAtRef.current < 1200) {
      setError('Please take a moment to review your contact details.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (contact.trim().length < 3) {
      setError('Please enter a phone number, WhatsApp, or Telegram handle.');
      return;
    }
    if (!consent) {
      setError('Please agree to the Privacy Policy before submitting.');
      return;
    }

    setError('');
    try {
      await onSubmit({
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        name,
        email,
        contact,
        note,
        website
      });
      setSent(true);
    } catch (err) {
      setError(err.message || 'Unable to submit application.');
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="apply-modal-title" onClick={onClose}>
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="apply-modal-title">Quick Apply</h2>
            <p className="modal-kicker">{job.title} · {job.company}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {sent ? (
          <div className="success-box">
            <CheckCircle2 size={36} />
            <h3>Application sent</h3>
            <p>
              Your contact details for <strong>{job.title}</strong> have been saved. The hiring team will reach out directly.
            </p>
            <button type="button" className="btn btn-primary btn-full" onClick={onClose}>
              Back to jobs
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="stack-form" noValidate>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              className="hp-trap"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              aria-hidden="true"
            />

            <label className="field">
              <span>Full name *</span>
              <input
                type="text"
                required
                maxLength={100}
                placeholder="Alex Morgan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </label>

            <label className="field">
              <span>Email *</span>
              <input
                type="email"
                required
                maxLength={120}
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Phone / Telegram / WhatsApp *</span>
              <input
                type="text"
                required
                maxLength={80}
                placeholder="+1 555 014 2910 or @alexm"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Short note (optional)</span>
              <textarea
                rows={3}
                maxLength={400}
                placeholder="Your timezone and preferred weekly hours..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>

            <label className="checkbox-field">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                I agree to share my contact details for this role under the{' '}
                <a href="#/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-link">
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a href="#/terms-and-conditions" target="_blank" rel="noopener noreferrer" className="text-link">
                  Terms &amp; Conditions
                </a>.
              </span>
            </label>

            {error && <p className="form-error" role="alert">{error}</p>}

            <button type="submit" className="btn btn-primary btn-full">
              Submit Application
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
