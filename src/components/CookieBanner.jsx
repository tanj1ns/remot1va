import React from 'react';

export default function CookieBanner({ visible, onChoose, onOpenPrivacy }) {
  if (!visible) return null;

  return (
    <div className="cookie-banner" role="region" aria-label="Cookie preferences">
      <div className="cookie-banner-text">
        We use essential cookies to keep Remot1va working and remember your theme.{' '}
        <button type="button" className="text-link" onClick={onOpenPrivacy}>
          Privacy Policy
        </button>
      </div>
      <div className="cookie-banner-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChoose('essential')}>
          Essential only
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onChoose('all')}>
          Accept all
        </button>
      </div>
    </div>
  );
}
