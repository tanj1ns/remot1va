'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'remot1va.db');

const DEFAULT_ADMIN_SCRYPT =
  'c26f945daad9ad1ceb6a4d2c06fda953:e63ffbf68c33a651218483b8c44a7ceb9b053a06603aef227be6eac264ccd7e8807b1192de30eef25cd214beae1724cd5e51a876a1d2a1829ced8c622b9d3a3d';

const SEED_JOBS = [
  {
    id: 'job-01',
    title: 'Customer Support Agent',
    company: 'Northbeam Help',
    category: 'Support',
    location: 'Worldwide · Remote',
    schedule: 'Full-time',
    pay: '$14–18/hr',
    experience: 'No experience',
    postedAt: '2026-12-19',
    status: 'active',
    summary: 'Answer friendly customer questions over live chat and email. Full paid onboarding and step-by-step reply guides are provided.',
    responsibilities: [
      'Respond to incoming live chat and email tickets within team response goals',
      'Track order updates, billing questions, and basic account resets',
      'Escalate technical bugs to senior specialists using a simple checklist',
      'Update quick-reply templates when customers ask repeat questions'
    ],
    requirements: [
      'Clear written English and a patient, helpful tone',
      'Reliable internet connection and a quiet workspace',
      'No prior customer support experience required — training included'
    ],
    perks: ['Paid 2-week training', 'Flexible morning or evening shifts', 'Home-office starter stipend']
  },
  {
    id: 'job-02',
    title: 'Data Entry Assistant',
    company: 'Brightleaf Data',
    category: 'Data entry',
    location: 'Worldwide · Remote',
    schedule: 'Part-time',
    pay: '$12–16/hr',
    experience: 'No experience',
    postedAt: '2026-12-18',
    status: 'active',
    summary: 'Organize product catalogs, invoice rows, and contact spreadsheets with flexible hours and clear daily batches.',
    responsibilities: [
      'Transfer supplier details from PDFs into clean Google Sheets templates',
      'Spot duplicate records, missing prices, and formatting typos',
      'Tag new items by category following our one-page naming guide'
    ],
    requirements: [
      'Comfortable using spreadsheets (Google Sheets or Excel basics)',
      'Strong attention to detail and steady typing accuracy',
      'Self-paced availability of at least 20 hours per week'
    ],
    perks: ['100% async — no daily video calls', 'Pick your own schedule', 'Weekly payouts']
  },
  {
    id: 'job-03',
    title: 'Social Media Assistant',
    company: 'CalmLoop Studio',
    category: 'Marketing',
    location: 'EU / US Timezones',
    schedule: 'Part-time',
    pay: '$15–20/hr',
    experience: 'No experience',
    postedAt: '2026-12-18',
    status: 'active',
    summary: 'Schedule approved posts, reply to comments, and collect simple weekly engagement notes for small wellness brands.',
    responsibilities: [
      'Schedule pre-written Instagram, LinkedIn, and X posts in Buffer',
      'Reply to everyday audience comments with approved brand tone',
      'Save trending post ideas and log weekly follower highlights'
    ],
    requirements: [
      'Familiarity with social platforms as an everyday user',
      'Good eye for clean captions and correct spelling',
      'Basic Canva knowledge is a plus, not required'
    ],
    perks: ['Creative mentor support', 'Flexible 15–25 hrs/week', 'Growth path to coordinator']
  },
  {
    id: 'job-04',
    title: 'Virtual Admin Assistant',
    company: 'HarborDesk Ops',
    category: 'Admin',
    location: 'Worldwide · Remote',
    schedule: 'Full-time',
    pay: '$13–17/hr',
    experience: 'No experience',
    postedAt: '2026-12-17',
    status: 'active',
    summary: 'Help busy founders stay organized by managing shared calendars, booking calls, and tidying up project checklists.',
    responsibilities: [
      'Coordinate meeting slots across time zones in Google Calendar',
      'Send friendly follow-up reminders before client calls',
      'Keep Notion folders and meeting notes clean and searchable'
    ],
    requirements: [
      'Reliable communication and punctual follow-through',
      'Comfort with Gmail, Google Calendar, and basic docs',
      'Training walkthroughs provided during week one'
    ],
    perks: ['Zero weekend work', 'Predictable weekday hours', 'Paid time off after 90 days']
  },
  {
    id: 'job-05',
    title: 'Junior Content Writer',
    company: 'ClearPath Guides',
    category: 'Writing',
    location: 'Worldwide · Remote',
    schedule: 'Flexible',
    pay: '$16–22/hr',
    experience: 'No experience',
    postedAt: '2026-12-16',
    status: 'active',
    summary: 'Write short, practical how-to articles and FAQ pages from ready-made outlines. Great first role for clear writers.',
    responsibilities: [
      'Draft 500–900 word beginner guides based on provided bullet outlines',
      'Check facts against official product documentation',
      'Apply quick editor notes to sharpen headings and clarity'
    ],
    requirements: [
      'Clear, natural English writing without fluff',
      'Ability to follow a structured outline and meet soft deadlines',
      'No published portfolio required — a short sample is fine'
    ],
    perks: ['Byline opportunities', 'Async feedback from editors', 'Set your own writing hours']
  },
  {
    id: 'job-06',
    title: 'Chat Moderation Specialist',
    company: 'PlayGrid Community',
    category: 'Support',
    location: 'Worldwide · Remote',
    schedule: 'Part-time',
    pay: '$13–16/hr',
    experience: 'No experience',
    postedAt: '2026-12-16',
    status: 'active',
    summary: 'Keep online community channels welcoming by answering new member questions and flagging spam messages.',
    responsibilities: [
      'Monitor Discord and forum channels during assigned blocks',
      'Welcome new members and point them to pinned guides',
      'Remove obvious spam links and log repeated rule breaks'
    ],
    requirements: [
      'Calm judgment and friendly written communication',
      'Familiarity with Discord or online communities',
      'No prior moderation job required'
    ],
    perks: ['Choose morning, day, or night blocks', 'Paid onboarding', 'Friendly remote team']
  },
  {
    id: 'job-07',
    title: 'E-commerce Listing Helper',
    company: 'MapleCart Goods',
    category: 'Data entry',
    location: 'Worldwide · Remote',
    schedule: 'Flexible',
    pay: '$12–15/hr',
    experience: 'No experience',
    postedAt: '2026-12-15',
    status: 'active',
    summary: 'Upload new store items, resize clean product thumbnails, and double-check shipping weights before launch.',
    responsibilities: [
      'Add product titles, short bullet points, and SKU codes to Shopify',
      'Verify variant prices, colors, and stock counts',
      'Flag missing manufacturer photos to the catalog lead'
    ],
    requirements: [
      'Accurate attention to numbers and spellings',
      'Willingness to learn Shopify from short video guides',
      'Steady desktop or laptop internet access'
    ],
    perks: ['Async workflow', 'Paid training videos', 'Steady monthly hours']
  },
  {
    id: 'job-08',
    title: 'Email Newsletter Assistant',
    company: 'BriefMint Media',
    category: 'Marketing',
    location: 'Worldwide · Remote',
    schedule: 'Part-time',
    pay: '$14–19/hr',
    experience: 'No experience',
    postedAt: '2026-12-14',
    status: 'active',
    summary: 'Format weekly newsletters, test links on mobile and desktop, and organize reader survey feedback.',
    responsibilities: [
      'Paste approved newsletter copy into pre-built email templates',
      'Click-check every link, button, and image alt text before send',
      'Summarize top reader clicks in a quick Friday sheet'
    ],
    requirements: [
      'Careful eye for typos and broken links',
      'Comfortable learning simple drag-and-drop editors',
      'Available twice a week on Tuesday and Thursday mornings'
    ],
    perks: ['Light workload (10–15 hrs/week)', 'Consistent schedule', 'Direct founder mentorship']
  },
  {
    id: 'job-09',
    title: 'Inbox Triage Coordinator',
    company: 'Pinecone Clinics',
    category: 'Admin',
    location: 'Americas / EU',
    schedule: 'Full-time',
    pay: '$15–18/hr',
    experience: 'No experience',
    postedAt: '2026-12-14',
    status: 'active',
    summary: 'Sort shared company inboxes, label urgent requests, and draft polite scheduling confirmations from templates.',
    responsibilities: [
      'Label and route incoming emails to the right department folder',
      'Reply to routine appointment and hours inquiries',
      'Prepare a concise end-of-day handoff note for the ops manager'
    ],
    requirements: [
      'Discretion when handling everyday client contact info',
      'Clear, courteous written English',
      'No prior healthcare or ops background needed'
    ],
    perks: ['Full benefits after 60 days', 'No cold calling ever', 'Clear SOP playbook']
  },
  {
    id: 'job-10',
    title: 'Product Description Writer',
    company: 'Oakline Home',
    category: 'Writing',
    location: 'Worldwide · Remote',
    schedule: 'Flexible',
    pay: '$15–21/hr',
    experience: 'No experience',
    postedAt: '2026-12-13',
    status: 'active',
    summary: 'Turn supplier spec sheets into warm, easy-to-scan descriptions for everyday kitchen and home goods.',
    responsibilities: [
      'Write concise 80–120 word product blurbs and 4 feature bullets',
      'Keep tone consistent with our short voice guide',
      'Proofread existing store pages for outdated dimensions'
    ],
    requirements: [
      'Strong sense of plain, readable English',
      'Comfort turning dry specs into clear benefits',
      'Reliable delivery on weekly batch assignments'
    ],
    perks: ['Work from anywhere', 'No meetings required', 'Steady ongoing volume']
  },
  {
    id: 'job-11',
    title: 'Canva Template Assistant',
    company: 'BrightSlide Decks',
    category: 'Design',
    location: 'Worldwide · Remote',
    schedule: 'Part-time',
    pay: '$16–22/hr',
    experience: 'No experience',
    postedAt: '2026-12-12',
    status: 'active',
    summary: 'Swap text, colors, and clean stock icons inside ready-made Canva slide and social templates.',
    responsibilities: [
      'Adapt existing Canva layouts to match client brand colors',
      'Check spacing, contrast, and text alignment across slides',
      'Export finished packs in PNG and PDF formats'
    ],
    requirements: [
      'Basic familiarity with Canva or similar visual editors',
      'Good eye for neat alignment and readable fonts',
      'No design degree or agency background required'
    ],
    perks: ['Provided Canva Pro seat', 'Portfolio-friendly work', 'Flexible weekly deadlines']
  },
  {
    id: 'job-12',
    title: 'Billing Support Trainee',
    company: 'LoopPay Tools',
    category: 'Support',
    location: 'Worldwide · Remote',
    schedule: 'Full-time',
    pay: '$16–20/hr',
    experience: 'No experience',
    postedAt: '2026-12-11',
    status: 'active',
    summary: 'Guide customers through simple subscription upgrades, receipts, and cancellation requests via email.',
    responsibilities: [
      'Send PDF invoices and explain basic plan differences',
      'Process routine refund requests within written policy limits',
      'Document common billing questions for the help center'
    ],
    requirements: [
      'Patient, calm written communication',
      'Basic comfort reading invoice dates and totals',
      'Full training on our billing dashboard included'
    ],
    perks: ['Paid 3-week onboarding', 'Quiet email-only role', 'Annual pay reviews']
  },
  {
    id: 'job-13',
    title: 'Spreadsheet QA Checker',
    company: 'FieldMetric Research',
    category: 'Data entry',
    location: 'Worldwide · Remote',
    schedule: 'Part-time',
    pay: '$13–17/hr',
    experience: 'No experience',
    postedAt: '2026-12-10',
    status: 'active',
    summary: 'Review small public business directories for outdated websites, broken links, and changed opening hours.',
    responsibilities: [
      'Verify company URLs, public emails, and city labels',
      'Mark closed or duplicated listings in our review queue',
      'Add quick notes when a website has moved domains'
    ],
    requirements: [
      'Sharp attention to detail and patient web research habits',
      'Familiarity with browser tabs and Google Sheets',
      'No prior analyst experience necessary'
    ],
    perks: ['Fully async tasks', 'Transparent hourly pay', 'Bonus for high accuracy']
  },
  {
    id: 'job-14',
    title: 'Thumbnail & Resize Helper',
    company: 'ClipCraft Media',
    category: 'Design',
    location: 'Worldwide · Remote',
    schedule: 'Flexible',
    pay: '$14–18/hr',
    experience: 'No experience',
    postedAt: '2026-12-09',
    status: 'active',
    summary: 'Resize approved social graphics and YouTube thumbnails into square, vertical, and banner sizes.',
    responsibilities: [
      'Resize master templates for YouTube, Instagram, and LinkedIn',
      'Keep headlines crisp and readable on mobile previews',
      'Upload neatly named files into shared Google Drive folders'
    ],
    requirements: [
      'Basic experience with Canva or Photopea',
      'Good consistency with file naming and dimensions',
      'Reliable delivery within 24–48 hours of each batch'
    ],
    perks: ['Quick repetitive tasks', 'Friendly creative lead', 'Work any time of day']
  }
];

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
    // Sync env password on restart so host env var changes take effect immediately.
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
