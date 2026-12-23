import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Sun,
  Moon,
  ArrowLeft,
  ArrowRight,
  MapPin,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  LogOut
} from 'lucide-react';
import { CATEGORIES } from './data/jobs';
import {
  loadJobs as loadStaticJobs
} from './utils/store';
import { api } from './utils/api';
import { clearCookie, getCookie, setCookie } from './utils/security';
import LegalModal from './components/LegalModal';
import CookieBanner from './components/CookieBanner';
import SubscribeModal from './components/SubscribeModal';
import ApplyModal from './components/ApplyModal';
import AdminPortal from './pages/AdminPortal';
import LegalPage from './pages/LegalPage';

const PAGE_SIZE = 6;

function parseRoute() {
  const hash = window.location.hash || '';
  if (hash) {
    if (hash === '#/portal-admin') return { page: 'admin' };
    if (hash === '#/privacy-policy') return { page: 'legal', doc: 'privacy' };
    if (hash === '#/terms-and-conditions') return { page: 'legal', doc: 'terms' };
    if (hash === '#/refund-policy') return { page: 'legal', doc: 'refund' };
    const hashJob = hash.match(/^#\/jobs\/([^/?#]+)$/);
    if (hashJob) return { page: 'job', id: decodeURIComponent(hashJob[1]) };
    return { page: 'home' };
  }
  const path = window.location.pathname || '/';
  if (path === '/portal-admin') return { page: 'admin' };
  if (path === '/privacy-policy') return { page: 'legal', doc: 'privacy' };
  if (path === '/terms-and-conditions') return { page: 'legal', doc: 'terms' };
  if (path === '/refund-policy') return { page: 'legal', doc: 'refund' };
  const pathJob = path.match(/^\/jobs\/([^/?#]+)$/);
  if (pathJob) return { page: 'job', id: decodeURIComponent(pathJob[1]) };
  return { page: 'home' };
}

export default function App() {
  const [route, setRoute] = useState(() => parseRoute());
  const [theme, setTheme] = useState(() => {
    const current = document.documentElement.getAttribute('data-theme');
    return current === 'light' ? 'light' : 'dark';
  });

  const [jobs, setJobs] = useState(() => loadStaticJobs());
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [page, setPage] = useState(1);

  const [subscription, setSubscription] = useState(null);
  const [appliedIds, setAppliedIds] = useState(() => new Set());
  const [siteConfig, setSiteConfig] = useState({
    paymentProvider: 'demo',
    monthlyPrice: '$9/mo',
    supportEmail: 'support@remot1va.com'
  });
  const [checkoutBanner, setCheckoutBanner] = useState(() => {
    const q = new URLSearchParams(window.location.search).get('checkout');
    return q === 'success' || q === 'cancelled' ? q : '';
  });

  const [legalDoc, setLegalDoc] = useState(null);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [pendingApplyJob, setPendingApplyJob] = useState(null);
  const [applyJob, setApplyJob] = useState(null);

  const [cookieVisible, setCookieVisible] = useState(() => !getCookie('remot1va_cookie_consent'));

  async function refreshJobs() {
    try {
      const list = await api.getJobs();
      setJobs(list);
    } catch {}
  }

  useEffect(() => {
    refreshJobs();
    api
      .getAccess()
      .then((res) => {
        if (res.subscriber?.active) setSubscription(res.subscriber);
        if (Array.isArray(res.appliedIds)) setAppliedIds(new Set(res.appliedIds));
        if (res.config) setSiteConfig(res.config);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (checkoutBanner !== 'success' || subscription?.active) return undefined;
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      try {
        const res = await api.getAccess();
        if (res.subscriber?.active) {
          setSubscription(res.subscriber);
          setCheckoutBanner('');
          window.history.replaceState(null, '', window.location.pathname + window.location.hash);
          clearInterval(timer);
          return;
        }
      } catch {}
      if (attempts >= 5) clearInterval(timer);
    }, 2000);
    return () => clearInterval(timer);
  }, [checkoutBanner, subscription]);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseRoute());
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('remot1va_theme', next);
    setCookie('remot1va_theme', next);
  }

  function handleCookieChoice(choice) {
    setCookie('remot1va_cookie_consent', choice);
    if (choice === 'essential') {
      clearCookie('remot1va_prefs');
    } else {
      setCookie('remot1va_prefs', '1');
    }
    setCookieVisible(false);
  }

  function navigate(hash) {
    if (window.location.pathname !== '/' && !window.location.hostname.endsWith('github.io')) {
      window.history.replaceState(null, '', '/' + hash);
      setRoute(parseRoute());
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    window.location.hash = hash;
  }

  function scrollToJobs() {
    if (route.page !== 'home') {
      navigate('#/');
      setTimeout(() => {
        document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' });
  }

  const activeJobs = useMemo(
    () => jobs.filter((job) => job.status !== 'hidden'),
    [jobs]
  );

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeJobs.filter((job) => {
      if (category !== 'All' && job.category !== category) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.category.toLowerCase().includes(q) ||
        (job.summary || '').toLowerCase().includes(q)
      );
    });
  }, [activeJobs, category, query]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageJobs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, safePage]);

  const selectedJob = useMemo(() => {
    if (route.page !== 'job') return null;
    return activeJobs.find((j) => j.id === route.id) || null;
  }, [route, activeJobs]);

  function handleApplyClick(job) {
    if (!subscription) {
      setPendingApplyJob(job);
      setSubModalOpen(true);
      return;
    }
    setApplyJob(job);
  }

  function handleSubscriptionActivated(sub, ids = []) {
    setSubscription(sub);
    if (ids.length) setAppliedIds(new Set(ids));
    setSubModalOpen(false);
    if (pendingApplyJob) {
      setApplyJob(pendingApplyJob);
      setPendingApplyJob(null);
    }
  }

  async function handleSignOutAccess() {
    await api.logoutSubscriber();
    setSubscription(null);
  }

  async function handleSubmitApplication(payload) {
    await api.submitApplication(payload);
    setAppliedIds((prev) => new Set([...prev, payload.jobId]));
  }

  return (
    <div className="page-root">
      <header className="site-header">
        <div className="container header-inner">
          <a
            href="#/"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              navigate('#/');
            }}
          >
            Remot<span>1</span>va
          </a>

          <nav className="header-nav" aria-label="Primary">
            <button type="button" className="nav-link" onClick={scrollToJobs}>
              Jobs
            </button>
            <button type="button" className="nav-link" onClick={() => setLegalDoc('pricing')}>
              Pricing
            </button>

            {subscription ? (
              <div className="access-pill" title={`Active pass: ${subscription.email}`}>
                <CheckCircle2 size={14} />
                <span>Access active</span>
                <button
                  type="button"
                  className="access-exit"
                  onClick={handleSignOutAccess}
                  aria-label="Sign out of access pass"
                  title="Sign out"
                >
                  <LogOut size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setPendingApplyJob(null);
                  setSubModalOpen(true);
                }}
              >
                Get Access
              </button>
            )}

            <button
              type="button"
              className="theme-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light white-and-green theme' : 'Switch to dark navy theme'}
              title={theme === 'dark' ? 'Switch to Light (White & Green)' : 'Switch to Dark (Navy)'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span className="theme-btn-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </nav>
        </div>
      </header>

      {checkoutBanner && (
        <div className="container">
          <div className={`status-banner ${checkoutBanner === 'success' ? 'status-banner-ok' : ''}`}>
            <span>
              {checkoutBanner === 'success'
                ? 'Payment received! Your monthly pass will activate automatically within a few seconds.'
                : 'Checkout was cancelled. You can unlock job applications anytime.'}
            </span>
            <button type="button" className="text-link" onClick={() => setCheckoutBanner('')}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      {route.page === 'admin' ? (
        <AdminPortal
          jobs={jobs}
          onRefreshJobs={refreshJobs}
          onBackHome={() => navigate('#/')}
        />
      ) : route.page === 'legal' ? (
        <LegalPage
          docKey={route.doc}
          supportEmail={siteConfig.supportEmail}
          monthlyPrice={siteConfig.monthlyPrice}
          onBackHome={() => navigate('#/')}
          onNavigate={navigate}
        />
      ) : route.page === 'job' ? (
        <main className="container job-detail-page">
          <button type="button" className="back-link" onClick={() => navigate('#/')}>
            <ArrowLeft size={16} /> All open jobs
          </button>

          {!selectedJob ? (
            <div className="empty-card">
              <h1>Job not found</h1>
              <p className="muted">This listing may have been removed or closed.</p>
              <button type="button" className="btn btn-primary" onClick={() => navigate('#/')}>
                Browse open jobs
              </button>
            </div>
          ) : (
            <article className="job-detail-card">
              <div className="job-detail-head">
                <div>
                  <div className="job-badges">
                    <span className="badge-exp">{selectedJob.experience}</span>
                    <span className="badge-cat">{selectedJob.category}</span>
                  </div>
                  <h1>{selectedJob.title}</h1>
                  <p className="job-detail-company">{selectedJob.company}</p>
                </div>
                <div className="job-detail-pay">
                  <strong className="mono">{selectedJob.pay}</strong>
                  <span>{selectedJob.schedule}</span>
                </div>
              </div>

              <div className="job-detail-meta">
                <span><MapPin size={15} /> {selectedJob.location}</span>
                <span><Clock size={15} /> Posted <span className="mono">{selectedJob.postedAt}</span></span>
              </div>

              <p className="job-detail-summary">{selectedJob.summary}</p>

              {selectedJob.responsibilities?.length > 0 && (
                <section className="detail-section">
                  <h2>What you will do</h2>
                  <ul>
                    {selectedJob.responsibilities.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </section>
              )}

              {selectedJob.requirements?.length > 0 && (
                <section className="detail-section">
                  <h2>What we look for</h2>
                  <ul>
                    {selectedJob.requirements.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </section>
              )}

              {selectedJob.perks?.length > 0 && (
                <section className="detail-section">
                  <h2>Perks & schedule</h2>
                  <div className="perk-chips">
                    {selectedJob.perks.map((perk, idx) => (
                      <span key={idx} className="perk-chip">{perk}</span>
                    ))}
                  </div>
                </section>
              )}

              <div className="job-detail-cta">
                <div>
                  <strong>Ready to apply?</strong>
                  <p className="muted">
                    {subscription
                      ? 'Submit your contact details in under a minute.'
                      : 'Monthly Pass ($9/mo) unlocks direct applications to all jobs.'}
                  </p>
                </div>
                {appliedIds.has(selectedJob.id) ? (
                  <button type="button" className="btn btn-applied" onClick={() => handleApplyClick(selectedJob)}>
                    <CheckCircle2 size={16} /> Applied — Send update
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => handleApplyClick(selectedJob)}>
                    Apply Now <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </article>
          )}
        </main>
      ) : (
        <main>
          <section className="hero">
            <div className="container hero-inner">
              <p className="hero-kicker">Your Remote Career Starts Here</p>
              <h1 className="hero-title">Remote Jobs. No Experience Required.</h1>
              <p className="hero-subtitle">
                Discover entry-level remote opportunities curated for beginners.
                Find your first online job in support, data entry, marketing, admin, or writing — without endless hoops.
              </p>
              <div className="hero-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={scrollToJobs}>
                  Browse open jobs
                </button>
              </div>
              <div className="hero-trust">
                <span><Sparkles size={15} /> Beginner-friendly roles</span>
                <span><ShieldCheck size={15} /> Simple 1-step apply</span>
              </div>
            </div>
          </section>

          <section id="jobs" className="container jobs-section">
            <div className="jobs-header">
              <div>
                <h2>Open jobs for beginners</h2>
                <p className="muted">
                  Showing <span className="mono">{filteredJobs.length}</span> entry-level remote roles
                </p>
              </div>

              <div className="search-box">
                <Search size={16} className="search-icon" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search title, company, skill…"
                  aria-label="Search remote jobs"
                />
              </div>
            </div>

            <div className="filter-pills" role="tablist" aria-label="Filter jobs by category">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={category === cat}
                  className={`pill ${category === cat ? 'pill-active' : ''}`}
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            {pageJobs.length === 0 ? (
              <div className="empty-card">
                <h3>No matching jobs</h3>
                <p className="muted">Try another keyword or switch back to all categories.</p>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setQuery('');
                    setCategory('All');
                    setPage(1);
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="jobs-list">
                {pageJobs.map((job) => {
                  const isApplied = appliedIds.has(job.id);
                  return (
                    <article
                      key={job.id}
                      className="job-card"
                      onClick={() => navigate(`#/jobs/${encodeURIComponent(job.id)}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`#/jobs/${encodeURIComponent(job.id)}`);
                        }
                      }}
                      tabIndex={0}
                      role="link"
                      aria-label={`${job.title} at ${job.company}, ${job.pay}`}
                    >
                      <div className="job-card-left">
                        <div className="job-card-title-row">
                          <h3>{job.title}</h3>
                          {isApplied && <span className="badge-applied">Applied</span>}
                        </div>
                        <p className="job-card-sub">
                          <span>{job.company}</span>
                          <span aria-hidden="true">·</span>
                          <span>{job.location}</span>
                          <span aria-hidden="true">·</span>
                          <span>{job.category}</span>
                        </p>
                      </div>

                      <div className="job-card-right">
                        <div className="job-card-pay-col">
                          <span className="job-pay mono">{job.pay}</span>
                          <span className="job-schedule">{job.schedule}</span>
                        </div>
                        <span className="badge-exp">{job.experience}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <nav className="pagination" aria-label="Job pages">
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage(safePage - 1);
                    document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Previous
                </button>

                <div className="page-numbers">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`page-num mono ${num === safePage ? 'page-num-active' : ''}`}
                      aria-current={num === safePage ? 'page' : undefined}
                      onClick={() => {
                        setPage(num);
                        document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                    >
                      {num}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage(safePage + 1);
                    document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Next
                </button>
              </nav>
            )}
          </section>
        </main>
      )}

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong className="footer-brand">Remot<span>1</span>va</strong>
            <p className="muted">Entry-level remote jobs without experience barriers.</p>
          </div>

          <div className="footer-links">
            <button type="button" className="footer-link" onClick={() => setLegalDoc('pricing')}>Pricing</button>
            <a
              href="#/privacy-policy"
              className="footer-link"
              onClick={(e) => {
                e.preventDefault();
                navigate('#/privacy-policy');
              }}
            >
              Privacy Policy
            </a>
            <a
              href="#/terms-and-conditions"
              className="footer-link"
              onClick={(e) => {
                e.preventDefault();
                navigate('#/terms-and-conditions');
              }}
            >
              Terms &amp; Conditions
            </a>
            <a
              href="#/refund-policy"
              className="footer-link"
              onClick={(e) => {
                e.preventDefault();
                navigate('#/refund-policy');
              }}
            >
              Refund Policy
            </a>
            <button type="button" className="footer-link" onClick={() => setCookieVisible(true)}>Cookie Settings</button>
          </div>
        </div>
      </footer>

      <LegalModal
        docKey={legalDoc}
        monthlyPrice={siteConfig.monthlyPrice}
        onClose={() => setLegalDoc(null)}
        onOpenSubscribe={() => {
          setPendingApplyJob(null);
          setSubModalOpen(true);
        }}
      />

      <SubscribeModal
        open={subModalOpen}
        paymentProvider={siteConfig.paymentProvider}
        monthlyPrice={siteConfig.monthlyPrice}
        onClose={() => {
          setSubModalOpen(false);
          setPendingApplyJob(null);
        }}
        onActivated={handleSubscriptionActivated}
      />

      <ApplyModal
        job={applyJob}
        subscriberEmail={subscription?.email}
        onClose={() => setApplyJob(null)}
        onSubmit={handleSubmitApplication}
      />

      <CookieBanner
        visible={cookieVisible}
        onChoose={handleCookieChoice}
        onOpenPrivacy={() => navigate('#/privacy-policy')}
      />
    </div>
  );
}
