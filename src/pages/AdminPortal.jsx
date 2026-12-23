import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Pencil, Trash2, Eye, EyeOff, LogOut, RotateCcw, Lock } from 'lucide-react';
import { CATEGORIES } from '../data/jobs';
import { api } from '../utils/api';

const EMPTY_FORM = {
  id: '',
  title: '',
  company: '',
  category: 'Support',
  location: 'Worldwide · Remote',
  schedule: 'Full-time',
  pay: '$14–18/hr',
  experience: 'No experience',
  summary: '',
  responsibilitiesText: '',
  requirementsText: '',
  perksText: '',
  status: 'active'
};

export default function AdminPortal({ jobs, onRefreshJobs, onBackHome }) {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState('jobs');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [adminError, setAdminError] = useState('');
  const [saving, setSaving] = useState(false);

  const [applications, setApplications] = useState([]);
  const [subscribers, setSubscribers] = useState([]);

  useEffect(() => {
    let active = true;
    api
      .adminMe()
      .then((ok) => {
        if (!active) return;
        setAuthed(ok);
        if (ok) {
          onRefreshJobs();
          loadAdminLists();
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function loadAdminLists() {
    try {
      const [apps, subs] = await Promise.all([api.adminGetApplications(), api.adminGetSubscribers()]);
      setApplications(apps);
      setSubscribers(subs);
    } catch {}
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      await api.adminLogin(password);
      setAuthed(true);
      setPassword('');
      await Promise.all([onRefreshJobs(), loadAdminLists()]);
    } catch (err) {
      setAuthError(err.message || 'Sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await api.adminLogout();
    setAuthed(false);
  }

  function startNew() {
    setForm(EMPTY_FORM);
    setFormError('');
    setEditing('new');
  }

  function startEdit(job) {
    setForm({
      id: job.id,
      title: job.title,
      company: job.company,
      category: job.category,
      location: job.location,
      schedule: job.schedule,
      pay: job.pay,
      experience: job.experience || 'No experience',
      summary: job.summary || '',
      responsibilitiesText: (job.responsibilities || []).join('\n'),
      requirementsText: (job.requirements || []).join('\n'),
      perksText: (job.perks || []).join('\n'),
      status: job.status || 'active'
    });
    setFormError('');
    setEditing(job.id);
  }

  function parseLines(text) {
    return String(text || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 12);
  }

  async function handleSaveJob(e) {
    e.preventDefault();
    setFormError('');
    const title = form.title.trim();
    const company = form.company.trim();
    const pay = form.pay.trim();
    const summary = form.summary.trim();

    if (title.length < 3 || company.length < 2 || !pay || summary.length < 10) {
      setFormError('Fill in title, company, pay range, and a short summary (at least 10 characters).');
      return;
    }

    const payload = {
      title: title.slice(0, 100),
      company: company.slice(0, 80),
      category: form.category,
      location: form.location.trim().slice(0, 60) || 'Worldwide · Remote',
      schedule: form.schedule.trim().slice(0, 40) || 'Full-time',
      pay: pay.slice(0, 32),
      experience: form.experience.trim().slice(0, 32) || 'No experience',
      status: form.status,
      summary: summary.slice(0, 500),
      responsibilities: parseLines(form.responsibilitiesText),
      requirements: parseLines(form.requirementsText),
      perks: parseLines(form.perksText)
    };

    setSaving(true);
    try {
      if (editing === 'new') {
        await api.adminCreateJob(payload);
      } else {
        await api.adminUpdateJob(form.id, payload);
      }
      await onRefreshJobs();
      setEditing(null);
    } catch (err) {
      setFormError(err.message || 'Unable to save job.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(job) {
    setAdminError('');
    try {
      await api.adminUpdateJob(job.id, {
        status: job.status === 'hidden' ? 'active' : 'hidden'
      });
      await onRefreshJobs();
    } catch (err) {
      setAdminError(err.message || 'Unable to update job status.');
    }
  }

  async function deleteJob(id) {
    setAdminError('');
    try {
      await api.adminDeleteJob(id);
      await onRefreshJobs();
    } catch (err) {
      setAdminError(err.message || 'Unable to delete job.');
    }
  }

  async function toggleSubscriber(sub) {
    setAdminError('');
    try {
      const next = sub.status === 'active' ? 'inactive' : 'active';
      await api.adminSetSubscriberStatus(sub.id, next);
      await loadAdminLists();
    } catch (err) {
      setAdminError(err.message || 'Unable to update subscriber.');
    }
  }

  if (checking) {
    return (
      <main className="container admin-login-wrap">
        <p className="muted">Loading admin portal…</p>
      </main>
    );
  }

  if (!authed) {
    return (
      <main className="container admin-login-wrap">
        <div className="admin-login-card">
          <div className="admin-login-icon">
            <Lock size={22} />
          </div>
          <h1>Admin Portal</h1>
          <p className="muted">Enter your administrator password to manage Remot1va listings.</p>
          <form onSubmit={handleLogin} className="stack-form">
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoFocus
              />
            </label>
            {authError && <p className="form-error" role="alert">{authError}</p>}
            <button type="submit" className="btn btn-primary btn-full" disabled={authLoading}>
              {authLoading ? 'Checking…' : 'Sign in'}
            </button>
          </form>
          <button type="button" className="btn btn-ghost btn-full" onClick={onBackHome}>
            <ArrowLeft size={16} /> Back to job board
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="container admin-shell">
      <div className="admin-topbar">
        <div>
          <button type="button" className="back-link" onClick={onBackHome}>
            <ArrowLeft size={16} /> Back to Remot1va
          </button>
          <h1>Remot1va Admin</h1>
        </div>
        <div className="admin-topbar-actions">
          {api.isStaticMode() && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                await api.adminResetStaticJobs();
                await onRefreshJobs();
              }}
              title="Restore default listings"
            >
              <RotateCcw size={15} /> Reset demo data
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </div>

      <div className="admin-tabs">
        <button
          type="button"
          className={`pill ${tab === 'jobs' ? 'pill-active' : ''}`}
          onClick={() => setTab('jobs')}
        >
          Jobs ({jobs.length})
        </button>
        <button
          type="button"
          className={`pill ${tab === 'apps' ? 'pill-active' : ''}`}
          onClick={() => {
            loadAdminLists();
            setTab('apps');
          }}
        >
          Applications ({applications.length})
        </button>
        <button
          type="button"
          className={`pill ${tab === 'subs' ? 'pill-active' : ''}`}
          onClick={() => {
            loadAdminLists();
            setTab('subs');
          }}
        >
          Subscribers ({subscribers.length})
        </button>
      </div>

      {adminError && <p className="form-error" role="alert" style={{ marginBottom: 14 }}>{adminError}</p>}

      {tab === 'jobs' && (
        <>
          {editing ? (
            <form onSubmit={handleSaveJob} className="admin-editor">
              <div className="admin-editor-head">
                <h2>{editing === 'new' ? 'Add New Job' : 'Edit Job'}</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
                  Cancel
                </button>
              </div>

              <div className="admin-grid">
                <label className="field">
                  <span>Job title *</span>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Customer Support Agent"
                  />
                </label>

                <label className="field">
                  <span>Company *</span>
                  <input
                    type="text"
                    required
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    placeholder="Northbeam Help"
                  />
                </label>

                <label className="field">
                  <span>Category</span>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Pay range *</span>
                  <input
                    type="text"
                    required
                    value={form.pay}
                    onChange={(e) => setForm({ ...form, pay: e.target.value })}
                    placeholder="$14–18/hr"
                  />
                </label>

                <label className="field">
                  <span>Location / Timezone</span>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Worldwide · Remote"
                  />
                </label>

                <label className="field">
                  <span>Schedule</span>
                  <select value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value })}>
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Flexible">Flexible</option>
                  </select>
                </label>
              </div>

              <label className="field">
                <span>Short summary *</span>
                <textarea
                  rows={3}
                  required
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Describe the role in 1–2 plain sentences..."
                />
              </label>

              <div className="admin-grid">
                <label className="field">
                  <span>Responsibilities (one per line)</span>
                  <textarea
                    rows={4}
                    value={form.responsibilitiesText}
                    onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })}
                  />
                </label>

                <label className="field">
                  <span>Requirements (one per line)</span>
                  <textarea
                    rows={4}
                    value={form.requirementsText}
                    onChange={(e) => setForm({ ...form, requirementsText: e.target.value })}
                  />
                </label>
              </div>

              <label className="field">
                <span>Perks (one per line)</span>
                <textarea
                  rows={2}
                  value={form.perksText}
                  onChange={(e) => setForm({ ...form, perksText: e.target.value })}
                />
              </label>

              {formError && <p className="form-error" role="alert">{formError}</p>}

              <div className="admin-editor-foot">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save Listing'}
                </button>
              </div>
            </form>
          ) : (
            <div className="admin-list-wrap">
              <div className="admin-list-head">
                <p className="muted">Add, edit, hide, or remove jobs. Changes appear immediately on the public board.</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={startNew}>
                  <Plus size={16} /> Add job
                </button>
              </div>

              <div className="admin-table">
                {jobs.map((job) => (
                  <div key={job.id} className={`admin-row ${job.status === 'hidden' ? 'admin-row-hidden' : ''}`}>
                    <div className="admin-row-main">
                      <strong>{job.title}</strong>
                      <span className="muted">
                        {job.company} · {job.category} · <span className="mono">{job.pay}</span>
                        {job.status === 'hidden' ? ' · Hidden' : ''}
                      </span>
                    </div>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => toggleStatus(job)}
                        title={job.status === 'hidden' ? 'Show job' : 'Hide job'}
                        aria-label={job.status === 'hidden' ? 'Show job' : 'Hide job'}
                      >
                        {job.status === 'hidden' ? <Eye size={16} /> : <EyeOff size={16} />}
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => startEdit(job)}
                        title="Edit job"
                        aria-label="Edit job"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => deleteJob(job.id)}
                        title="Delete job"
                        aria-label="Delete job"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'apps' && (
        <div className="admin-list-wrap">
          {applications.length === 0 ? (
            <p className="empty-state">No applications submitted yet.</p>
          ) : (
            <div className="admin-table">
              {applications.map((app) => (
                <div key={app.id} className="admin-row">
                  <div className="admin-row-main">
                    <strong>{app.name} — {app.jobTitle}</strong>
                    <span className="muted">
                      {app.email} · {app.contact} · <span className="mono">{String(app.createdAt || '').slice(0, 10)}</span>
                    </span>
                    {app.note && <p className="app-note">{app.note}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'subs' && (
        <div className="admin-list-wrap">
          {subscribers.length === 0 ? (
            <p className="empty-state">No subscribers yet.</p>
          ) : (
            <div className="admin-table">
              {subscribers.map((sub) => (
                <div key={sub.id} className="admin-row">
                  <div className="admin-row-main">
                    <strong>{sub.email}</strong>
                    <span className="muted">
                      Status: <strong>{sub.status}</strong> · Provider: {sub.provider}
                      {sub.renewsAt ? ` · Renews ${sub.renewsAt}` : ''}
                    </span>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleSubscriber(sub)}
                    >
                      {sub.status === 'active' ? 'Revoke' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
