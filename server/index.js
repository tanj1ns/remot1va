'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { URL } = require('node:url');
const { initDatabase, mapJobRow } = require('./db');
const {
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
} = require('./auth');
const {
  apiLimiter,
  loginLimiter,
  applyLimiter,
  checkoutLimiter,
  applySecurityHeaders,
  verifySameOrigin,
  isSecureRequest,
  hardenHttpServer
} = require('./security');
const {
  getPaymentProvider,
  getMonthlyPriceLabel,
  getSupportEmail,
  createCheckoutSession,
  parseWebhookEvent
} = require('./payments');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const MAX_JSON_BYTES = 32 * 1024;
const MAX_WEBHOOK_BYTES = 128 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readRawBody(req, limitBytes = MAX_JSON_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        req.destroy();
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const raw = await readRawBody(req, MAX_JSON_BYTES);
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  if (process.env.SITE_URL) return String(process.env.SITE_URL).replace(/\/+$/, '');
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || 'http';
  const host = req.headers.host || 'localhost:4003';
  return `${proto}://${host}`;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function sanitizeList(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => String(x || '').trim().slice(0, 220))
    .filter(Boolean)
    .slice(0, 12);
}

function createServer({ dbPath } = {}) {
  const db = initDatabase(dbPath);

  function getSubscriberAppliedIds(email) {
    if (!email) return [];
    const rows = db
      .prepare('SELECT DISTINCT job_id FROM applications WHERE subscriber_email = ?')
      .all(email);
    return rows.map((r) => r.job_id);
  }

  function serveStatic(req, res, pathname) {
    if (!fs.existsSync(DIST_DIR)) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Frontend build not found. Run npm run build.');
      return;
    }

    const decoded = decodeURIComponent(pathname);
    if (decoded.includes('\0') || decoded.includes('..')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return;
    }

    const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
    const candidate = path.resolve(DIST_DIR, rel);
    if (!candidate.startsWith(path.resolve(DIST_DIR))) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let filePath = candidate;
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      // Only SPA-fallback for clean routes without file extensions (e.g. /privacy-policy)
      if (path.extname(rel)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      filePath = path.join(DIST_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext];
    if (!mime) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const cache = ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable';
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': cache });
    fs.createReadStream(filePath).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    applySecurityHeaders(res);

    let urlObj;
    try {
      urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Malformed URL' });
    }

    const pathname = urlObj.pathname;
    const method = String(req.method || 'GET').toUpperCase();

    if (!pathname.startsWith('/api/')) {
      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Method Not Allowed');
      }
      // Redirect 2-segment direct job links to root hash route so relative ./ assets resolve cleanly
      const directJob = pathname.match(/^\/jobs\/([^/]+)\/?$/);
      if (directJob) {
        res.writeHead(302, { Location: `/#/jobs/${encodeURIComponent(decodeURIComponent(directJob[1]))}` });
        return res.end();
      }
      return serveStatic(req, res, pathname);
    }

    // Rate limit general API traffic
    const apiCheck = apiLimiter(req);
    if (!apiCheck.allowed) {
      return sendJson(
        res,
        429,
        { ok: false, error: 'Too many requests. Please slow down.' },
        { 'Retry-After': String(apiCheck.retryAfterSec) }
      );
    }

    // Webhook endpoint uses HMAC verification instead of browser Origin CSRF
    if (pathname === '/api/webhooks/payment' && method === 'POST') {
      try {
        const rawBody = await readRawBody(req, MAX_WEBHOOK_BYTES);
        const parsed = parseWebhookEvent(rawBody, req.headers);
        if (!parsed.verified) {
          return sendJson(res, 400, { ok: false, error: parsed.error || 'Signature mismatch' });
        }

        const now = new Date().toISOString();
        const renewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

        if (parsed.action === 'activate') {
          let row = parsed.email
            ? db.prepare('SELECT id FROM subscribers WHERE email = ?').get(parsed.email)
            : null;
          if (!row && parsed.customerId) {
            row = db
              .prepare('SELECT id FROM subscribers WHERE provider_customer_id = ?')
              .get(parsed.customerId);
          }
          if (row) {
            db.prepare(
              `UPDATE subscribers
               SET status = 'active', provider = ?, provider_customer_id = COALESCE(NULLIF(?, ''), provider_customer_id),
                   provider_subscription_id = COALESCE(NULLIF(?, ''), provider_subscription_id),
                   renews_at = ?, updated_at = ?
               WHERE id = ?`
            ).run(parsed.provider, parsed.customerId || '', parsed.subId || '', renewsAt, now, row.id);
          } else if (parsed.email) {
            // Subscriber paid via external link before creating an account; empty password_hash allows first-time claim
            db.prepare(
              `INSERT INTO subscribers (email, password_hash, status, plan, provider, provider_customer_id, provider_subscription_id, renews_at, created_at, updated_at)
               VALUES (?, '', 'active', ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              parsed.email,
              `Monthly Pass (${getMonthlyPriceLabel()})`,
              parsed.provider,
              parsed.customerId || '',
              parsed.subId || '',
              renewsAt,
              now,
              now
            );
          }
        } else if (parsed.action === 'deactivate') {
          if (parsed.subId) {
            db.prepare(
              `UPDATE subscribers SET status = 'cancelled', updated_at = ? WHERE provider_subscription_id = ?`
            ).run(now, parsed.subId);
          } else if (parsed.email) {
            db.prepare(`UPDATE subscribers SET status = 'cancelled', updated_at = ? WHERE email = ?`).run(
              now,
              parsed.email
            );
          }
        }

        return sendJson(res, 200, { ok: true, action: parsed.action });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message || 'Invalid webhook payload' });
      }
    }

    if (!verifySameOrigin(req)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden origin' });
    }

    const secureCookie = isSecureRequest(req);

    try {
      // Health check
      if (pathname === '/api/health' && method === 'GET') {
        const jobsCount = db.prepare("SELECT COUNT(*) AS cnt FROM jobs WHERE status != 'hidden'").get().cnt;
        return sendJson(res, 200, {
          ok: true,
          paymentProvider: getPaymentProvider(),
          jobsCount
        });
      }

      // Public / Admin jobs list
      if (pathname === '/api/jobs' && method === 'GET') {
        const admin = getAdminSession(db, req);
        const rows = admin
          ? db.prepare('SELECT * FROM jobs ORDER BY sort_order ASC, posted_at DESC').all()
          : db.prepare("SELECT * FROM jobs WHERE status != 'hidden' ORDER BY sort_order ASC, posted_at DESC").all();
        return sendJson(res, 200, { ok: true, jobs: rows.map(mapJobRow) });
      }

      // Subscriber access status + site public config
      if (pathname === '/api/access/me' && method === 'GET') {
        const sub = getSubscriberSession(db, req);
        return sendJson(res, 200, {
          ok: true,
          subscriber: sub
            ? {
                email: sub.email,
                active: sub.status === 'active',
                status: sub.status,
                plan: sub.plan,
                renewsAt: sub.renewsAt
              }
            : null,
          appliedIds: sub ? getSubscriberAppliedIds(sub.email) : [],
          config: {
            paymentProvider: getPaymentProvider(),
            monthlyPrice: getMonthlyPriceLabel(),
            supportEmail: getSupportEmail()
          }
        });
      }

      // Minimal subscriber sign-in or account creation (for buying / verifying subscription)
      if (pathname === '/api/access/auth' && method === 'POST') {
        const check = loginLimiter(req);
        if (!check.allowed) {
          return sendJson(res, 429, {
            ok: false,
            error: `Too many attempts. Try again in ${check.retryAfterSec}s.`
          });
        }
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
        const password = String(body.password || '');
        const mode = body.mode === 'login' ? 'login' : 'register';

        if (!isValidEmail(email) || password.length < 6 || password.length > 100) {
          return sendJson(res, 400, {
            ok: false,
            error: 'Enter a valid email and password (at least 6 characters).'
          });
        }

        const existing = db.prepare('SELECT * FROM subscribers WHERE email = ?').get(email);
        let subRow = existing;

        if (mode === 'login') {
          if (!existing) {
            return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' });
          }
          if (!existing.password_hash) {
            return sendJson(res, 409, {
              ok: false,
              error: 'Your pass is active! Click "Get access" with this email to set your password.'
            });
          }
          if (!verifyPassword(password, existing.password_hash)) {
            return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' });
          }
        } else if (existing) {
          if (!existing.password_hash) {
            // First-time password claim for an account pre-activated by payment webhook
            db.prepare('UPDATE subscribers SET password_hash = ?, updated_at = ? WHERE id = ?').run(
              hashPassword(password),
              new Date().toISOString(),
              existing.id
            );
            subRow = db.prepare('SELECT * FROM subscribers WHERE id = ?').get(existing.id);
          } else if (!verifyPassword(password, existing.password_hash)) {
            return sendJson(res, 409, {
              ok: false,
              error: 'An account with this email already exists. Use "Sign in" with your password.'
            });
          }
        } else {
          const now = new Date().toISOString();
          const info = db
            .prepare(
              `INSERT INTO subscribers (email, password_hash, status, plan, created_at, updated_at)
               VALUES (?, ?, 'inactive', ?, ?, ?)`
            )
            .run(email, hashPassword(password), `Monthly Pass (${getMonthlyPriceLabel()})`, now, now);
          subRow = db.prepare('SELECT * FROM subscribers WHERE id = ?').get(info.lastInsertRowid);
        }

        const token = createSubscriberSession(db, subRow.id);
        return sendJson(
          res,
          200,
          {
            ok: true,
            subscriber: {
              email: subRow.email,
              active: subRow.status === 'active',
              status: subRow.status,
              plan: subRow.plan,
              renewsAt: subRow.renews_at || ''
            },
            appliedIds: getSubscriberAppliedIds(subRow.email)
          },
          { 'Set-Cookie': buildCookie(SUB_COOKIE, token, false, secureCookie) }
        );
      }

      // Start subscription checkout (Stripe / custom checkout URL / demo instant activate)
      if (pathname === '/api/access/checkout' && method === 'POST') {
        const check = checkoutLimiter(req);
        if (!check.allowed) {
          return sendJson(res, 429, {
            ok: false,
            error: `Too many checkout attempts. Try again in ${check.retryAfterSec}s.`
          });
        }
        const sub = getSubscriberSession(db, req);
        if (!sub) {
          return sendJson(res, 401, { ok: false, error: 'Please sign in with your email first.' });
        }

        if (sub.status === 'active') {
          return sendJson(res, 200, {
            ok: true,
            mode: 'already_active',
            subscriber: {
              email: sub.email,
              active: true,
              status: 'active',
              plan: sub.plan,
              renewsAt: sub.renewsAt
            }
          });
        }

        const result = await createCheckoutSession({
          email: sub.email,
          subscriberId: sub.id,
          baseUrl: getBaseUrl(req)
        });

        if (result.mode === 'demo') {
          const now = new Date().toISOString();
          const renewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
          db.prepare(
            `UPDATE subscribers SET status = 'active', provider = 'demo', renews_at = ?, updated_at = ? WHERE id = ?`
          ).run(renewsAt, now, sub.id);

          return sendJson(res, 200, {
            ok: true,
            mode: 'demo',
            checkoutUrl: null,
            subscriber: {
              email: sub.email,
              active: true,
              status: 'active',
              plan: sub.plan,
              renewsAt
            }
          });
        }

        return sendJson(res, 200, {
          ok: true,
          mode: result.mode,
          checkoutUrl: result.checkoutUrl
        });
      }

      if (pathname === '/api/access/logout' && method === 'POST') {
        const sub = getSubscriberSession(db, req);
        if (sub) deleteSubscriberSession(db, sub.token);
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': buildCookie(SUB_COOKIE, '', true, secureCookie) }
        );
      }

      // Submit job application (requires active subscription)
      if (pathname === '/api/applications' && method === 'POST') {
        const check = applyLimiter(req);
        if (!check.allowed) {
          return sendJson(res, 429, {
            ok: false,
            error: `Too many applications. Try again in ${check.retryAfterSec}s.`
          });
        }

        const sub = getSubscriberSession(db, req);
        if (!sub || sub.status !== 'active') {
          return sendJson(res, 403, { ok: false, error: 'Active monthly pass required to apply.' });
        }

        const body = await readJsonBody(req);
        if (String(body.website || '').trim() !== '') {
          return sendJson(res, 200, { ok: true });
        }

        const jobId = String(body.jobId || '').trim().slice(0, 64);
        const name = String(body.name || '').trim().slice(0, 100);
        const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
        const contact = String(body.contact || '').trim().slice(0, 80);
        const note = String(body.note || '').trim().slice(0, 400);

        const job = db.prepare("SELECT id, title, company FROM jobs WHERE id = ? AND status != 'hidden'").get(jobId);
        if (!job) return sendJson(res, 404, { ok: false, error: 'Job listing not found.' });
        if (name.length < 2 || !isValidEmail(email) || contact.length < 3) {
          return sendJson(res, 400, { ok: false, error: 'Please fill in your name, valid email, and contact handle.' });
        }

        const id = `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const createdAt = new Date().toISOString();
        db.prepare(
          `INSERT INTO applications (id, job_id, job_title, company, subscriber_email, name, email, contact, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(id, job.id, job.title, job.company, sub.email, name, email, contact, note, createdAt);

        return sendJson(res, 201, {
          ok: true,
          application: { id, jobId: job.id, jobTitle: job.title, company: job.company, createdAt }
        });
      }

      // Admin Auth
      if (pathname === '/api/admin/me' && method === 'GET') {
        const admin = getAdminSession(db, req);
        return sendJson(res, 200, { ok: true, authed: Boolean(admin) });
      }

      if (pathname === '/api/admin/login' && method === 'POST') {
        const check = loginLimiter(req);
        if (!check.allowed) {
          return sendJson(res, 429, {
            ok: false,
            error: `Too many failed attempts. Try again in ${check.retryAfterSec}s.`
          });
        }
        const body = await readJsonBody(req);
        const password = String(body.password || '');
        const admin = db.prepare('SELECT id, password_hash FROM admins ORDER BY id ASC LIMIT 1').get();
        if (!admin || !verifyPassword(password, admin.password_hash)) {
          return sendJson(res, 401, { ok: false, error: 'Invalid password.' });
        }

        const token = createAdminSession(db, admin.id);
        return sendJson(
          res,
          200,
          { ok: true, authed: true },
          { 'Set-Cookie': buildCookie(ADMIN_COOKIE, token, false, secureCookie) }
        );
      }

      if (pathname === '/api/admin/logout' && method === 'POST') {
        const admin = getAdminSession(db, req);
        if (admin) deleteAdminSession(db, admin.token);
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': buildCookie(ADMIN_COOKIE, '', true, secureCookie) }
        );
      }

      // Admin-only routes
      if (pathname.startsWith('/api/admin/')) {
        const admin = getAdminSession(db, req);
        if (!admin) return sendJson(res, 401, { ok: false, error: 'Admin authentication required.' });

        if (pathname === '/api/admin/jobs' && method === 'POST') {
          const body = await readJsonBody(req);
          const title = String(body.title || '').trim().slice(0, 100);
          const company = String(body.company || '').trim().slice(0, 80);
          const pay = String(body.pay || '').trim().slice(0, 32);
          const summary = String(body.summary || '').trim().slice(0, 500);
          if (title.length < 3 || company.length < 2 || !pay || summary.length < 10) {
            return sendJson(res, 400, { ok: false, error: 'Fill in title, company, pay, and summary.' });
          }

          const id = `job-${Date.now()}`;
          const postedAt = new Date().toISOString().slice(0, 10);
          const minOrder = db.prepare('SELECT MIN(sort_order) AS m FROM jobs').get().m || 1;
          db.prepare(
            `INSERT INTO jobs (id, title, company, category, location, schedule, pay, experience, posted_at, status, summary, responsibilities_json, requirements_json, perks_json, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            id,
            title,
            company,
            String(body.category || 'Support').trim().slice(0, 40),
            String(body.location || 'Worldwide · Remote').trim().slice(0, 60),
            String(body.schedule || 'Full-time').trim().slice(0, 40),
            pay,
            String(body.experience || 'No experience').trim().slice(0, 32),
            postedAt,
            body.status === 'hidden' ? 'hidden' : 'active',
            summary,
            JSON.stringify(sanitizeList(body.responsibilities)),
            JSON.stringify(sanitizeList(body.requirements)),
            JSON.stringify(sanitizeList(body.perks)),
            minOrder - 1
          );

          const created = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(id));
          return sendJson(res, 201, { ok: true, job: created });
        }

        const jobMatch = pathname.match(/^\/api\/admin\/jobs\/([^/]+)$/);
        if (jobMatch && method === 'PUT') {
          const id = decodeURIComponent(jobMatch[1]);
          const existing = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
          if (!existing) return sendJson(res, 404, { ok: false, error: 'Job not found.' });

          const body = await readJsonBody(req);
          const title = String(body.title ?? existing.title).trim().slice(0, 100);
          const company = String(body.company ?? existing.company).trim().slice(0, 80);
          const pay = String(body.pay ?? existing.pay).trim().slice(0, 32);
          const summary = String(body.summary ?? existing.summary).trim().slice(0, 500);
          if (title.length < 3 || company.length < 2 || !pay || summary.length < 10) {
            return sendJson(res, 400, { ok: false, error: 'Fill in title, company, pay, and summary.' });
          }

          db.prepare(
            `UPDATE jobs
             SET title = ?, company = ?, category = ?, location = ?, schedule = ?, pay = ?,
                 experience = ?, status = ?, summary = ?, responsibilities_json = ?, requirements_json = ?, perks_json = ?
             WHERE id = ?`
          ).run(
            title,
            company,
            String(body.category ?? existing.category).trim().slice(0, 40),
            String(body.location ?? existing.location).trim().slice(0, 60),
            String(body.schedule ?? existing.schedule).trim().slice(0, 40),
            pay,
            String(body.experience ?? existing.experience).trim().slice(0, 32),
            body.status === 'hidden' ? 'hidden' : 'active',
            summary,
            body.responsibilities ? JSON.stringify(sanitizeList(body.responsibilities)) : existing.responsibilities_json,
            body.requirements ? JSON.stringify(sanitizeList(body.requirements)) : existing.requirements_json,
            body.perks ? JSON.stringify(sanitizeList(body.perks)) : existing.perks_json,
            id
          );

          return sendJson(res, 200, { ok: true, job: mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(id)) });
        }

        if (jobMatch && method === 'DELETE') {
          const id = decodeURIComponent(jobMatch[1]);
          db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
          return sendJson(res, 200, { ok: true });
        }

        if (pathname === '/api/admin/applications' && method === 'GET') {
          const rows = db.prepare('SELECT * FROM applications ORDER BY created_at DESC LIMIT 200').all();
          return sendJson(res, 200, {
            ok: true,
            applications: rows.map((r) => ({
              id: r.id,
              jobId: r.job_id,
              jobTitle: r.job_title,
              company: r.company,
              subscriberEmail: r.subscriber_email,
              name: r.name,
              email: r.email,
              contact: r.contact,
              note: r.note,
              createdAt: r.created_at
            }))
          });
        }

        if (pathname === '/api/admin/subscribers' && method === 'GET') {
          const rows = db
            .prepare(
              'SELECT id, email, status, plan, provider, renews_at, created_at FROM subscribers ORDER BY id DESC LIMIT 200'
            )
            .all();
          return sendJson(res, 200, {
            ok: true,
            subscribers: rows.map((r) => ({
              id: r.id,
              email: r.email,
              status: r.status,
              plan: r.plan,
              provider: r.provider || '—',
              renewsAt: r.renews_at || '',
              createdAt: r.created_at
            }))
          });
        }

        const subMatch = pathname.match(/^\/api\/admin\/subscribers\/(\d+)$/);
        if (subMatch && method === 'PATCH') {
          const id = Number(subMatch[1]);
          const body = await readJsonBody(req);
          const nextStatus = body.status === 'active' ? 'active' : 'inactive';
          const renewsAt =
            nextStatus === 'active'
              ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
              : '';
          db.prepare(
            `UPDATE subscribers SET status = ?, renews_at = ?, updated_at = ? WHERE id = ?`
          ).run(nextStatus, renewsAt, new Date().toISOString(), id);
          return sendJson(res, 200, { ok: true });
        }
      }

      return sendJson(res, 404, { ok: false, error: 'Endpoint not found' });
    } catch (err) {
      const status = err.message === 'Payload too large' ? 413 : 400;
      return sendJson(res, status, { ok: false, error: err.message || 'Server error' });
    }
  });

  hardenHttpServer(server);
  return { server, db };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 4003);
  const HOST = process.env.HOST || '0.0.0.0';
  const { server } = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Remot1va server listening on http://${HOST}:${PORT} (payment=${getPaymentProvider()})`);
  });
}

module.exports = { createServer };
