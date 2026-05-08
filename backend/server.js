import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { initDb } from './db/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import discoveryRoutes from './routes/discovery.js';
import likesRoutes from './routes/likes.js';
import passesRoutes from './routes/passes.js';
import matchesRoutes from './routes/matches.js';
import messagesRoutes from './routes/messages.js';
import favoritesRoutes from './routes/favorites.js';
import activityRoutes from './routes/activity.js';
import checkoutRoutes from './routes/checkout.js';
import storeRoutes from './routes/store.js';

initDb();

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';
const enableRateLimit = isProd || process.env.ENABLE_RATE_LIMIT === '1';
const frontendUrl = (process.env.FRONTEND_URL || '').trim();
const stripeSecretConfigured = !!(process.env.STRIPE_SECRET_KEY || '').trim();
const stripeWebhookConfigured = !!(process.env.STRIPE_WEBHOOK_SECRET || '').trim();

function validateProductionConfig() {
  if (!isProd) return;
  const missing = [];
  if (!process.env.JWT_SECRET || !String(process.env.JWT_SECRET).trim()) missing.push('JWT_SECRET');
  if (!frontendUrl) missing.push('FRONTEND_URL');
  if (stripeSecretConfigured && !stripeWebhookConfigured) missing.push('STRIPE_WEBHOOK_SECRET (required when STRIPE_SECRET_KEY is set)');
  if (missing.length) {
    throw new Error(`Missing required production environment config: ${missing.join(', ')}`);
  }
}
validateProductionConfig();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: isProd && process.env.FRONTEND_URL ? process.env.FRONTEND_URL : true,
  credentials: true,
}));
// Stripe webhooks require raw body for signature verification.
app.use('/api/checkout/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '1.5mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 200 : 5000,
  message: { error: 'Too many requests, try again later.' },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 30 : 1000,
  message: { error: 'Too many attempts, try again later.' },
});

if (enableRateLimit) app.use('/api', apiLimiter);
app.use('/api/auth', enableRateLimit ? authLimiter : (req, res, next) => next(), authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/discovery', discoveryRoutes);
app.use('/api/likes', likesRoutes);
app.use('/api/passes', passesRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/store', storeRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'loveace-api',
    env: process.env.NODE_ENV || 'development',
    stripe: {
      secret_configured: stripeSecretConfigured,
      webhook_configured: stripeWebhookConfigured,
    },
  });
});

// Serve frontend (index.html, styles.css, app.js) from project root
app.use(express.static(path.join(__dirname, '..')));

app.use((err, req, res, next) => {
  console.error(err);
  const message = isProd ? 'Internal server error' : (err.message || 'Internal server error');
  res.status(500).json({ error: message });
});

const server = app.listen(PORT, () => {
  console.log(`LoveAce API running at http://localhost:${PORT}`);
});

function shutdown() {
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
