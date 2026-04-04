import { Router } from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const { location, level, age_min, age_max, limit = 20, offset = 0 } = req.query;
  const userId = req.user.id;

  let sql = `
    SELECT p.*, u.name
    FROM profiles p
    JOIN users u ON u.id = p.user_id
    WHERE p.user_id != ?
    AND p.user_id NOT IN (SELECT to_user_id FROM likes WHERE from_user_id = ?)
    AND p.user_id NOT IN (SELECT to_user_id FROM passes WHERE from_user_id = ?)
  `;
  const params = [userId, userId, userId];

  if (location) {
    sql += ' AND (p.location LIKE ? OR p.location = ?)';
    params.push(`%${location}%`, location);
  }
  if (level) {
    sql += ' AND p.usta_level LIKE ?';
    params.push(`%${level}%`);
  }
  if (age_min != null && age_min !== '') {
    sql += ' AND p.age >= ?';
    params.push(Number(age_min));
  }
  if (age_max != null && age_max !== '') {
    sql += ' AND p.age <= ?';
    params.push(Number(age_max));
  }

  sql += ` ORDER BY
    CASE WHEN p.boost_until IS NOT NULL AND datetime(p.boost_until) > datetime('now') THEN 0 ELSE 1 END ASC,
    p.updated_at DESC LIMIT ? OFFSET ?`;
  params.push(Number(limit) || 20, Number(offset) || 0);

  const rows = db.prepare(sql).all(...params);
  const profiles = rows.map((r) => {
    const tags = r.tags ? JSON.parse(r.tags) : [];
    return { ...r, tags, user_id: r.user_id };
  });
  res.json(profiles);
});

export default router;
