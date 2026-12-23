# Remot1va

Minimalist remote job board for beginners (no experience required), ready for production hosting and international payment integration.

- **Live Demo (GitHub Pages):** https://tanj1ns.github.io/remot1va/
- **Stack:** React 19 + Vite 6 + Node.js 22 (`node:http`, `node:sqlite`, `scrypt` sessions)

## Features
- Dark Navy & Light White/Green theme switcher
- Job listings with live search, category filters, and numbered pagination
- Dedicated job detail view (`#/jobs/<id>`) and 1-step contact application
- Minimal subscription access gate (email + password, no bloated dashboard)
- Payment-ready checkout & verified webhook endpoint (`POST /api/webhooks/payment`) supporting:
  - **Stripe Checkout** (`PAYMENT_PROVIDER=stripe`)
  - **Any hosted checkout provider** like Lemon Squeezy, Paddle, or Lava (`PAYMENT_PROVIDER=custom`)
  - **Demo / Test mode** (`PAYMENT_PROVIDER=demo`)
- Standalone legal pages for payment provider approval:
  - `/#/privacy-policy` (and `/privacy-policy` on Node server)
  - `/#/terms-and-conditions` (and `/terms-and-conditions`)
  - `/#/refund-policy` (and `/refund-policy`)
- Hidden Admin Portal (`#/portal-admin`) with Jobs CRUD, Applications inbox, and Subscribers management

## Quick Start (Local)
```bash
npm install
npm run build
npm start
```
Server starts on `http://0.0.0.0:4003` (SQLite database in `./data/remot1va.db`).

## Production Deployment (Railway / Render / Amvera / Docker VPS)
1. Copy `.env.example` variables into your hosting provider's Environment Variables.
2. Set a strong `ADMIN_PASSWORD`, `SITE_URL`, and `SUPPORT_EMAIL`.
3. Mount a persistent volume at `/data` (`DATA_DIR=/data`).
4. Once your payment provider approves the site, set:
   - For **Stripe**: `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`
   - For **other providers**: `PAYMENT_PROVIDER=custom`, `PAYMENT_CHECKOUT_URL`, `PAYMENT_WEBHOOK_SECRET`
   - Point your provider's webhook to `https://<your-domain>/api/webhooks/payment`.
