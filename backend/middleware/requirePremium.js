import { db } from '../db/index.js';

const PREMIUM_PLANS = new Set(['premium_monthly', 'premium_yearly']);

/** Latest completed subscription must be Premium (not Boost-only). */
export function requirePremiumSubscription(req, res, next) {
  const row = db
    .prepare(
      `
    SELECT plan FROM subscriptions
    WHERE user_id = ? AND status = 'completed'
    ORDER BY created_at DESC
    LIMIT 1
  `
    )
    .get(req.user.id);

  if (!row || !PREMIUM_PLANS.has(row.plan)) {
    return res.status(403).json({
      error: 'A paid Premium subscription is required to sell pre-loved items.',
      code: 'PREMIUM_REQUIRED',
    });
  }
  next();
}

export function hasPremiumSubscription(userId) {
  const row = db
    .prepare(
      `
    SELECT plan FROM subscriptions
    WHERE user_id = ? AND status = 'completed'
    ORDER BY created_at DESC
    LIMIT 1
  `
    )
    .get(userId);
  return !!(row && PREMIUM_PLANS.has(row.plan));
}
