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
const adminPasswordHash = bcrypt.hashSync('Elpaz1k1', 10);

// Use realistic portrait photos (non-illustrated) for card images.
function makePhotoUrl(displayName, i = 0) {
  const id = (Math.abs(Number(i)) % 70) + 1;
  return `https://i.pravatar.cc/512?img=${id}`;
}

const users = [
  { email: 'kos.elpaz@gmail.com', name: 'Kos ELPAZ', password_hash: adminPasswordHash, is_admin: 1 },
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

const insertUser = db.prepare('INSERT INTO users (email, password_hash, name, email_verified, is_admin) VALUES (?, ?, ?, 1, ?)');
const insertProfile = db.prepare(`
  INSERT INTO profiles (user_id, display_name, age, gender, bio, usta_level, location, looking_for, tags, photo_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const profiles = [
  { display_name: 'Kos ELPAZ', age: 31, gender: 'Male', bio: 'Founder account. Testing and moderation.', usta_level: '4.0 USTA', location: 'Long Island', looking_for: 'both', tags: ['Tennis', 'Admin'] },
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

const states = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia',
  'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland',
  'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
];
const longIslandLocations = [
  'Long Island - Nassau County',
  'Long Island - Suffolk County',
  'Long Island - Hempstead',
  'Long Island - Huntington',
  'Long Island - Islip',
  'Long Island - Babylon',
  'Long Island - Brookhaven',
  'Long Island - Oyster Bay',
  'Long Island - Smithtown',
  'Long Island - North Hempstead',
];
const allBotLocations = states.concat(longIslandLocations);
const botFirstNames = [
  'Mason', 'Liam', 'Noah', 'Lucas', 'Ethan', 'Aiden', 'Jack', 'Leo', 'Owen', 'Ryan',
  'Olivia', 'Emma', 'Ava', 'Sophia', 'Mia', 'Amelia', 'Chloe', 'Nora', 'Lily', 'Grace',
];
const botTagsPool = [
  ['Tennis'],
  ['Tennis', 'Coffee'],
  ['Tennis', 'Running'],
  ['Tennis', 'Fitness'],
  ['Tennis', 'Travel'],
];
const botUstaLevels = ['3.0 USTA', '3.5 USTA', '4.0 USTA', '4.5 USTA', '4.0 USTA | Compete'];
const botBios = [
  'Play 2-3 times per week, mostly evenings and weekends.',
  'Looking for consistent hitting partners and fun matches.',
  'Competitive but easygoing. Always up for a long rally.',
  'Prefer singles, but doubles weekends are great too.',
  'Love tennis, coffee, and spontaneous court sessions.',
];

for (let i = 0; i < allBotLocations.length; i++) {
  const location = allBotLocations[i];
  const firstName = botFirstNames[i % botFirstNames.length];
  const num = i + 1;
  const displayName = `${firstName} ${num}`;
  const age = 22 + (i % 18); // 22..39
  const gender = i % 2 === 0 ? 'Male' : 'Female';
  const ustaLevel = botUstaLevels[i % botUstaLevels.length];
  const tags = botTagsPool[i % botTagsPool.length];
  const bio = botBios[i % botBios.length];

  users.push({
    email: `bot.${num}.${location.toLowerCase().replace(/[^a-z0-9]+/g, '-') }@example.com`,
    name: displayName,
    password_hash: passwordHash,
  });
  profiles.push({
    display_name: displayName,
    age,
    gender,
    bio,
    usta_level: ustaLevel,
    location,
    looking_for: 'both',
    tags,
    photo_url: makePhotoUrl(displayName, i + 100),
  });
}

const userIds = [];
for (let i = 0; i < users.length; i++) {
  const u = users[i];
  const r = insertUser.run(u.email, u.password_hash, u.name, Number(u.is_admin) === 1 ? 1 : 0);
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

// id1 = Mike (main test user). Create likes/matches so Mike has matches and discovery has real seeded users.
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

// Store catalog (merch + pre-loved) starts empty — add real products via Store UI or POST /api/store/merch.

console.log('Seed complete. Users added: ' + users.length + ' (password: password123).');
console.log('Bots generated: ' + allBotLocations.length + ' (all US states + Long Island locations).');
console.log('Log in as mike@example.com to see matches, messages, and discovery.');
process.exit(0);
