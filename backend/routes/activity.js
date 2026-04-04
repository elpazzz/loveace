import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const userId = req.user.id;
  const rows = db.prepare(`
    SELECT a.id, a.type, a.actor_id, a.created_at,
           p.display_name, p.age, p.photo_url
    FROM activity a
    LEFT JOIN profiles p ON p.user_id = a.actor_id
    WHERE a.user_id = ?
    ORDER BY a.created_at DESC
    LIMIT 50
  `).all(userId);
  res.json(rows);
});

router.delete('/:id', requireAuth, (req, res) => {
  const r = db.prepare('DELETE FROM activity WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.status(204).send();
});

router.delete('/', requireAuth, (req, res) => {
  db.prepare('DELETE FROM activity WHERE user_id = ?').run(req.user.id);
  res.status(204).send();
});

export default router;
