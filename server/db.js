'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');
const SEED_JOBS = require('./seed-jobs.json');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'remot1va.db');

const DEFAULT_ADMIN_SCRYPT =
  'c26f945daad9ad1ceb6a4d2c06fda953:e63ffbf68c33a651218483b8c44a7ceb9b053a06603aef227be6eac264ccd7e8807b1192de30eef25cd214beae1724cd5e51a876a1d2a1829ced8c622b9d3a3d';

function initDatabase(customDbPath) {
  const targetPath = customDbPath || DB_PATH;
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      schedule TEXT NOT NULL,
      pay TEXT NOT NULL,
      experience TEXT NOT NULL DEFAULT 'No experience',
      posted_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      summary TEXT NOT NULL,
      responsibilities_json TEXT NOT NULL DEFAULT '[]',
      requirements_json TEXT NOT NULL DEFAULT '[]',
      perks_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'inactive',
      plan TEXT NOT NULL DEFAULT 'Monthly Pass ($9/mo)',
      provider TEXT DEFAULT '',
      provider_customer_id TEXT DEFAULT '',
      provider_subscription_id TEXT DEFAULT '',
      renews_at TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscriber_sessions (
      token TEXT PRIMARY KEY,
      subscriber_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (subscriber_id) REFERENCES subscribers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      job_title TEXT NOT NULL,
      company TEXT NOT NULL,
      subscriber_email TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      contact TEXT NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  seed(db);
  return db;
}

function seed(db) {
  const now = new Date().toISOString();
  const adminCount = db.prepare('SELECT COUNT(*) AS cnt FROM admins').get().cnt;
  if (adminCount === 0) {
    const hash = process.env.ADMIN_PASSWORD
      ? hashPassword(process.env.ADMIN_PASSWORD)
      : DEFAULT_ADMIN_SCRYPT;
    db.prepare('INSERT INTO admins (password_hash, created_at) VALUES (?, ?)').run(hash, now);
  } else if (process.env.ADMIN_PASSWORD) {
    db.prepare('UPDATE admins SET password_hash = ? WHERE id = 1').run(
      hashPassword(process.env.ADMIN_PASSWORD)
    );
  }

  const jobCount = db.prepare('SELECT COUNT(*) AS cnt FROM jobs').get().cnt;
  if (jobCount === 0) {
    const stmt = db.prepare(
      `INSERT INTO jobs (id, title, company, category, location, schedule, pay, experience, posted_at, status, summary, responsibilities_json, requirements_json, perks_json, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    SEED_JOBS.forEach((job, idx) => {
      stmt.run(
        job.id,
        job.title,
        job.company,
        job.category,
        job.location,
        job.schedule,
        job.pay,
        job.experience,
        job.postedAt,
        job.status,
        job.summary,
        JSON.stringify(job.responsibilities),
        JSON.stringify(job.requirements),
        JSON.stringify(job.perks),
        idx + 1
      );
    });
  }
}

function mapJobRow(row) {
  if (!row) return null;
  const safeParse = (s) => {
    try {
      const v = JSON.parse(s || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    category: row.category,
    location: row.location,
    schedule: row.schedule,
    pay: row.pay,
    experience: row.experience,
    postedAt: row.posted_at,
    status: row.status,
    summary: row.summary,
    responsibilities: safeParse(row.responsibilities_json),
    requirements: safeParse(row.requirements_json),
    perks: safeParse(row.perks_json)
  };
}

module.exports = {
  initDatabase,
  mapJobRow,
  SEED_JOBS
};
