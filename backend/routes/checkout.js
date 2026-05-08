import { Router } from 'express';
import Stripe from 'stripe';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
const frontendUrl = (process.env.FRONTEND_URL || '').replace(/\/$/, '');

const PLANS = {
  free: { id: 'free', name: 'Free', price: 0, period: '' },
  profile_boost: {
    id: 'profile_boost',
    name: 'Profile Boost (24h)',
    price: 199,
    period: 'one_time',
  },
  premium_monthly: { id: 'premium_monthly', name: 'Premium Monthly', price: 500, period: 'month' },
  premium_yearly: { id: 'premium_yearly', name: 'Premium Yearly', price: 5000, period: 'year' },
};

function planStripeDescription(plan) {
  if (plan.id === 'profile_boost') return 'Shown higher in Discover for 24 hours • one-time';
  if (plan.period === 'year') return 'Premium yearly subscription';
  return 'Premium monthly subscription';
}

function persistSuccessfulCheckout({ userId, planId, amountCents, stripeSessionId }) {
  const plan = PLANS[planId] || PLANS.premium_monthly;
  const cents = Number(amountCents ?? plan.price) || plan.price;

  if (stripeSessionId) {
    const existing = db.prepare(
      'SELECT id, plan, amount_cents, status FROM subscriptions WHERE stripe_session_id = ? LIMIT 1'
    ).get(stripeSessionId);
    if (existing) {
      return {
        alreadyProcessed: true,
        subscription: {
          plan_id: existing.plan,
          amount_cents: existing.amount_cents,
          status: existing.status,
        },
      };
    }
  }

  db.prepare(
    'INSERT INTO subscriptions (user_id, plan, amount_cents, stripe_session_id, status) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, plan.id, cents, stripeSessionId || null, 'completed');

  if (plan.id === 'profile_boost') {
    db.prepare(
      `UPDATE profiles SET boost_until = datetime('now', '+1 day'), updated_at = datetime('now') WHERE user_id = ?`
    ).run(userId);
  }

  return {
    alreadyProcessed: false,
    subscription: {
      plan_id: plan.id,
      plan_name: plan.name,
      amount_cents: cents,
      status: 'completed',
    },
  };
}

router.get('/plans', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  const stripeCheckoutAvailable = !!(stripe && frontendUrl);
  const plans = Object.values(PLANS)
    .filter((p) => p.id !== 'free')
    .map((p) => ({
      id: p.id,
      name: p.name,
      period: p.period,
      price_cents: p.price,
      price: p.price,
    }));
  res.json({
    plans,
    stripe_enabled: stripeCheckoutAvailable,
    stripe_secret_configured: !!stripe,
    stripe_webhook_configured: !!stripeWebhookSecret,
    frontend_url_configured: !!frontendUrl,
  });
});

// Create Stripe Checkout Session (redirect user to Stripe to pay)
router.post('/create-session', requireAuth, async (req, res) => {
  if (!stripe || !frontendUrl) {
    return res.status(503).json({
      error: 'Stripe is not configured. Set STRIPE_SECRET_KEY and FRONTEND_URL in .env',
    });
  }
  const { plan_id } = req.body;
  const plan = PLANS[plan_id] || PLANS.premium_monthly;
  if (plan.price === 0) {
    return res.status(400).json({ error: 'Select a paid plan' });
  }
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: plan.price,
            product_data: {
              name: plan.name,
              description: planStripeDescription(plan),
            },
          },
        },
      ],
      success_url: `${frontendUrl}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendUrl}/#checkout`,
      client_reference_id: String(req.user.id),
      metadata: { plan_id: plan.id, user_id: String(req.user.id) },
    });
    res.json({ url: session.url });
  } catch (err) {
    console.error('Stripe create-session error:', err);
    res.status(500).json({ error: err.message || 'Could not create checkout session' });
  }
});

// After Stripe redirect: verify session and save subscription
router.post('/confirm-session', requireAuth, async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Stripe is not configured' });
  }
  const { session_id } = req.body;
  if (!session_id) {
    return res.status(400).json({ error: 'session_id required' });
  }
  try {
    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.payment_status !== 'paid') {
      return res.status(400).json({ error: 'Payment not completed' });
    }
    const planId = session.metadata?.plan_id || 'premium_monthly';
    const userId = parseInt(session.metadata?.user_id || session.client_reference_id, 10);
    if (userId !== req.user.id) {
      return res.status(403).json({ error: 'Session does not match user' });
    }
    const persisted = persistSuccessfulCheckout({
      userId,
      planId,
      amountCents: session.amount_total,
      stripeSessionId: session.id,
    });
    res.json({
      ok: true,
      already_processed: persisted.alreadyProcessed,
      subscription: persisted.subscription,
    });
  } catch (err) {
    console.error('Confirm session error:', err);
    res.status(500).json({ error: err.message || 'Could not confirm payment' });
  }
});

router.post('/webhook', async (req, res) => {
  if (!stripe || !stripeWebhookSecret) {
    return res.status(503).json({ error: 'Stripe webhook is not configured' });
  }
  const signature = req.headers['stripe-signature'];
  if (!signature) {
    return res.status(400).json({ error: 'Missing Stripe signature' });
  }
  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).json({ error: 'Webhook requires raw request body' });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, stripeWebhookSecret);
  } catch (err) {
    console.error('Stripe webhook signature error:', err.message || err);
    return res.status(400).send(`Webhook Error: ${err.message || 'invalid signature'}`);
  }

  try {
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      const session = event.data.object;
      const paymentStatus = session.payment_status;
      if (paymentStatus === 'paid') {
        const userId = parseInt(session.metadata?.user_id || session.client_reference_id, 10);
        const planId = session.metadata?.plan_id || 'premium_monthly';
        if (Number.isFinite(userId) && userId > 0) {
          persistSuccessfulCheckout({
            userId,
            planId,
            amountCents: session.amount_total,
            stripeSessionId: session.id,
          });
        }
      }
    }
    res.json({ received: true });
  } catch (err) {
    console.error('Stripe webhook processing error:', err);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// Mock complete (no Stripe) – keep for testing
router.post('/complete', requireAuth, (req, res) => {
  const { plan_id } = req.body;
  const plan = PLANS[plan_id] || PLANS.premium_monthly;
  if (plan.price === 0) {
    return res.status(400).json({ error: 'Use a paid plan at checkout' });
  }
  try {
    const persisted = persistSuccessfulCheckout({
      userId: req.user.id,
      planId: plan.id,
      amountCents: plan.price,
      stripeSessionId: null,
    });
    res.status(201).json({
      ok: true,
      subscription: persisted.subscription,
    });
  } catch (err) {
    console.error('Checkout error:', err);
    res.status(500).json({ error: 'Checkout failed' });
  }
});

router.get('/subscription', requireAuth, (req, res) => {
  const row = db.prepare(
    'SELECT plan, amount_cents, status, created_at FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1'
  ).get(req.user.id);
  res.json(row || null);
});

export default router;
