import { Router } from 'express';
import Stripe from 'stripe';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { getSellerStatus } from '../middleware/requirePremium.js';

const router = Router();
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
const frontendUrl = (process.env.FRONTEND_URL || '').replace(/\/$/, '');

function clampStr(s, max) {
  if (s == null) return '';
  const t = String(s).trim();
  return t.length > max ? t.slice(0, max) : t;
}

function buildOrderLines(lines, buyerId) {
  if (!Array.isArray(lines) || !lines.length) {
    throw new Error('CART_EMPTY');
  }
  let total = 0;
  const normalized = [];

  for (const raw of lines) {
    if (!raw || typeof raw !== 'object') continue;
    const type = raw.type === 'listing' ? 'listing' : raw.type === 'merch' ? 'merch' : null;
    if (!type) continue;
    const id = Number(raw.id);
    const qty = Math.max(1, Math.min(99, Math.round(Number(raw.qty) || 1)));

    if (type === 'merch') {
      const m = db.prepare('SELECT * FROM merch_products WHERE id = ? AND active = 1').get(id);
      if (!m) throw new Error('INVALID_MERCH');
      total += m.price_cents * qty;
      normalized.push({ type: 'merch', id: m.id, title: m.title, unit_cents: m.price_cents, qty });
    } else {
      const l = db.prepare('SELECT * FROM user_listings WHERE id = ?').get(id);
      if (!l || l.status !== 'active') throw new Error('LISTING_UNAVAILABLE');
      if (l.seller_user_id === buyerId) throw new Error('OWN_LISTING');
      if (qty !== 1) throw new Error('LISTING_QTY');
      total += l.price_cents;
      normalized.push({ type: 'listing', id: l.id, title: l.title, unit_cents: l.price_cents, qty: 1, seller_user_id: l.seller_user_id });
    }
  }

  if (!normalized.length) throw new Error('NO_VALID_LINES');
  return { total, normalized };
}

function completeOrderFromNormalized(normalized, buyerId) {
  const total = normalized.reduce((sum, x) => sum + x.unit_cents * x.qty, 0);
  const insertOrder = db.prepare(
    'INSERT INTO store_orders (buyer_user_id, total_cents, payload_json) VALUES (?, ?, ?)'
  );
  const markSold = db.prepare(
    `UPDATE user_listings SET status = 'sold', buyer_user_id = ?, sold_at = datetime('now') WHERE id = ? AND status = 'active'`
  );
  const payload = JSON.stringify({ lines: normalized });

  db.transaction(() => {
    for (const line of normalized) {
      if (line.type === 'listing') {
        const ch = markSold.run(buyerId, line.id);
        if (ch.changes !== 1) throw new Error('LISTING_RACE');
      }
    }
    insertOrder.run(buyerId, total, payload);
  })();
  return total;
}

/** Official LoveAce merch (read-only catalog). */
router.get('/merch', (req, res) => {
  const rows = db
    .prepare('SELECT id, title, description, price_cents, image_url, slug FROM merch_products WHERE active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  res.json(rows);
});

/** Manual add for merch catalog (authenticated user). */
router.post('/merch', requireAuth, (req, res) => {
  const title = clampStr(req.body.title, 140);
  const description = clampStr(req.body.description, 2400);
  const image_url = clampStr(req.body.image_url, 2048);
  const price_cents = Math.round(Number(req.body.price_cents));
  if (!title) return res.status(400).json({ error: 'Title is required' });
  if (!Number.isFinite(price_cents) || price_cents < 50 || price_cents > 5000000) {
    return res.status(400).json({ error: 'Invalid price (cents)' });
  }

  // Keep slug stable-ish and unique enough for manual creation.
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'merch';
  const slug = base + '-' + Date.now().toString(36).slice(-5);

  const currentMax = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM merch_products').get();
  const sort_order = Number(currentMax && currentMax.max_order) + 1;

  const r = db
    .prepare(
      `
    INSERT INTO merch_products (slug, title, description, price_cents, image_url, sort_order, active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `
    )
    .run(slug, title, description || null, price_cents, image_url || null, sort_order);

  const row = db
    .prepare('SELECT id, title, description, price_cents, image_url, slug FROM merch_products WHERE id = ?')
    .get(r.lastInsertRowid);
  res.status(201).json(row);
});

/** Community pre-loved listings. */
router.get('/listings', (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT l.id, l.seller_user_id, l.title, l.description, l.condition, l.price_cents, l.image_url, l.status,
           l.created_at,
           COALESCE(p.display_name, u.name, 'Player') AS seller_name
    FROM user_listings l
    JOIN users u ON u.id = l.seller_user_id
    LEFT JOIN profiles p ON p.user_id = l.seller_user_id
    WHERE l.status = 'active'
    ORDER BY l.created_at DESC
    LIMIT 100
  `
    )
    .all();
  res.json(rows);
});

/** Logged-in seller stats for UI. */
router.get('/seller-status', requireAuth, (req, res) => {
  res.json(getSellerStatus(req.user.id));
});

router.get('/checkout-config', requireAuth, (req, res) => {
  const stripeEnabled = !!(stripe && frontendUrl);
  res.json({
    stripe_enabled: stripeEnabled,
    stripe_secret_configured: !!stripe,
    stripe_webhook_configured: !!stripeWebhookSecret,
    frontend_url_configured: !!frontendUrl,
  });
});

router.get('/my-listings', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT id, title, description, condition, price_cents, image_url, status, buyer_user_id, created_at, sold_at
    FROM user_listings
    WHERE seller_user_id = ?
    ORDER BY created_at DESC
  `
    )
    .all(req.user.id);
  res.json(rows);
});

router.post('/listings', requireAuth, (req, res) => {
  const sellerStatus = getSellerStatus(req.user.id);
  if (!sellerStatus.can_sell) {
    return res.status(403).json({
      error: `You can list up to ${sellerStatus.free_limit} items for free. Upgrade to Premium to list more.`,
      code: 'PREMIUM_REQUIRED_AFTER_FREE_LIMIT',
      seller_status: sellerStatus,
    });
  }

  const title = clampStr(req.body.title, 140);
  const description = clampStr(req.body.description, 2400);
  const condition = clampStr(req.body.condition, 60);
  let image_url = clampStr(req.body.image_url, 2048);
  const price_cents = Math.round(Number(req.body.price_cents));
  if (!title) return res.status(400).json({ error: 'Title is required' });
  if (!Number.isFinite(price_cents) || price_cents < 50 || price_cents > 5000000) {
    return res.status(400).json({ error: 'Invalid price (cents)' });
  }
  if (!condition) return res.status(400).json({ error: 'Condition is required (e.g. Good, Lightly used)' });
  if (!image_url) image_url = '';

  const r = db
    .prepare(
      `
    INSERT INTO user_listings (seller_user_id, title, description, condition, price_cents, image_url, status)
    VALUES (?, ?, ?, ?, ?, ?, 'active')
  `
    )
    .run(req.user.id, title, description, condition, price_cents, image_url || null);

  const row = db.prepare('SELECT * FROM user_listings WHERE id = ?').get(r.lastInsertRowid);
  res.status(201).json(row);
});

router.delete('/listings/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM user_listings WHERE id = ?').get(id);
  if (!row || row.seller_user_id !== req.user.id) {
    return res.status(404).json({ error: 'Listing not found' });
  }
  if (row.status === 'sold') {
    return res.status(400).json({ error: 'Cannot remove a sold listing from history' });
  }
  db.prepare('DELETE FROM user_listings WHERE id = ?').run(id);
  res.status(204).send();
});

router.post('/create-session', requireAuth, async (req, res) => {
  if (!stripe || !frontendUrl) {
    return res.status(503).json({ error: 'Stripe is not configured for Store checkout' });
  }
  let order;
  try {
    order = buildOrderLines(req.body.lines, req.user.id);
  } catch (e) {
    return res.status(400).json({ error: 'Invalid cart for checkout' });
  }

  const nonce = 'st_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  db.prepare(
    'INSERT INTO store_checkout_sessions (nonce, buyer_user_id, payload_json, consumed) VALUES (?, ?, ?, 0)'
  ).run(nonce, req.user.id, JSON.stringify({ lines: order.normalized }));

  const lineItems = order.normalized.map((line) => ({
    quantity: line.qty,
    price_data: {
      currency: 'usd',
      unit_amount: line.unit_cents,
      product_data: {
        name: line.title,
        description: line.type === 'listing' ? 'Pre-loved marketplace item' : 'LoveAce official merch',
      },
    },
  }));

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: lineItems,
      success_url: `${frontendUrl}/?store_checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendUrl}/#store`,
      client_reference_id: String(req.user.id),
      metadata: {
        nonce,
        user_id: String(req.user.id),
      },
    });
    res.json({ url: session.url });
  } catch (err) {
    console.error('Store stripe create-session error:', err);
    res.status(500).json({ error: err.message || 'Could not create Store checkout session' });
  }
});

router.post('/confirm-session', requireAuth, async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Stripe is not configured' });
  const sessionId = req.body && req.body.session_id;
  if (!sessionId) return res.status(400).json({ error: 'session_id required' });
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== 'paid') return res.status(400).json({ error: 'Payment not completed' });
    const buyerId = parseInt(session.metadata?.user_id || session.client_reference_id, 10);
    if (buyerId !== req.user.id) return res.status(403).json({ error: 'Session does not match user' });
    const nonce = session.metadata?.nonce;
    if (!nonce) return res.status(400).json({ error: 'Missing checkout payload' });
    const row = db
      .prepare('SELECT * FROM store_checkout_sessions WHERE nonce = ? AND buyer_user_id = ?')
      .get(nonce, req.user.id);
    if (!row) return res.status(404).json({ error: 'Checkout session not found' });
    if (Number(row.consumed) === 1) return res.json({ ok: true, already: true });
    const parsed = JSON.parse(row.payload_json || '{"lines":[]}');
    const normalized = Array.isArray(parsed.lines) ? parsed.lines : [];
    const total = completeOrderFromNormalized(normalized, req.user.id);
    db.prepare('UPDATE store_checkout_sessions SET consumed = 1 WHERE id = ?').run(row.id);
    res.json({ ok: true, total_cents: total });
  } catch (err) {
    console.error('Store confirm-session error:', err);
    res.status(500).json({ error: err.message || 'Could not confirm store checkout' });
  }
});

/** Demo checkout fallback: records order, marks listings sold. */
router.post('/checkout', requireAuth, (req, res) => {
  let order;
  try {
    order = buildOrderLines(req.body.lines, req.user.id);
  } catch (e) {
    return res.status(400).json({ error: 'Invalid cart for checkout' });
  }

  let total = 0;
  try {
    total = completeOrderFromNormalized(order.normalized, req.user.id);
  } catch (e) {
    console.error(e);
    return res.status(409).json({ error: 'Could not complete order. An item may have just sold.' });
  }
  res.status(201).json({ ok: true, total_cents: total });
});

router.get('/orders', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT id, total_cents, payload_json, created_at FROM store_orders
    WHERE buyer_user_id = ?
    ORDER BY created_at DESC
    LIMIT 50
  `
    )
    .all(req.user.id);
  const out = rows.map((r) => ({
    id: r.id,
    total_cents: r.total_cents,
    created_at: r.created_at,
    lines: JSON.parse(r.payload_json || '{"lines":[]}').lines,
  }));
  res.json(out);
});

export default router;
