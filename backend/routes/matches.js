import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const userId = req.user.id;
  const rows = db.prepare(`
    SELECT m.id AS match_id, m.created_at,
           p.id AS profile_id, p.user_id, p.display_name, p.age, p.bio, p.usta_level, p.location, p.photo_url, p.tags
    FROM matches m
    JOIN profiles p ON p.user_id = (CASE WHEN m.user1_id = ? THEN m.user2_id ELSE m.user1_id END)
    WHERE m.user1_id = ? OR m.user2_id = ?
    ORDER BY m.created_at DESC
  `).all(userId, userId, userId);

  const matches = rows.map((r) => {
    const tags = r.tags ? JSON.parse(r.tags) : [];
    return { ...r, tags };
  });
  res.json(matches);
});

router.delete('/:other_user_id', requireAuth, (req, res) => {
  const userId = req.user.id;
  const otherId = Number(req.params.other_user_id);
  if (!Number.isInteger(otherId) || otherId === userId) {
    return res.status(400).json({ error: 'Invalid user' });
  }
  const [u1, u2] = [userId, otherId].sort((a, b) => a - b);
  const result = db.prepare('DELETE FROM matches WHERE user1_id = ? AND user2_id = ?').run(u1, u2);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Match not found' });
  }
  res.status(204).send();
});

export default router;
