import bcrypt from 'bcryptjs';
import { db, initDb } from '../db/index.js';

initDb();

// Clear in dependency order so foreign keys are happy
db.prepare('DELETE FROM store_orders').run();
db.prepare('DELETE FROM store_checkout_sessions').run();
db.prepare('DELETE FROM user_listings').run();
db.prepare('DELETE FROM merch_products').run();
db.prepare('DELETE FROM activity').run();
db.prepare('DELETE FROM messages').run();
db.prepare('DELETE FROM subscriptions').run();
db.prepare('DELETE FROM favorites').run();
db.prepare('DELETE FROM passes').run();
db.prepare('DELETE FROM likes').run();
db.prepare('DELETE FROM matches').run();
db.prepare('DELETE FROM profiles').run();
db.prepare('DELETE FROM users').run();

const passwordHash = bcrypt.hashSync('password123', 10);

// Use stylized "real person" avatars to make profiles look authentic.
function makePhotoUrl(displayName, i = 0) {
  const seed = encodeURIComponent(String(displayName || 'Player') + '-' + i);
  const style = i % 2 === 0 ? 'adventurer' : 'adventurer-neutral';
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${seed}&backgroundType=gradientLinear`;
}

const users = [
  { email: 'mike@example.com', name: 'Mike', password_hash: passwordHash },
  { email: 'john@example.com', name: 'John', password_hash: passwordHash },
  { email: 'emily@example.com', name: 'Emily', password_hash: passwordHash },
  { email: 'melissa@example.com', name: 'Melissa', password_hash: passwordHash },
  { email: 'alice@example.com', name: 'Alice', password_hash: passwordHash },
  { email: 'alex@example.com', name: 'Alex', password_hash: passwordHash },
  { email: 'marcus@example.com', name: 'Marcus', password_hash: passwordHash },
  { email: 'anna@example.com', name: 'Anna', password_hash: passwordHash },
  { email: 'kevin@example.com', name: 'Kevin', password_hash: passwordHash },
  { email: 'sarah@example.com', name: 'Sarah', password_hash: passwordHash },
  { email: 'james@example.com', name: 'James', password_hash: passwordHash },
  { email: 'laura@example.com', name: 'Laura', password_hash: passwordHash },
  { email: 'dan@example.com', name: 'Dan', password_hash: passwordHash },
  { email: 'emma@example.com', name: 'Emma', password_hash: passwordHash },
  { email: 'olivia@example.com', name: 'Olivia', password_hash: passwordHash },
  { email: 'daniel@example.com', name: 'Daniel', password_hash: passwordHash },
  { email: 'isabella@example.com', name: 'Isabella', password_hash: passwordHash },
  { email: 'sophie@example.com', name: 'Sophie', password_hash: passwordHash },
  { email: 'david@example.com', name: 'David', password_hash: passwordHash },
  { email: 'jessica@example.com', name: 'Jessica', password_hash: passwordHash },
];

const insertUser = db.prepare('INSERT INTO users (email, password_hash, name, email_verified) VALUES (?, ?, ?, 1)');
const insertProfile = db.prepare(`
  INSERT INTO profiles (user_id, display_name, age, gender, bio, usta_level, location, looking_for, tags, photo_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const profiles = [
  { display_name: 'Mike', age: 25, gender: 'Male', bio: 'Looking for hitting partners and maybe something more. Play 3x/week.', usta_level: '4.0 USTA | Compete', location: 'Long Island', looking_for: 'both', tags: ['Tennis', 'Running', 'Beach'] },
  { display_name: 'John', age: 29, gender: 'Male', bio: 'NTRP 4.0, play 3–4x per week. Looking for hitting partners.', usta_level: '4.0 USTA | Compete', location: 'Brooklyn', looking_for: 'both', tags: ['Tennis', 'Competition'] },
  { display_name: 'Emily', age: 26, gender: 'Female', bio: 'Tennis & coffee dates. NTRP 4.0, love long rallies.', usta_level: '4.0 USTA | Compete', location: 'Manhattan', looking_for: 'both', tags: ['Tennis', 'Coffee'] },
  { display_name: 'Melissa', age: 27, gender: 'Female', bio: 'Long Island • Plays weekends • Coffee & courts', usta_level: '4.0 USTA TENNIS', location: 'Long Island', looking_for: 'both', tags: ['Tennis', 'Running', 'Beach'] },
  { display_name: 'Alice', age: 28, gender: 'Female', bio: 'Weekend warrior, 4.0 NTRP.', usta_level: '4.0 USTA', location: 'Brooklyn', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Alex', age: 30, gender: 'Male', bio: 'Serious about tennis and finding a partner who is too.', usta_level: '4.5 USTA', location: 'Manhattan', looking_for: 'both', tags: ['Tennis', 'Fitness'] },
  { display_name: 'Marcus', age: 28, gender: 'Male', bio: 'Hit me up for weekend matches!', usta_level: '4.0 USTA', location: 'Long Island', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Anna', age: 28, gender: 'Female', bio: '4.0 Player, NYC. Love singles and doubles!', usta_level: '4.0 Player | NYC', location: 'NYC', looking_for: 'both', tags: ['Tennis', 'Coffee'] },
  { display_name: 'Kevin', age: 32, gender: 'Male', bio: 'Casual games and serious matches. Upper East Side.', usta_level: '4.0 USTA', location: 'Upper East Side', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Sarah', age: 27, gender: 'Female', bio: 'Looking for a doubles partner and maybe more.', usta_level: '3.5 USTA', location: 'Williamsburg', looking_for: 'both', tags: ['Tennis', 'Running'] },
  { display_name: 'James', age: 29, gender: 'Male', bio: 'Tennis first thing in the morning. Brooklyn.', usta_level: '4.0 USTA', location: 'Brooklyn', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Laura', age: 26, gender: 'Female', bio: 'Want to hit some tennis balls this weekend?', usta_level: '3.5 USTA', location: 'Manhattan', looking_for: 'both', tags: ['Tennis', 'Coffee'] },
  { display_name: 'Dan', age: 31, gender: 'Male', bio: 'Doubles night regular. Queens.', usta_level: '4.0 USTA', location: 'Queens', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Emma', age: 24, gender: 'Female', bio: 'New to NYC, looking for hitting partners!', usta_level: '3.5 USTA', location: 'NYC', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Olivia', age: 24, gender: 'Female', bio: 'Upper East Side. Coffee & courts.', usta_level: '4.0 USTA', location: 'Upper East Side', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Daniel', age: 27, gender: 'Male', bio: 'Williamsburg. Play 2–3x a week.', usta_level: '4.0 USTA', location: 'Williamsburg', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Isabella', age: 22, gender: 'Female', bio: 'Brooklyn. Love long rallies.', usta_level: '3.5 USTA', location: 'Brooklyn', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Sophie', age: 29, gender: 'Female', bio: 'LoveAce works! Great matches.', usta_level: '4.0 USTA', location: 'Manhattan', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'David', age: 33, gender: 'Male', bio: 'Central Park courts. Singles or doubles.', usta_level: '4.5 USTA', location: 'Central Park', looking_for: 'both', tags: ['Tennis'] },
  { display_name: 'Jessica', age: 25, gender: 'Female', bio: 'Best tennis dating app in NYC!', usta_level: '4.0 USTA', location: 'NYC', looking_for: 'both', tags: ['Tennis'] },
];

// ----- Bots (extra users for discovery / matching tests) -----
const BASE_USER_COUNT = users.length;
const BOT_COUNT = parseInt(process.env.BOT_COUNT || '520', 10);
const botFirstNames = ['Ava', 'Mia', 'Noah', 'Ethan', 'Olivia', 'Zoe', 'Liam', 'Emma', 'Chloe', 'Jayden', 'Layla', 'Logan', 'Grace', 'Lucas', 'Hannah', 'Mateo', 'Ella', 'Henry', 'Nora', 'Aria'];
const botLocations = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California',
  'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia',
  'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
  'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland',
  'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri',
  'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont',
  'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
  'Long Island - Nassau County',
  'Long Island - Suffolk County',
  'Long Island - Hempstead',
  'Long Island - Huntington',
  'Long Island - Islip',
  'Long Island - Babylon',
  'Long Island - Brookhaven',
  'Long Island - Oyster Bay',
  'Long Island - Smithtown',
  'Long Island - North Hempstead'
];
const botAgeRanges = [
  [18, 22],
  [23, 27],
  [28, 32],
  [33, 37],
  [38, 42],
  [43, 49],
  [50, 64],
];
const botUstaLevels = ['3.5 USTA', '4.0 USTA', '4.5 USTA', '2.5 USTA', '3.0 USTA', '4.0 USTA | Compete'];
const botTagsPool = [
  ['Tennis'],
  ['Tennis', 'Coffee'],
  ['Tennis', 'Running'],
  ['Tennis', 'Fitness'],
  ['Tennis', 'Beach'],
];
const botBios = [
  'Want to hit this week? I bring extra balls and good energy.',
  'Meet for a quick rally, then maybe coffee after.',
  'Looking for a tennis partner with a fun vibe.',
  'NTRP 4.0 — doubles or singles, let me know what you prefer.',
  'Weekend matches and good conversation. Let\'s play!',
  'Early mornings are my thing. Who\'s in?',
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

for (let i = 0; i < BOT_COUNT; i++) {
  const displayName = botFirstNames[i % botFirstNames.length] + ' ' + (BASE_USER_COUNT + i);
  const gender = i % 2 === 0 ? 'Male' : 'Female';
  const [minAge, maxAge] = botAgeRanges[i % botAgeRanges.length];
  const age = randInt(minAge, maxAge);
  const usta_level = botUstaLevels[i % botUstaLevels.length];
  const location = botLocations[i % botLocations.length];
  const looking_for = 'both';
  const bio = botBios[i % botBios.length];
  const tags = botTagsPool[i % botTagsPool.length];

  users.push({ email: `bot${BASE_USER_COUNT + i}@example.com`, name: displayName, password_hash: passwordHash });
  profiles.push({ display_name: displayName, age, gender, bio, usta_level, location, looking_for, tags });
}

const userIds = [];
for (let i = 0; i < users.length; i++) {
  const u = users[i];
  const r = insertUser.run(u.email, u.password_hash, u.name);
  userIds.push(Number(r.lastInsertRowid));
  const p = profiles[i];
  const photoUrl = p.photo_url || makePhotoUrl(p.display_name || p.name || 'Player', i);
  insertProfile.run(
    r.lastInsertRowid,
    p.display_name,
    p.age,
    p.gender,
    p.bio,
    p.usta_level,
    p.location,
    p.looking_for,
    JSON.stringify(p.tags),
    photoUrl
  );
}

// id1 = Mike (main test user). Create likes/matches so Mike has matches and discovery has many bots.
const id1 = userIds[0];
const id2 = userIds[1];
const id3 = userIds[2];
const id4 = userIds[3];
const id5 = userIds[4];
const id6 = userIds[5];
const id7 = userIds[6];
const id8 = userIds[7];
const id9 = userIds[8];
const id10 = userIds[9];
const id11 = userIds[10];
const id12 = userIds[11];
const id13 = userIds[12];

// Mike (1) likes John, Emily, Melissa, Alice, Alex, Anna, Sarah, Laura -> mutual with John, Emily, Melissa, Alice
db.prepare('INSERT INTO likes (from_user_id, to_user_id) VALUES (?, ?), (?, ?), (?, ?), (?, ?), (?, ?), (?, ?), (?, ?), (?, ?)').run(id1, id2, id1, id3, id1, id4, id1, id5, id1, id6, id1, id8, id1, id10, id1, id12);
// John, Emily, Melissa, Alice like Mike back -> matches
db.prepare('INSERT INTO likes (from_user_id, to_user_id) VALUES (?, ?), (?, ?), (?, ?), (?, ?)').run(id2, id1, id3, id1, id4, id1, id5, id1);

// Matches: Mike with John, Emily, Melissa, Alice
const pairs = [[id1, id2], [id1, id3], [id1, id4], [id1, id5]].map(([a, b]) => [Math.min(a, b), Math.max(a, b)]);
const insertMatch = db.prepare('INSERT INTO matches (user1_id, user2_id) VALUES (?, ?)');
pairs.forEach(([u1, u2]) => insertMatch.run(u1, u2));

// Premium for Mike — can sell pre-loved items in Store
db.prepare('INSERT INTO subscriptions (user_id, plan, amount_cents, status) VALUES (?, ?, ?, ?)').run(
  id1,
  'premium_monthly',
  500,
  'completed'
);

// Activity for Mike
db.prepare('INSERT INTO activity (user_id, type, actor_id) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?), (?, ?, ?), (?, ?, ?), (?, ?, ?)').run(id1, 'match', id2, id1, 'match', id3, id1, 'match', id4, id1, 'match', id5, id1, 'like', id8, id1, 'like', id10);

// Messages: so Mike has conversations in the Messages tab
const insertMsg = db.prepare('INSERT INTO messages (sender_id, receiver_id, body) VALUES (?, ?, ?)');
insertMsg.run(id2, id1, 'Hey! Want to hit this weekend?');
insertMsg.run(id1, id2, 'Sure, Saturday morning?');
insertMsg.run(id3, id1, 'I\'ll book the court for 10 AM!');
insertMsg.run(id1, id3, 'Sounds great! See you there!');
insertMsg.run(id4, id1, 'Want to hit some tennis balls this weekend?');
insertMsg.run(id1, id4, 'Yes! Which court?');
insertMsg.run(id5, id1, 'Finally met my doubles partner and boyfriend material 😊');
insertMsg.run(id1, id5, 'Haha, let\'s play first!');

// Bots that already like Mike:
// - They will show up in discovery (Mike hasn't liked them yet)
// - When Mike likes them, matches will be created automatically
// - We also pre-seed messages so conversations appear immediately after match creation
const BOT_LIKE_COUNT = parseInt(process.env.BOT_LIKE_COUNT || '9999', 10);
const botsLikeMike = userIds.slice(BASE_USER_COUNT, Math.min(userIds.length, BASE_USER_COUNT + BOT_LIKE_COUNT));
const botIntroLines = [
  'Hey! I saw your profile — want to hit this weekend?',
  'Quick rally or a full match? I\'m down either way.',
  'Coffee after the courts? Let\'s do it.',
  'What day works best for you? I can do Saturday morning.',
  'I\'m around NYC this week. Wanna schedule?',
];
const insertLikeSafe = (fromId, toId) => {
  try {
    db.prepare('INSERT INTO likes (from_user_id, to_user_id) VALUES (?, ?)').run(fromId, toId);
  } catch (e) {
    // ignore duplicates / constraints
  }
};

botsLikeMike.forEach(function (botId, i) {
  insertLikeSafe(botId, id1);
  insertMsg.run(botId, id1, botIntroLines[i % botIntroLines.length]);
  insertMsg.run(id1, botId, 'Sounds good. What time should we meet?');
  db.prepare('INSERT INTO activity (user_id, type, actor_id) VALUES (?, ?, ?)').run(id1, 'like', botId);
});

const insertMerch = db.prepare(
  'INSERT INTO merch_products (slug, title, description, price_cents, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
);
[
  {
    slug: 'loveace-cap',
    title: 'LoveAce Court Cap',
    description: 'Structured cap with embroidered logo. UV-friendly for long sessions.',
    price_cents: 2799,
    image_url: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=600&q=80',
    sort_order: 1,
  },
  {
    slug: 'crew-tee',
    title: 'LoveAce Crew Tee',
    description: 'Soft cotton blend, athletic fit. Lime trim on collar.',
    price_cents: 3499,
    image_url: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&q=80',
    sort_order: 2,
  },
  {
    slug: 'towel-loveace',
    title: 'Tournament Towel',
    description: 'Microfiber court towel with LoveAce patch.',
    price_cents: 1899,
    image_url: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=600&q=80',
    sort_order: 3,
  },
  {
    slug: 'tote-tennis',
    title: 'Racquet Tote',
    description: 'Fits two racquets, shoes pocket, water bottle sleeve.',
    price_cents: 5900,
    image_url: 'https://images.unsplash.com/photo-1595433707802-6b2626ef1c91?w=600&q=80',
    sort_order: 4,
  },
  {
    slug: 'socks-3pack',
    title: 'Court Socks (3-pack)',
    description: 'Cushioned sole, breathable mesh. LoveAce stripe.',
    price_cents: 2199,
    image_url: 'https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?w=600&q=80',
    sort_order: 5,
  },
  {
    slug: 'sticker-pack',
    title: 'Sticker Pack',
    description: 'Vinyl stickers: balls, rackets, LoveAce wordmark.',
    price_cents: 899,
    image_url: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=600&q=80',
    sort_order: 6,
  },
].forEach(function (m) {
  insertMerch.run(m.slug, m.title, m.description, m.price_cents, m.image_url, m.sort_order);
});

// Sample pre-loved from Emily (id3) — requires listing insert after users; Emily has no premium, so skip OR use Mike (premium)
const insertListing = db.prepare(
  'INSERT INTO user_listings (seller_user_id, title, description, condition, price_cents, image_url, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
);
insertListing.run(
  id1,
  'Wilson Pro Staff 97 (grip 4 3/8)',
  'Two seasons of league play. Fresh strings (poly hybrid). Minor paint chips on bumper.',
  'Lightly used',
  16500,
  'https://images.unsplash.com/photo-1622279457426-15cda79c7170?w=600&q=80',
  'active'
);
insertListing.run(
  id1,
  'NikeCourt Zoom NXT — size 9.5',
  'Indoor/hard court. Worn ~12 sessions, plenty of tread.',
  'Good',
  8900,
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80',
  'active'
);

console.log('Seed complete. Bots added: ' + users.length + ' users (password: password123).');
console.log('Log in as mike@example.com to see matches, messages, and discovery with many profiles.');
process.exit(0);
