import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/', requireAuth, (req, res) => {
  const { to_user_id } = req.body;
  const fromUserId = req.user.id;
  if (!to_user_id || to_user_id === fromUserId) {
    return res.status(400).json({ error: 'Invalid to_user_id' });
  }
  try {
    db.prepare('INSERT INTO likes (from_user_id, to_user_id) VALUES (?, ?)').run(fromUserId, to_user_id);
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      return res.status(200).json({ liked: true, already: true });
    }
    throw e;
  }

  const mutual = db.prepare('SELECT 1 FROM likes WHERE from_user_id = ? AND to_user_id = ?').get(to_user_id, fromUserId);
  if (mutual) {
    const [u1, u2] = [Number(fromUserId), Number(to_user_id)].sort((a, b) => a - b);
    try {
      db.prepare('INSERT INTO matches (user1_id, user2_id) VALUES (?, ?)').run(u1, u2);
      db.prepare('INSERT INTO activity (user_id, type, actor_id) VALUES (?, ?, ?)').run(fromUserId, 'match', to_user_id);
      db.prepare('INSERT INTO activity (user_id, type, actor_id) VALUES (?, ?, ?)').run(to_user_id, 'match', fromUserId);
    } catch (e) {
      if (e.code !== 'SQLITE_CONSTRAINT_UNIQUE') throw e;
    }
  } else {
    db.prepare('INSERT INTO activity (user_id, type, actor_id) VALUES (?, ?, ?)').run(to_user_id, 'like', fromUserId);
  }

  res.status(201).json({ liked: true, matched: !!mutual });
});

router.delete('/:to_user_id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM likes WHERE from_user_id = ? AND to_user_id = ?').run(req.user.id, req.params.to_user_id);
  res.status(204).send();
});

export default router;
