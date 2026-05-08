import { db } from '../db/index.js';

const PREMIUM_PLANS = new Set(['premium_monthly', 'premium_yearly']);
const FREE_LISTING_LIMIT = 3;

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

function getActiveListingCount(userId) {
  const row = db
    .prepare(
      `
    SELECT COUNT(*) AS c
    FROM user_listings
    WHERE seller_user_id = ? AND status = 'active'
  `
    )
    .get(userId);
  return Number((row && row.c) || 0);
}

export function getSellerStatus(userId) {
  const premium = hasPremiumSubscription(userId);
  const activeListings = getActiveListingCount(userId);
  const freeRemaining = Math.max(0, FREE_LISTING_LIMIT - activeListings);
  const canSell = premium || activeListings < FREE_LISTING_LIMIT;
  return {
    can_sell: canSell,
    premium,
    free_limit: FREE_LISTING_LIMIT,
    active_listings: activeListings,
    free_remaining: freeRemaining,
  };
}
