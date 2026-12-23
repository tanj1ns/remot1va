import {
  loadJobs as loadStaticJobs,
  saveJobs as saveStaticJobs,
  resetJobsToSeed,
  loadSubscription as loadStaticSub,
  activateSubscription as activateStaticSub,
  clearSubscription as clearStaticSub,
  loadApplications as loadStaticApps,
  submitApplication as submitStaticApp,
  isAdminAuthed as isStaticAdminAuthed,
  loginAdmin as loginStaticAdmin,
  logoutAdmin as logoutStaticAdmin
} from './store';

let staticMode =
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('github.io') || window.location.protocol === 'file:');

async function request(path, opts, staticFn) {
  if (staticMode) return staticFn();

  let res;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts?.headers || {}) },
      ...opts
    });
  } catch {
    staticMode = true;
    return staticFn();
  }

  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    staticMode = true;
    return staticFn();
  }

  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  isStaticMode: () => staticMode,

  async getJobs() {
    const res = await request('./api/jobs', { method: 'GET' }, async () => ({
      ok: true,
      jobs: loadStaticJobs()
    }));
    return res.jobs;
  },

  async getAccess() {
    return request('./api/access/me', { method: 'GET' }, async () => {
      const sub = loadStaticSub();
      return {
        ok: true,
        subscriber: sub,
        appliedIds: loadStaticApps().map((a) => a.jobId),
        config: {
          paymentProvider: 'demo',
          monthlyPrice: '$9/mo',
          supportEmail: 'support@remot1va.com'
        }
      };
    });
  },

  async authSubscriber({ email, password, mode }) {
    return request(
      './api/access/auth',
      { method: 'POST', body: JSON.stringify({ email, password, mode }) },
      async () => {
        const cleanEmail = String(email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) || String(password || '').length < 6) {
          throw new Error('Enter a valid email and password (at least 6 characters).');
        }
        const existing = loadStaticSub();
        if (mode === 'login') {
          if (!existing || existing.email !== cleanEmail) {
            throw new Error('No active demo pass found for this email. Use "Get Access" first.');
          }
          return { ok: true, subscriber: existing, appliedIds: loadStaticApps().map((a) => a.jobId) };
        }
        return {
          ok: true,
          subscriber: { email: cleanEmail, active: false, status: 'inactive' },
          appliedIds: loadStaticApps().map((a) => a.jobId)
        };
      }
    );
  },

  async startCheckout(emailForStatic) {
    return request('./api/access/checkout', { method: 'POST' }, async () => {
      const sub = activateStaticSub(emailForStatic);
      return { ok: true, mode: 'demo', checkoutUrl: null, subscriber: sub };
    });
  },

  async logoutSubscriber() {
    return request('./api/access/logout', { method: 'POST' }, async () => {
      clearStaticSub();
      return { ok: true };
    });
  },

  async submitApplication(payload) {
    return request(
      './api/applications',
      { method: 'POST', body: JSON.stringify(payload) },
      async () => {
        const entry = submitStaticApp(payload);
        return { ok: true, application: entry };
      }
    );
  },

  async adminMe() {
    const res = await request('./api/admin/me', { method: 'GET' }, async () => ({
      ok: true,
      authed: isStaticAdminAuthed()
    }));
    return Boolean(res.authed);
  },

  async adminLogin(password) {
    return request(
      './api/admin/login',
      { method: 'POST', body: JSON.stringify({ password }) },
      async () => {
        await loginStaticAdmin(password);
        return { ok: true, authed: true };
      }
    );
  },

  async adminLogout() {
    return request('./api/admin/logout', { method: 'POST' }, async () => {
      logoutStaticAdmin();
      return { ok: true };
    });
  },

  async adminCreateJob(job) {
    return request(
      './api/admin/jobs',
      { method: 'POST', body: JSON.stringify(job) },
      async () => {
        const created = {
          ...job,
          id: `job-${Date.now()}`,
          postedAt: new Date().toISOString().slice(0, 10)
        };
        const next = [created, ...loadStaticJobs()];
        saveStaticJobs(next);
        return { ok: true, job: created };
      }
    );
  },

  async adminUpdateJob(id, patch) {
    return request(
      `./api/admin/jobs/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      async () => {
        const next = loadStaticJobs().map((j) => (j.id === id ? { ...j, ...patch } : j));
        saveStaticJobs(next);
        return { ok: true, job: next.find((j) => j.id === id) };
      }
    );
  },

  async adminDeleteJob(id) {
    return request(
      `./api/admin/jobs/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      async () => {
        saveStaticJobs(loadStaticJobs().filter((j) => j.id !== id));
        return { ok: true };
      }
    );
  },

  async adminResetStaticJobs() {
    return resetJobsToSeed();
  },

  async adminGetApplications() {
    const res = await request('./api/admin/applications', { method: 'GET' }, async () => ({
      ok: true,
      applications: loadStaticApps()
    }));
    return res.applications;
  },

  async adminGetSubscribers() {
    const res = await request('./api/admin/subscribers', { method: 'GET' }, async () => {
      const sub = loadStaticSub();
      return {
        ok: true,
        subscribers: sub
          ? [
              {
                id: 1,
                email: sub.email,
                status: sub.active ? 'active' : 'inactive',
                plan: sub.plan,
                provider: 'demo',
                renewsAt: sub.renewsAt || '',
                createdAt: new Date().toISOString()
              }
            ]
          : []
      };
    });
    return res.subscribers;
  },

  async adminSetSubscriberStatus(id, status) {
    return request(
      `./api/admin/subscribers/${id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      async () => {
        if (status !== 'active') clearStaticSub();
        return { ok: true };
      }
    );
  }
};
