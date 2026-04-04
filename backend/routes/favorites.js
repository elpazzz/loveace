import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const userId = req.user.id;
  const rows = db
    .prepare(
      `
    SELECT
      f.to_user_id AS user_id,
      f.created_at,
      p.display_name,
      p.age,
      p.usta_level,
      p.location,
      p.photo_url
    FROM favorites f
    JOIN users u ON u.id = f.to_user_id
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE f.from_user_id = ?
    ORDER BY f.created_at DESC
  `
    )
    .all(userId);
  res.json(rows);
});

router.post('/', requireAuth, (req, res) => {
  const fromUserId = req.user.id;
  const toUserId = Number(req.body && req.body.to_user_id);
  if (!Number.isInteger(toUserId) || toUserId <= 0 || toUserId === fromUserId) {
    return res.status(400).json({ error: 'Invalid to_user_id' });
  }
  try {
    db.prepare('INSERT INTO favorites (from_user_id, to_user_id) VALUES (?, ?)').run(fromUserId, toUserId);
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      return res.status(200).json({ favorited: true, already: true });
    }
    throw e;
  }
  res.status(201).json({ favorited: true });
});

router.delete('/:to_user_id', requireAuth, (req, res) => {
  const fromUserId = req.user.id;
  const toUserId = Number(req.params.to_user_id);
  if (!Number.isInteger(toUserId) || toUserId <= 0) {
    return res.status(400).json({ error: 'Invalid to_user_id' });
  }
  db.prepare('DELETE FROM favorites WHERE from_user_id = ? AND to_user_id = ?').run(fromUserId, toUserId);
  res.status(204).send();
});

export default router;

