'use strict';

const crypto = require('node:crypto');

const ADMIN_COOKIE = 'remot1va_adm_sid';
const SUB_COOKIE = 'remot1va_sub_sid';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  header.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i === -1) return;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  });
  return out;
}

function buildCookie(name, token, clear = false, isSecure = false) {
  const sec = isSecure ? '; Secure' : '';
  if (clear) return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${sec}`;
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${name}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${sec}`;
}

function createAdminSession(db, adminId) {
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(Date.now());
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO admin_sessions (token, admin_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    adminId,
    Date.now() + SESSION_TTL_MS
  );
  return token;
}

function deleteAdminSession(db, token) {
  if (token) db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
}

function getAdminSession(db, req) {
  const token = parseCookies(req.headers.cookie || '')[ADMIN_COOKIE];
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT a.id, s.expires_at
       FROM admin_sessions s
       JOIN admins a ON a.id = s.admin_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    deleteAdminSession(db, token);
    return null;
  }
  return { id: row.id, token };
}

function createSubscriberSession(db, subscriberId) {
  db.prepare('DELETE FROM subscriber_sessions WHERE expires_at < ?').run(Date.now());
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO subscriber_sessions (token, subscriber_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    subscriberId,
    Date.now() + SESSION_TTL_MS
  );
  return token;
}

function deleteSubscriberSession(db, token) {
  if (token) db.prepare('DELETE FROM subscriber_sessions WHERE token = ?').run(token);
}

function getSubscriberSession(db, req) {
  const token = parseCookies(req.headers.cookie || '')[SUB_COOKIE];
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.status, u.plan, u.renews_at, u.provider, s.expires_at
       FROM subscriber_sessions s
       JOIN subscribers u ON u.id = s.subscriber_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    deleteSubscriberSession(db, token);
    return null;
  }
  return {
    id: row.id,
    email: row.email,
    status: row.status,
    plan: row.plan,
    renewsAt: row.renews_at || '',
    provider: row.provider || '',
    token
  };
}

module.exports = {
  ADMIN_COOKIE,
  SUB_COOKIE,
  hashPassword,
  verifyPassword,
  buildCookie,
  createAdminSession,
  deleteAdminSession,
  getAdminSession,
  createSubscriberSession,
  deleteSubscriberSession,
  getSubscriberSession
};
