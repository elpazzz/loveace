# Yuliia Kurakina – Gymnastics Coach Business Card

Single-page site for a rhythmic gymnastics and flexibility coach, with **online lesson booking**.

## Run with backend (booking works)

From the project root:

```bash
cd gymnastics-coach/backend
npm install
npm run dev
```

Then open **http://localhost:5000**. The server serves the site and the booking API.

- **POST /api/bookings** – create a booking (name, email, phone, preferredDate, lessonType, message). Data is stored in `backend/data/bookings.json`.
- **GET /api/bookings** – list all bookings (for the coach).

## View without backend

Open `index.html` in a browser or run a static server from `gymnastics-coach`. Booking form will show a network error until the API is running.

## Photos

- **Hero, gallery, testimonials** – use stretching/flexibility images (Unsplash by default). Replace URLs in `index.html` with your own if needed.
- **About (portrait)** – put your photo as `images/coach.png`. If the file is missing, a placeholder image is shown.
