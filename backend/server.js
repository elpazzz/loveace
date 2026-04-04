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

if (isProd && !process.env.JWT_SECRET) {
  console.warn('WARNING: JWT_SECRET is not set. Set it in production.');
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: isProd && process.env.FRONTEND_URL ? process.env.FRONTEND_URL : true,
  credentials: true,
}));
app.use(express.json({ limit: '300kb' }));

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
  res.json({ ok: true, service: 'loveace-api' });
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
