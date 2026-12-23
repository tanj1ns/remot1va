'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.ADMIN_PASSWORD = 'TestAdmin#Password99';
process.env.PAYMENT_PROVIDER = 'custom';
process.env.PAYMENT_CHECKOUT_URL = 'https://checkout.example.com/remot1va';
process.env.PAYMENT_WEBHOOK_SECRET = 'whsec_test_secret_123';

const { createServer } = require('../server/index');

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remot1va-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const { server, db } = createServer({ dbPath });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Health & seeded jobs
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.paymentProvider, 'custom');
    assert.equal(health.jobsCount, 14);

    const jobsRes = await fetch(`${base}/api/jobs`).then((r) => r.json());
    assert.equal(jobsRes.jobs.length, 14);

    // 2. Subscriber auth & apply gate (blocked before payment)
    const authRes = await fetch(`${base}/api/access/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'password123', mode: 'register' })
    });
    const subCookie = authRes.headers.get('set-cookie').split(';')[0];
    const authBody = await authRes.json();
    assert.equal(authBody.ok, true);
    assert.equal(authBody.subscriber.active, false);

    const blockedApply = await fetch(`${base}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: subCookie },
      body: JSON.stringify({
        jobId: 'job-01',
        name: 'Alice',
        email: 'alice@example.com',
        contact: '@alice'
      })
    });
    assert.equal(blockedApply.status, 403);

    // 3. Checkout returns hosted checkout URL
    const checkoutRes = await fetch(`${base}/api/access/checkout`, {
      method: 'POST',
      headers: { Cookie: subCookie }
    }).then((r) => r.json());
    assert.equal(checkoutRes.ok, true);
    assert.match(checkoutRes.checkoutUrl, /^https:\/\/checkout\.example\.com\/remot1va\?email=alice/);

    // 4. Webhook rejects invalid signature & accepts valid HMAC signature
    const webhookPayload = JSON.stringify({ event: 'subscription_created', email: 'alice@example.com' });
    const badHook = await fetch(`${base}/api/webhooks/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Signature': 'deadbeef' },
      body: webhookPayload
    });
    assert.equal(badHook.status, 400);

    const validSig = crypto
      .createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET)
      .update(webhookPayload)
      .digest('hex');
    const okHook = await fetch(`${base}/api/webhooks/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Signature': validSig },
      body: webhookPayload
    });
    assert.equal(okHook.status, 200);

    // 5. Subscriber is now active and can apply
    const meRes = await fetch(`${base}/api/access/me`, { headers: { Cookie: subCookie } }).then((r) => r.json());
    assert.equal(meRes.subscriber.active, true);

    const applyRes = await fetch(`${base}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: subCookie },
      body: JSON.stringify({
        jobId: 'job-01',
        name: 'Alice Smith',
        email: 'alice@example.com',
        contact: '@alicesmith',
        note: 'Available UTC+1'
      })
    });
    assert.equal(applyRes.status, 201);

    // 6. Admin login, job CRUD, applications & subscribers view
    const badAdm = await fetch(`${base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' })
    });
    assert.equal(badAdm.status, 401);

    const admRes = await fetch(`${base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: process.env.ADMIN_PASSWORD })
    });
    assert.equal(admRes.status, 200);
    const admCookie = admRes.headers.get('set-cookie').split(';')[0];

    const created = await fetch(`${base}/api/admin/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({
        title: 'QA Test Specialist',
        company: 'Remot1va Labs',
        category: 'Support',
        pay: '$18/hr',
        summary: 'Verify remote job listings and help beginners get started.'
      })
    }).then((r) => r.json());
    assert.equal(created.ok, true);
    assert.ok(created.job.id);

    const appsRes = await fetch(`${base}/api/admin/applications`, { headers: { Cookie: admCookie } }).then((r) =>
      r.json()
    );
    assert.equal(appsRes.applications.length, 1);
    assert.equal(appsRes.applications[0].name, 'Alice Smith');

    const subsRes = await fetch(`${base}/api/admin/subscribers`, { headers: { Cookie: admCookie } }).then((r) =>
      r.json()
    );
    assert.equal(subsRes.subscribers.length, 1);
    assert.equal(subsRes.subscribers[0].status, 'active');

    // 7. Direct /jobs/:id redirects to hash route so relative ./ assets work
    const jobRedirect = await fetch(`${base}/jobs/job-01`, { redirect: 'manual' });
    assert.equal(jobRedirect.status, 302);
    assert.equal(jobRedirect.headers.get('location'), '/#/jobs/job-01');

    // 8. External webhook pre-activates an email before registration, and user claims password cleanly
    const prePayload = JSON.stringify({ event: 'subscription_created', email: 'external@example.com' });
    const preSig = crypto
      .createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET)
      .update(prePayload)
      .digest('hex');
    const preHook = await fetch(`${base}/api/webhooks/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Signature': preSig },
      body: prePayload
    });
    assert.equal(preHook.status, 200);

    const claimRes = await fetch(`${base}/api/access/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'external@example.com', password: 'newpassword123', mode: 'register' })
    }).then((r) => r.json());
    assert.equal(claimRes.ok, true);
    assert.equal(claimRes.subscriber.active, true);

    console.log('ALL SERVER INTEGRATION TESTS PASSED!');
  } finally {
    server.close();
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
