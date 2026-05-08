import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateMessage } from '../middleware/validate.js';

const router = Router();

function areMatched(userId, otherId) {
  const [u1, u2] = [Number(userId), Number(otherId)].sort((a, b) => a - b);
  return db.prepare('SELECT 1 FROM matches WHERE user1_id = ? AND user2_id = ?').get(u1, u2);
}

router.get('/conversations', requireAuth, (req, res) => {
  const userId = req.user.id;
  const messages = db.prepare(`
    SELECT sender_id, receiver_id, body, image_url, voice_url, created_at
    FROM messages
    WHERE sender_id = ? OR receiver_id = ?
    ORDER BY created_at DESC
  `).all(userId, userId);

  const seen = new Set();
  const conversations = [];
  for (const m of messages) {
    const otherId = m.sender_id === userId ? m.receiver_id : m.sender_id;
    if (seen.has(otherId)) continue;
    if (!areMatched(userId, otherId)) continue;
    seen.add(otherId);
    const profile = db.prepare('SELECT user_id, display_name, age, photo_url FROM profiles WHERE user_id = ?').get(otherId);
    conversations.push({
      user_id: otherId,
      other_user_id: otherId,
      last_message: m.body || (m.image_url ? '[Photo]' : m.voice_url ? '[Voice]' : ''),
      last_at: m.created_at,
      ...profile,
    });
  }
  res.json(conversations);
});

router.get('/:other_user_id', requireAuth, (req, res) => {
  const userId = req.user.id;
  const otherId = req.params.other_user_id;
  if (!areMatched(userId, otherId)) {
    return res.status(403).json({ error: 'You can only message matches' });
  }
  const messages = db.prepare(`
    SELECT id, sender_id, receiver_id, body, image_url, voice_url, created_at
    FROM messages
    WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
    ORDER BY created_at ASC
  `).all(userId, otherId, otherId, userId);
  res.json(messages);
});

router.post('/', requireAuth, validateMessage, (req, res) => {
  const { receiver_id, body, image_url, voice_url } = req.body;
  const senderId = req.user.id;
  if (!receiver_id) {
    return res.status(400).json({ error: 'receiver_id required' });
  }
  if (!areMatched(senderId, receiver_id)) {
    return res.status(403).json({ error: 'You can only message matches' });
  }
  const result = db
    .prepare('INSERT INTO messages (sender_id, receiver_id, body, image_url, voice_url) VALUES (?, ?, ?, ?, ?)')
    .run(senderId, receiver_id, body || '', image_url || null, voice_url || null);
  const msg = db
    .prepare('SELECT id, sender_id, receiver_id, body, image_url, voice_url, created_at FROM messages WHERE id = ?')
    .get(result.lastInsertRowid);
  db.prepare('INSERT INTO activity (user_id, type, actor_id) VALUES (?, ?, ?)').run(receiver_id, 'message', senderId);
  res.status(201).json(msg);
});

export default router;
