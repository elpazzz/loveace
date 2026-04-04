import nodemailer from 'nodemailer';

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10);
const SMTP_SECURE = process.env.SMTP_SECURE === 'true';
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const MAIL_FROM = process.env.MAIL_FROM || process.env.SMTP_USER || 'noreply@loveace.com';
const FRONTEND_URL = (process.env.FRONTEND_URL || '').replace(/\/$/, '');

let transporter = null;

if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

export function isEmailConfigured() {
  return transporter !== null;
}

/**
 * Send password reset email. Returns { ok: true } or throws.
 */
export async function sendPasswordResetEmail(toEmail, resetToken) {
  if (!transporter) {
    throw new Error('Email is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS in .env to send reset emails.');
  }
  const resetLink = FRONTEND_URL
    ? `${FRONTEND_URL}/?reset=${encodeURIComponent(resetToken)}`
    : `Use this token to reset your password: ${resetToken}`;

  await transporter.sendMail({
    from: MAIL_FROM,
    to: toEmail,
    subject: 'LoveAce – Reset your password',
    text: `You requested a password reset for LoveAce.\n\nClick the link below to set a new password (valid for 1 hour):\n\n${resetLink}\n\nIf you didn't request this, you can ignore this email.`,
    html: `
      <p>You requested a password reset for LoveAce.</p>
      <p><a href="${resetLink}" style="display:inline-block;padding:10px 20px;background:#4caf50;color:#fff;text-decoration:none;border-radius:8px;">Reset password</a></p>
      <p>Or copy this link: ${resetLink}</p>
      <p><small>Link is valid for 1 hour. If you didn't request this, ignore this email.</small></p>
    `,
  });
}

/**
 * Send verification email after signup.
 */
export async function sendEmailVerificationEmail(toEmail, verificationToken) {
  if (!transporter) {
    throw new Error('Email is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS in .env to send verification emails.');
  }
  const verifyLink = FRONTEND_URL
    ? `${FRONTEND_URL}/?verify_email=${encodeURIComponent(verificationToken)}`
    : `Use this token to verify your email: ${verificationToken}`;

  await transporter.sendMail({
    from: MAIL_FROM,
    to: toEmail,
    subject: 'LoveAce – Verify your email',
    text: `Please verify your email for LoveAce.\n\nClick the link below to verify:\n\n${verifyLink}\n\nIf you didn't request this, you can ignore this email.`,
    html: `
      <p>Please verify your email for LoveAce.</p>
      <p><a href="${verifyLink}" style="display:inline-block;padding:10px 20px;background:#12b76a;color:#fff;text-decoration:none;border-radius:8px;">Verify email</a></p>
      <p>Or copy this link: ${verifyLink}</p>
    `,
  });
}
