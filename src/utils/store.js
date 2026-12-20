import { SEED_JOBS } from '../data/jobs';
import { sha256Hex } from './security';

const JOBS_KEY = 'remot1va_jobs_v1';
const APPS_KEY = 'remot1va_applications_v1';
const SUB_KEY = 'remot1va_access_v1';
const ADMIN_GUARD_KEY = 'remot1va_adm_guard_v1';
const ADMIN_SESSION_KEY = 'remot1va_adm_session_v1';

const ADMIN_SALT = 'remot1va-adm-v1:';
const ADMIN_HASH = '13ecef786c83a2f21b3d08b0381f3e49664766e75dc68f82f5279e22fef95849';

export function loadJobs() {
  try {
    const raw = JSON.parse(localStorage.getItem(JOBS_KEY) || 'null');
    if (Array.isArray(raw) && raw.length > 0) return raw;
  } catch {}
  localStorage.setItem(JOBS_KEY, JSON.stringify(SEED_JOBS));
  return SEED_JOBS;
}

export function saveJobs(jobs) {
  localStorage.setItem(JOBS_KEY, JSON.stringify(jobs));
  return jobs;
}

export function resetJobsToSeed() {
  localStorage.setItem(JOBS_KEY, JSON.stringify(SEED_JOBS));
  return SEED_JOBS;
}

export function loadApplications() {
  try {
    const raw = JSON.parse(localStorage.getItem(APPS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function submitApplication({ jobId, jobTitle, company, name, email, contact, note }) {
  const apps = loadApplications();
  const entry = {
    id: `app-${Date.now()}`,
    jobId,
    jobTitle,
    company,
    name: String(name || '').trim().slice(0, 100),
    email: String(email || '').trim().toLowerCase().slice(0, 120),
    contact: String(contact || '').trim().slice(0, 80),
    note: String(note || '').trim().slice(0, 400),
    createdAt: new Date().toISOString()
  };
  const next = [entry, ...apps].slice(0, 200);
  localStorage.setItem(APPS_KEY, JSON.stringify(next));
  return entry;
}

export function loadSubscription() {
  try {
    const raw = JSON.parse(localStorage.getItem(SUB_KEY) || 'null');
    if (raw && raw.active && raw.email) return raw;
  } catch {}
  return null;
}

export function activateSubscription(email) {
  const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
  const renewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const sub = {
    active: true,
    email: cleanEmail,
    plan: 'Monthly Access ($9/mo)',
    renewsAt,
    mode: 'demo'
  };
  localStorage.setItem(SUB_KEY, JSON.stringify(sub));
  return sub;
}

export function clearSubscription() {
  localStorage.removeItem(SUB_KEY);
}

export function isAdminAuthed() {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function logoutAdmin() {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {}
}

export async function loginAdmin(password) {
  const now = Date.now();
  let guard = { count: 0, firstAt: now, lockedUntil: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(ADMIN_GUARD_KEY) || 'null');
    if (raw && typeof raw === 'object') guard = raw;
  } catch {}

  await new Promise((r) => setTimeout(r, 420));

  if (guard.lockedUntil && guard.lockedUntil > Date.now()) {
    const sec = Math.ceil((guard.lockedUntil - Date.now()) / 1000);
    throw new Error(`Too many failed attempts. Try again in ${sec}s.`);
  }

  if (!guard.firstAt || Date.now() - guard.firstAt > 600_000) {
    guard = { count: 0, firstAt: Date.now(), lockedUntil: 0 };
  }

  const hash = await sha256Hex(ADMIN_SALT + String(password || ''));
  if (hash !== ADMIN_HASH) {
    const count = Number(guard.count || 0) + 1;
    const next =
      count >= 5
        ? { count: 0, firstAt: guard.firstAt, lockedUntil: Date.now() + 5 * 60_000 }
        : { count, firstAt: guard.firstAt, lockedUntil: 0 };
    localStorage.setItem(ADMIN_GUARD_KEY, JSON.stringify(next));
    throw new Error('Invalid password.');
  }

  localStorage.removeItem(ADMIN_GUARD_KEY);
  sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
  return true;
}
