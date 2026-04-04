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
    db.prepare('INSERT INTO passes (from_user_id, to_user_id) VALUES (?, ?)').run(fromUserId, to_user_id);
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      return res.status(200).json({ passed: true, already: true });
    }
    throw e;
  }
  res.status(201).json({ passed: true });
});

export default router;
