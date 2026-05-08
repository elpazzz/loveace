import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'tennismatch.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      email_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT,
      age INTEGER,
      gender TEXT,
      bio TEXT,
      usta_level TEXT,
      location TEXT,
      photo_url TEXT,
      looking_for TEXT DEFAULT 'both',
      tags TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS likes (
      from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (from_user_id, to_user_id),
      CHECK (from_user_id != to_user_id)
    );

    CREATE TABLE IF NOT EXISTS passes (
      from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (from_user_id, to_user_id),
      CHECK (from_user_id != to_user_id)
    );

    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user1_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user2_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE (user1_id, user2_id),
      CHECK (user1_id < user2_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      image_url TEXT,
      voice_url TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reset_tokens_expires ON password_reset_tokens(expires_at);

    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_expires ON email_verification_tokens(expires_at);

    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL,
      amount_cents INTEGER NOT NULL DEFAULT 0,
      stripe_session_id TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);

    CREATE TABLE IF NOT EXISTS merch_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      price_cents INTEGER NOT NULL,
      image_url TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS user_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      condition TEXT NOT NULL DEFAULT 'Used',
      price_cents INTEGER NOT NULL,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      buyer_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT DEFAULT (datetime('now')),
      sold_at TEXT,
      CHECK (status IN ('active', 'sold', 'removed')),
      CHECK (seller_user_id > 0),
      CHECK (price_cents >= 0)
    );

    CREATE INDEX IF NOT EXISTS idx_user_listings_seller ON user_listings(seller_user_id);
    CREATE INDEX IF NOT EXISTS idx_user_listings_status ON user_listings(status);

    CREATE TABLE IF NOT EXISTS store_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      total_cents INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_store_orders_buyer ON store_orders(buyer_user_id);

    CREATE TABLE IF NOT EXISTS store_checkout_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nonce TEXT UNIQUE NOT NULL,
      buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      payload_json TEXT NOT NULL,
      consumed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_store_checkout_nonce ON store_checkout_sessions(nonce);

    CREATE TABLE IF NOT EXISTS favorites (
      from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (from_user_id, to_user_id),
      CHECK (from_user_id != to_user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_likes_to ON likes(to_user_id);
    CREATE INDEX IF NOT EXISTS idx_favorites_from ON favorites(from_user_id);
    CREATE INDEX IF NOT EXISTS idx_passes_from ON passes(from_user_id);
    CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(sender_id, receiver_id);
    CREATE INDEX IF NOT EXISTS idx_activity_user ON activity(user_id);
  `);

  // Migration for existing DBs (add column if missing)
  const cols = db.prepare("PRAGMA table_info(users)").all();
  const hasEmailVerified = cols.some((c) => c.name === 'email_verified');
  if (!hasEmailVerified) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
  }
  const hasIsAdmin = cols.some((c) => c.name === 'is_admin');
  if (!hasIsAdmin) {
    db.exec("ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0");
  }

  const profileCols = db.prepare("PRAGMA table_info(profiles)").all();
  const hasBoostUntil = profileCols.some((c) => c.name === 'boost_until');
  if (!hasBoostUntil) {
    db.exec("ALTER TABLE profiles ADD COLUMN boost_until TEXT");
  }

  const messageCols = db.prepare("PRAGMA table_info(messages)").all();
  const hasImageUrl = messageCols.some((c) => c.name === 'image_url');
  if (!hasImageUrl) {
    db.exec("ALTER TABLE messages ADD COLUMN image_url TEXT");
  }
  const hasVoiceUrl = messageCols.some((c) => c.name === 'voice_url');
  if (!hasVoiceUrl) {
    db.exec("ALTER TABLE messages ADD COLUMN voice_url TEXT");
  }

  const subscriptionCols = db.prepare("PRAGMA table_info(subscriptions)").all();
  const hasStripeSessionId = subscriptionCols.some((c) => c.name === 'stripe_session_id');
  if (!hasStripeSessionId) {
    db.exec("ALTER TABLE subscriptions ADD COLUMN stripe_session_id TEXT");
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_stripe_session ON subscriptions(stripe_session_id)");
  }

  const merchCountRow = db.prepare('SELECT COUNT(*) AS c FROM merch_products').get();
  const merchCount = Number(merchCountRow && merchCountRow.c) || 0;
  if (merchCount === 0) {
    const insertMerch = db.prepare(
      `INSERT INTO merch_products (slug, title, description, price_cents, image_url, sort_order, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    );
    insertMerch.run(
      'loveace-performance-cap',
      'LoveAce Performance Cap',
      'Breathable match-day cap with moisture-wicking sweatband.',
      2900,
      '',
      1
    );
    insertMerch.run(
      'loveace-court-towel',
      'LoveAce Court Towel',
      'Soft microfiber court towel for training and match sessions.',
      1900,
      '',
      2
    );
    insertMerch.run(
      'loveace-hoodie',
      'LoveAce Club Hoodie',
      'Premium cotton-blend hoodie with minimalist LoveAce chest logo.',
      5400,
      '',
      3
    );
  }
}
