/**
 * Input validation and sanitization helpers.
 * Use to enforce max lengths and safe strings for user content.
 */

const LIMITS = {
  name: 100,
  display_name: 50,
  email: 255,
  bio: 500,
  message_body: 2000,
  message_image_url: 300000,
  message_voice_url: 1000000,
  location: 100,
  usta_level: 50,
  photo_url: 300000,
  tag: 30,
  tags_count: 10,
};

function trim(s) {
  return typeof s === 'string' ? s.trim() : '';
}

function clampLength(str, max) {
  if (str == null) return str;
  const s = String(str).trim();
  return s.length > max ? s.slice(0, max) : s;
}

/** Validate signup body: email, password (min 8), name */
export function validateSignup(req, res, next) {
  const email = trim(req.body.email);
  const password = req.body.password;
  const name = trim(req.body.name);
  if (!email || !password || !name) {
    return res.status(400).json({ error: 'Email, password, and name are required' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  if (name.length > LIMITS.name) {
    return res.status(400).json({ error: 'Name is too long' });
  }
  const emailLower = email.toLowerCase();
  if (emailLower.length > LIMITS.email) {
    return res.status(400).json({ error: 'Email is too long' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(emailLower)) {
    return res.status(400).json({ error: 'Invalid email format' });
  }
  req.body.email = emailLower;
  req.body.name = clampLength(name, LIMITS.name);
  next();
}

/** Validate login: email, password */
export function validateLogin(req, res, next) {
  const email = trim(req.body.email);
  if (!email || !req.body.password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  req.body.email = email.toLowerCase();
  next();
}

/** Sanitize profile update: max lengths */
export function validateProfileUpdate(req, res, next) {
  const body = req.body;
  if (body.display_name != null) body.display_name = clampLength(body.display_name, LIMITS.display_name);
  if (body.bio != null) body.bio = clampLength(body.bio, LIMITS.bio);
  if (body.location != null) body.location = clampLength(body.location, LIMITS.location);
  if (body.usta_level != null) body.usta_level = clampLength(body.usta_level, LIMITS.usta_level);
  if (body.photo_url != null) body.photo_url = clampLength(body.photo_url, LIMITS.photo_url);
  if (Array.isArray(body.tags)) {
    body.tags = body.tags.slice(0, LIMITS.tags_count).map((t) => clampLength(String(t), LIMITS.tag)).filter(Boolean);
  }
  next();
}

/** Validate message send: text and/or image and/or voice (data URLs), max length */
export function validateMessage(req, res, next) {
  const body = req.body.body != null ? String(req.body.body) : '';
  const imageUrl = req.body.image_url != null ? String(req.body.image_url) : '';
  const voiceUrl = req.body.voice_url != null ? String(req.body.voice_url) : '';
  const bodyTrimmed = trim(body);
  const imageTrimmed = trim(imageUrl);
  const voiceTrimmed = trim(voiceUrl);

  if (!bodyTrimmed && !imageTrimmed && !voiceTrimmed) {
    return res.status(400).json({ error: 'Message text, photo, or voice is required' });
  }

  // Block obvious phone-number sharing patterns.
  // Examples blocked: +1 555-123-4567, (555) 123 4567, 5551234567
  const phoneLike = /(?:\+?\d[\d\-\s()]{7,}\d)/;
  const digitsOnly = bodyTrimmed.replace(/\D/g, '');
  if (phoneLike.test(bodyTrimmed) || digitsOnly.length >= 10) {
    return res.status(400).json({ error: 'Sharing phone numbers in messages is not allowed.' });
  }

  if (voiceTrimmed && !/^data:audio\//i.test(voiceTrimmed)) {
    return res.status(400).json({ error: 'Invalid voice attachment' });
  }

  req.body.body = clampLength(bodyTrimmed, LIMITS.message_body);
  req.body.image_url = imageTrimmed ? clampLength(imageTrimmed, LIMITS.message_image_url) : null;
  req.body.voice_url = voiceTrimmed ? clampLength(voiceTrimmed, LIMITS.message_voice_url) : null;
  next();
}

/** Validate reset password: token, password min 8 */
export function validateResetPassword(req, res, next) {
  const token = trim(req.body.token);
  const password = req.body.password;
  if (!token || !password || password.length < 8) {
    return res.status(400).json({ error: 'Valid token and password (min 8 characters) are required' });
  }
  next();
}

/** Validate change password: current_password, new_password min 8 */
export function validateChangePassword(req, res, next) {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Current password and new password are required' });
  }
  if (new_password.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters' });
  }
  next();
}
