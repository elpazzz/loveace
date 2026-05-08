import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateSignup, validateLogin, validateResetPassword, validateChangePassword } from '../middleware/validate.js';
import { isEmailConfigured, sendPasswordResetEmail, sendEmailVerificationEmail } from '../lib/email.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

router.post('/signup', validateSignup, (req, res) => {
  try {
    const { email, password, name, gender, age } = req.body;
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const password_hash = bcrypt.hashSync(password, 10);
    const result = db.prepare(
      'INSERT INTO users (email, password_hash, name, email_verified) VALUES (?, ?, ?, 0)'
    ).run(email, password_hash, name);
    const userId = Number(result.lastInsertRowid);
    const ageNum = age != null && age !== '' ? Number(age) : null;
    const genderStr = gender != null && gender !== '' ? String(gender) : null;

    db.prepare('INSERT INTO profiles (user_id, display_name, age, gender) VALUES (?, ?, ?, ?)').run(
      userId,
      name,
      ageNum,
      genderStr
    );

    const verificationToken = randomToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare('DELETE FROM email_verification_tokens WHERE user_id = ?').run(userId);
    db.prepare('INSERT INTO email_verification_tokens (token, user_id, expires_at) VALUES (?, ?, ?)').run(
      verificationToken,
      userId,
      expiresAt
    );

    if (isEmailConfigured()) {
      sendEmailVerificationEmail(email, verificationToken)
        .then(function () {
          res.status(201).json({
            ok: true,
            requires_verification: true,
            message: 'Check your email to verify your account.',
          });
        })
        .catch(function (err) {
          console.error('Verification email error:', err);
          res.status(500).json({ error: 'Could not send verification email. Try again later.' });
        });
      return;
    }

    // Dev fallback: no SMTP configured
    res.status(201).json({
      ok: true,
      requires_verification: true,
      message: 'Email is not configured. Use the dev token to verify your email.',
      verificationToken,
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Sign up failed. Please try again.' });
  }
});

router.post('/login', validateLogin, (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT id, email, name, is_admin, password_hash, email_verified FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (Number(user.email_verified) !== 1) {
    return res.status(403).json({ error: 'Please verify your email before signing in.' });
  }
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, is_admin: Number(user.is_admin) === 1 } });
});

function randomToken() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 48; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}

router.post('/forgot-password', async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) return res.status(400).json({ error: 'Email is required' });
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.json({ ok: true, message: 'If that email is registered, you will receive a reset link.' });
  }
  db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(user.id);
  const token = randomToken();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO password_reset_tokens (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);

  if (isEmailConfigured()) {
    try {
      await sendPasswordResetEmail(email, token);
      return res.json({ ok: true, message: 'If that email is registered, you will receive a reset link.' });
    } catch (err) {
      console.error('Forgot password email error:', err);
      return res.status(500).json({ error: 'Could not send reset email. Try again later.' });
    }
  }

  // Development: no SMTP configured — return token so user can reset via UI
  res.json({ ok: true, resetToken: token, message: 'Email is not configured. Use the link below (dev only).' });
});

router.post('/reset-password', validateResetPassword, (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  const password = req.body.password;
  const row = db.prepare('SELECT user_id, expires_at FROM password_reset_tokens WHERE token = ?').get(token);
  if (!row || new Date(row.expires_at) < new Date()) {
    return res.status(400).json({ error: 'Invalid or expired reset link. Request a new one.' });
  }
  const password_hash = bcrypt.hashSync(password, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(password_hash, row.user_id);
  db.prepare('DELETE FROM password_reset_tokens WHERE token = ?').run(token);
  res.json({ ok: true });
});

// Email verification link
router.get('/verify-email', (req, res) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) return res.status(400).json({ error: 'token required' });

  const row = db.prepare('SELECT user_id, expires_at FROM email_verification_tokens WHERE token = ?').get(token);
  if (!row || new Date(row.expires_at) < new Date()) {
    return res.status(400).json({ error: 'Invalid or expired verification link.' });
  }

  db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(row.user_id);
  db.prepare('DELETE FROM email_verification_tokens WHERE token = ?').run(token);
  res.json({ ok: true, verified: true });
});

router.post('/change-password', requireAuth, validateChangePassword, (req, res) => {
  const { current_password, new_password } = req.body;
  const user = db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!user || !bcrypt.compareSync(current_password, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  const password_hash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(password_hash, req.user.id);
  res.json({ ok: true });
});

export default router;
