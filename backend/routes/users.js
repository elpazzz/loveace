import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateProfileUpdate } from '../middleware/validate.js';

const router = Router();

router.get('/search', requireAuth, (req, res) => {
  const userId = req.user.id;
  const q = String(req.query.q || '').trim();
  if (!q || q.length < 2) return res.json([]);
  const like = `%${q}%`;
  const rows = db.prepare(`
    SELECT
      p.user_id,
      COALESCE(p.display_name, u.name) AS display_name,
      p.age,
      p.location,
      p.usta_level,
      p.photo_url
    FROM profiles p
    JOIN users u ON u.id = p.user_id
    WHERE p.user_id != ?
      AND (
        COALESCE(p.display_name, u.name) LIKE ?
        OR p.location LIKE ?
        OR p.usta_level LIKE ?
      )
    ORDER BY p.updated_at DESC
    LIMIT 20
  `).all(userId, like, like, like);
  res.json(rows);
});

router.get('/me', requireAuth, (req, res) => {
  const profile = db.prepare(`
    SELECT p.*, u.email, u.name
    FROM profiles p
    JOIN users u ON u.id = p.user_id
    WHERE p.user_id = ?
  `).get(req.user.id);
  if (!profile) {
    return res.json({ user: req.user, profile: null });
  }
  const tags = profile.tags ? JSON.parse(profile.tags) : [];
  res.json({ user: req.user, profile: { ...profile, tags } });
});

router.patch('/me/profile', requireAuth, validateProfileUpdate, (req, res) => {
  const { display_name, age, gender, bio, usta_level, location, photo_url, looking_for, tags } = req.body;
  const existing = db.prepare('SELECT id FROM profiles WHERE user_id = ?').get(req.user.id);
  const tagsStr = Array.isArray(tags) ? JSON.stringify(tags) : (typeof tags === 'string' ? tags : null);

  if (existing) {
    db.prepare(`
      UPDATE profiles SET
        display_name = COALESCE(?, display_name),
        age = COALESCE(?, age),
        gender = COALESCE(?, gender),
        bio = COALESCE(?, bio),
        usta_level = COALESCE(?, usta_level),
        location = COALESCE(?, location),
        photo_url = COALESCE(?, photo_url),
        looking_for = COALESCE(?, looking_for),
        tags = COALESCE(?, tags),
        updated_at = datetime('now')
      WHERE user_id = ?
    `).run(display_name ?? null, age ?? null, gender ?? null, bio ?? null, usta_level ?? null, location ?? null, photo_url ?? null, looking_for ?? null, tagsStr, req.user.id);
  } else {
    db.prepare(`
      INSERT INTO profiles (user_id, display_name, age, gender, bio, usta_level, location, photo_url, looking_for, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, display_name ?? req.user.name, age, gender, bio, usta_level, location, photo_url, looking_for ?? 'both', tagsStr);
  }
  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  if (profile?.tags) profile.tags = JSON.parse(profile.tags);
  res.json(profile);
});

router.delete('/me', requireAuth, (req, res) => {
  const userId = req.user.id;
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  res.status(204).send();
});

export default router;
