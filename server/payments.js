'use strict';

const crypto = require('node:crypto');

function getPaymentProvider() {
  const explicit = String(process.env.PAYMENT_PROVIDER || '').trim().toLowerCase();
  if (explicit === 'stripe' || explicit === 'custom' || explicit === 'demo') return explicit;
  if (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID) return 'stripe';
  if (process.env.PAYMENT_CHECKOUT_URL) return 'custom';
  return 'demo';
}

function getMonthlyPriceLabel() {
  return String(process.env.MONTHLY_PRICE_LABEL || '$9/mo').trim().slice(0, 24);
}

function getSupportEmail() {
  return String(process.env.SUPPORT_EMAIL || 'support@remot1va.com').trim().slice(0, 120);
}

async function createCheckoutSession({ email, subscriberId, baseUrl }) {
  const provider = getPaymentProvider();

  if (provider === 'stripe') {
    const secret = process.env.STRIPE_SECRET_KEY;
    const priceId = process.env.STRIPE_PRICE_ID;
    if (!secret || !priceId) {
      throw new Error('Stripe is not fully configured (missing STRIPE_SECRET_KEY or STRIPE_PRICE_ID).');
    }

    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('line_items[0][price]', priceId);
    params.set('line_items[0][quantity]', '1');
    params.set('customer_email', email);
    params.set('client_reference_id', String(subscriberId));
    params.set('success_url', `${baseUrl}/?checkout=success`);
    params.set('cancel_url', `${baseUrl}/?checkout=cancelled`);

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });
    const data = await res.json();
    if (!res.ok || !data?.url) {
      throw new Error(data?.error?.message || 'Unable to start Stripe checkout.');
    }
    return { mode: 'stripe', checkoutUrl: data.url };
  }

  if (provider === 'custom') {
    const rawUrl = String(process.env.PAYMENT_CHECKOUT_URL || '').trim();
    if (!rawUrl) {
      throw new Error('PAYMENT_CHECKOUT_URL is not configured.');
    }
    const url = new URL(rawUrl);
    if (!['https:', 'http:'].includes(url.protocol)) {
      throw new Error('Invalid PAYMENT_CHECKOUT_URL protocol.');
    }
    url.searchParams.set('email', email);
    return { mode: 'custom', checkoutUrl: url.toString() };
  }

  return { mode: 'demo', checkoutUrl: null };
}

function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const parts = {};
  sigHeader.split(',').forEach((kv) => {
    const [k, v] = kv.split('=');
    if (k && v) parts[k.trim()] = v.trim();
  });
  const ts = Number(parts.t);
  if (!ts || !parts.v1 || Math.abs(Date.now() / 1000 - ts) > 300) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`)
    .digest('hex');

  const a = Buffer.from(parts.v1, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function verifyCustomHmac(rawBody, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const cleanSig = sigHeader.replace(/^sha256=/i, '').trim();
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(cleanSig, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseWebhookEvent(rawBody, headers) {
  const provider = getPaymentProvider();
  const stripeSig = headers['stripe-signature'];
  const customSig = headers['x-signature'] || headers['x-webhook-signature'];

  if (stripeSig || provider === 'stripe') {
    const secret = process.env.STRIPE_WEBHOOK_SECRET || process.env.PAYMENT_WEBHOOK_SECRET || '';
    if (!verifyStripeSignature(rawBody, stripeSig, secret)) {
      return { verified: false, error: 'Invalid Stripe webhook signature.' };
    }
    const event = JSON.parse(rawBody);
    const obj = event?.data?.object || {};
    const email = String(obj.customer_email || obj.customer_details?.email || '').trim().toLowerCase();
    const customerId = String(obj.customer || '');
    const subId = String(obj.subscription || obj.id || '');

    if (event.type === 'checkout.session.completed' || event.type === 'invoice.paid') {
      return { verified: true, action: 'activate', email, customerId, subId, provider: 'stripe' };
    }
    if (event.type === 'customer.subscription.deleted') {
      return { verified: true, action: 'deactivate', email, customerId, subId, provider: 'stripe' };
    }
    if (event.type === 'customer.subscription.updated') {
      const active = ['active', 'trialing'].includes(obj.status);
      return {
        verified: true,
        action: active ? 'activate' : 'deactivate',
        email,
        customerId,
        subId,
        provider: 'stripe'
      };
    }
    return { verified: true, action: 'ignore', provider: 'stripe' };
  }

  const secret = process.env.PAYMENT_WEBHOOK_SECRET || '';
  if (!verifyCustomHmac(rawBody, customSig, secret)) {
    return { verified: false, error: 'Invalid webhook signature.' };
  }

  const payload = JSON.parse(rawBody);
  const type = String(payload.event || payload.type || payload.meta?.event_name || '').toLowerCase();
  const email = String(
    payload.email ||
      payload.data?.attributes?.user_email ||
      payload.customer?.email ||
      ''
  )
    .trim()
    .toLowerCase();
  const customerId = String(payload.customer_id || payload.data?.attributes?.customer_id || '');
  const subId = String(payload.subscription_id || payload.data?.id || '');

  if (
    ['subscription.active', 'subscription_created', 'subscription_updated', 'payment_succeeded', 'order_created'].includes(
      type
    )
  ) {
    return { verified: true, action: 'activate', email, customerId, subId, provider: 'custom' };
  }
  if (
    ['subscription.cancelled', 'subscription_cancelled', 'subscription_expired', 'subscription.revoked'].includes(type)
  ) {
    return { verified: true, action: 'deactivate', email, customerId, subId, provider: 'custom' };
  }

  return { verified: true, action: 'ignore', provider: 'custom' };
}

module.exports = {
  getPaymentProvider,
  getMonthlyPriceLabel,
  getSupportEmail,
  createCheckoutSession,
  parseWebhookEvent
};
