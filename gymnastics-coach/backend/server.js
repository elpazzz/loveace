import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readBookings() {
  ensureDataDir();
  if (!fs.existsSync(BOOKINGS_FILE)) return [];
  try {
    const raw = fs.readFileSync(BOOKINGS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeBookings(bookings) {
  ensureDataDir();
  fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(bookings, null, 2), 'utf8');
}

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: true }));
app.use(express.json());

// API: create booking
app.post('/api/bookings', (req, res) => {
  const { name, email, phone, preferredDate, lessonType, message } = req.body || {};
  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }
  const booking = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    phone: phone ? String(phone).trim() : '',
    preferredDate: preferredDate ? String(preferredDate).trim() : '',
    lessonType: lessonType ? String(lessonType).trim() : '',
    message: message ? String(message).trim() : '',
    createdAt: new Date().toISOString(),
  };
  const bookings = readBookings();
  bookings.push(booking);
  writeBookings(bookings);
  res.status(201).json({ success: true, id: booking.id });
});

// API: list bookings (for coach – in production add auth)
app.get('/api/bookings', (req, res) => {
  const bookings = readBookings();
  res.json(bookings.reverse());
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'gymnastics-coach-api' });
});

// Serve static site from parent folder (gymnastics-coach)
app.use(express.static(path.join(__dirname, '..')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Gymnastics Coach API at http://localhost:${PORT}`);
});
