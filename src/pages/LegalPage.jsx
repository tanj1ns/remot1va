import React from 'react';
import { ArrowLeft } from 'lucide-react';

const LEGAL_PAGES = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'December 20, 2026',
    sections: [
      {
        heading: '1. Overview',
        paragraphs: [
          'Remot1va ("we", "our", or "us") operates an online job board designed to connect entry-level candidates with remote job opportunities. This Privacy Policy explains how we collect, use, and protect your personal information when you visit our website, purchase a monthly membership, or submit a job application.'
        ]
      },
      {
        heading: '2. Information We Collect',
        list: [
          'Account & Membership Information: email address used to activate and verify your monthly access pass.',
          'Application Information: full name, email address, phone or messaging handle (such as WhatsApp or Telegram), and any optional note you provide when applying to a listing.',
          'Payment Information: all subscription payments are processed securely by our authorized third-party payment provider. Remot1va does not collect, process, or store your credit card numbers or banking credentials.',
          'Technical & Preference Data: essential cookies used to remember your cookie consent choice and display theme (dark or light).'
        ]
      },
      {
        heading: '3. How We Use Your Information',
        list: [
          'To provide and verify active monthly subscription access so you can apply to open job listings.',
          'To deliver your submitted contact details to the relevant hiring team or listing administrator.',
          'To prevent spam, automated abuse, and unauthorized access to the platform.',
          'To respond to support, billing, or refund inquiries sent to support@remot1va.com.'
        ]
      },
      {
        heading: '4. Data Sharing & Third Parties',
        paragraphs: [
          'We do not sell, rent, or trade your personal information to third-party advertisers or data brokers. We share your data only with our payment processor (to handle billing and subscription status) and with employers or hiring contacts for the specific roles you choose to apply to.'
        ]
      },
      {
        heading: '5. Cookies & Local Storage',
        paragraphs: [
          'We use essential cookies and browser storage to remember your theme preference and cookie consent status. Optional preference cookies are only stored if you select "Accept all" in our cookie banner. You can change your preference at any time via "Cookie Settings" in the site footer.'
        ]
      },
      {
        heading: '6. Data Retention & Your Rights',
        paragraphs: [
          'We retain your subscription email and submitted applications only as long as necessary to provide the service and comply with legal obligations. You may request access to, correction of, or deletion of your personal data at any time by emailing support@remot1va.com.'
        ]
      },
      {
        heading: '7. Contact Us',
        paragraphs: [
          'If you have any questions about this Privacy Policy or how your data is handled, please contact us at support@remot1va.com.'
        ]
      }
    ]
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'December 20, 2026',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        paragraphs: [
          'By accessing or using Remot1va (the "Service"), you agree to be bound by these Terms & Conditions. If you do not agree to these terms, please do not use the Service.'
        ]
      },
      {
        heading: '2. Description of the Service',
        paragraphs: [
          'Remot1va is a curated remote job board focused on entry-level and beginner-friendly remote positions. Browsing open job listings, filtering by category, and reading job descriptions are free for all visitors. Submitting direct job applications requires an active Monthly Membership.'
        ]
      },
      {
        heading: '3. Monthly Membership & Billing',
        list: [
          'Price: Monthly Membership is billed at $9 USD per month (or the price displayed at checkout).',
          'Renewal: Subscriptions renew automatically each billing cycle unless cancelled before the renewal date.',
          'Payment Processing: Payments are handled by our authorized international payment provider. You authorize recurring charges for the selected plan until cancellation.',
          'Cancellation: You may cancel at any time prior to your next billing date. Your access continues through the end of the current paid period.'
        ]
      },
      {
        heading: '4. No Guarantee of Employment',
        paragraphs: [
          'Remot1va curates remote job openings and transmits applicant contact information to employers. We are not an employer or recruiting agency and do not guarantee interviews, responses, or job offers from any listed company.'
        ]
      },
      {
        heading: '5. User Responsibilities & Prohibited Use',
        list: [
          'Provide accurate and truthful contact details when subscribing or applying for jobs.',
          'Do not scrape, copy, redistribute, or resell job listings from Remot1va.',
          'Do not submit spam, automated bulk applications, or malicious content.',
          'Do not attempt to bypass access controls, rate limits, or payment gates.'
        ]
      },
      {
        heading: '6. Intellectual Property',
        paragraphs: [
          'All branding, design, site copy, and software powering Remot1va remain the property of Remot1va and its licensors. Company names and trademarks appearing in job listings belong to their respective owners.'
        ]
      },
      {
        heading: '7. Limitation of Liability',
        paragraphs: [
          'The Service is provided on an "as is" and "as available" basis. To the fullest extent permitted by law, Remot1va shall not be liable for indirect, incidental, or consequential damages arising from your use of the Service or interactions with third-party employers.'
        ]
      },
      {
        heading: '8. Changes & Contact',
        paragraphs: [
          'We may update these Terms & Conditions from time to time. Continued use of the Service after updates constitutes acceptance of the revised terms. For questions, contact support@remot1va.com.'
        ]
      }
    ]
  },
  refund: {
    title: 'Refund Policy',
    updated: 'December 20, 2026',
    sections: [
      {
        heading: '1. Straightforward Cancellation',
        paragraphs: [
          'You may cancel your Remot1va Monthly Membership at any time before your next billing date. Once cancelled, no further charges will be made and your access will remain active until the end of your current billing period.'
        ]
      },
      {
        heading: '2. 7-Day Refund Guarantee',
        paragraphs: [
          'If you subscribed by mistake or are not satisfied with Remot1va, you may request a full refund within 7 calendar days of your initial payment.'
        ]
      },
      {
        heading: '3. How to Request a Refund',
        list: [
          'Send an email to support@remot1va.com using the email address linked to your subscription.',
          'Include your payment date or transaction receipt if available.',
          'Approved refunds are processed back to your original payment method within 5–10 business days, depending on your bank or card issuer.'
        ]
      }
    ]
  }
};

export default function LegalPage({
  docKey,
  supportEmail = 'support@remot1va.com',
  monthlyPrice = '$9/mo',
  onBackHome,
  onNavigate
}) {
  const page = LEGAL_PAGES[docKey] || LEGAL_PAGES.privacy;
  const formatText = (text) =>
    String(text)
      .replaceAll('support@remot1va.com', supportEmail)
      .replaceAll('$9 USD per month', `${monthlyPrice} (${monthlyPrice.replace(/\/mo$/i, '')} per month)`);

  return (
    <main className="container legal-page">
      <button type="button" className="back-link" onClick={onBackHome}>
        <ArrowLeft size={16} /> Back to Remot1va
      </button>

      <article className="job-detail-card legal-article">
        <div className="legal-page-head">
          <h1>{page.title}</h1>
          <p className="muted">Last updated: <span className="mono">{page.updated}</span></p>
        </div>

        <div className="legal-tabs" aria-label="Legal documents">
          <a
            href="#/privacy-policy"
            className={`pill ${docKey === 'privacy' ? 'pill-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/privacy-policy');
            }}
          >
            Privacy Policy
          </a>
          <a
            href="#/terms-and-conditions"
            className={`pill ${docKey === 'terms' ? 'pill-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/terms-and-conditions');
            }}
          >
            Terms &amp; Conditions
          </a>
          <a
            href="#/refund-policy"
            className={`pill ${docKey === 'refund' ? 'pill-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/refund-policy');
            }}
          >
            Refund Policy
          </a>
        </div>

        <div className="legal-sections">
          {page.sections.map((section) => (
            <section key={section.heading} className="legal-section">
              <h2>{section.heading}</h2>
              {section.paragraphs?.map((p, i) => (
                <p key={i}>{formatText(p)}</p>
              ))}
              {section.list && (
                <ul>
                  {section.list.map((item, i) => (
                    <li key={i}>{formatText(item)}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
