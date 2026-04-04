import { db, initDb } from '../db/index.js';

initDb();

const BOT_LOOP_MS = parseInt(process.env.BOT_LOOP_MS || '2500', 10);
const BOT_MESSAGE_COOLDOWN_MS = parseInt(process.env.BOT_MESSAGE_COOLDOWN_MS || String(60 * 1000), 10);
const BOT_MAIN_EMAIL = (process.env.BOT_MAIN_EMAIL || 'mike@example.com').toLowerCase();
const SEND_PROBABILITY = parseFloat(process.env.BOT_SEND_PROBABILITY || '0.8');
const BOT_REPLY_WINDOW_MS = parseInt(process.env.BOT_REPLY_WINDOW_MS || String(20 * 60 * 1000), 10);
const BOT_REPLY_PROBABILITY = parseFloat(process.env.BOT_REPLY_PROBABILITY || '0.95');

const MAIN_USER = db.prepare('SELECT id FROM users WHERE email = ?').get(BOT_MAIN_EMAIL);
if (!MAIN_USER) {
  console.error('bots-sim: main user not found for email:', BOT_MAIN_EMAIL);
  process.exit(1);
}
const mainId = Number(MAIN_USER.id);

const messageBodies = [
  'Hey! Still down to play this week?',
  'I can do Saturday morning. What about you?',
  'Let\'s make it official — pick a time and I\'ll confirm.',
  'Quick question: singles or doubles?',
  'Coffee after the courts? I\'m in.',
  'You seem like my kind of player. Let\'s hit!',
  'What court/park are you closest to?',
  'I\'ll bring extra balls. See you soon!',
];

function randomBody() {
  return messageBodies[Math.floor(Math.random() * messageBodies.length)];
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function tick() {
  // All matches involving the main user
  const matches = db.prepare('SELECT user1_id, user2_id FROM matches WHERE user1_id = ? OR user2_id = ?').all(mainId, mainId);
  if (!matches || !matches.length) return;

  for (const m of matches) {
    const otherId = Number(m.user1_id) === mainId ? Number(m.user2_id) : Number(m.user1_id);
    if (!otherId || otherId === mainId) continue;

    // Throttle: do not spam if there was a recent message from this other user
    const last = db.prepare(`
      SELECT sender_id, receiver_id, created_at
      FROM messages
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
      ORDER BY created_at DESC
      LIMIT 1
    `).get(otherId, mainId, mainId, otherId);

    const lastAt = last ? new Date(last.created_at) : null;
    const ageMs = lastAt ? (Date.now() - lastAt.getTime()) : Number.POSITIVE_INFINITY;
    const isRecentMainMessage = !!(last && Number(last.sender_id) === mainId && !Number.isNaN(ageMs) && ageMs <= BOT_REPLY_WINDOW_MS);

    // Avoid rapid bot spam if last message was from bot recently.
    if (last && Number(last.sender_id) === otherId && !Number.isNaN(ageMs) && ageMs < BOT_MESSAGE_COOLDOWN_MS) {
      continue;
    }

    // If user wrote recently, bot should usually reply; otherwise random background chatter.
    const chance = isRecentMainMessage ? BOT_REPLY_PROBABILITY : SEND_PROBABILITY;
    if (Math.random() > chance) continue;

    const body = randomBody();
    const insertMsg = db.prepare('INSERT INTO messages (sender_id, receiver_id, body) VALUES (?, ?, ?)');
    const result = insertMsg.run(otherId, mainId, body);

    db.prepare('INSERT INTO activity (user_id, type, actor_id) VALUES (?, ?, ?)').run(mainId, 'message', otherId);
  }
}

async function run() {
  console.log('bots-sim started');
  console.log('mainId:', mainId);
  console.log('loop ms:', BOT_LOOP_MS, 'cooldown ms:', BOT_MESSAGE_COOLDOWN_MS, 'send prob:', SEND_PROBABILITY);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await tick();
    } catch (e) {
      console.error('bots-sim tick error:', e);
    }
    await sleep(BOT_LOOP_MS);
  }
}

run();

