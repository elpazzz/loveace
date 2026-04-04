# Connecting Stripe to LoveAce

This guide walks you through connecting Stripe so users can pay for Premium with a card.

## 1. Create a Stripe account

- Go to [https://dashboard.stripe.com/register](https://dashboard.stripe.com/register) and sign up.
- Use **Test mode** (toggle in the dashboard) while developing.

## 2. Get your API keys

- In the Stripe Dashboard go to **Developers → API keys**.
- Copy the **Secret key** (starts with `sk_test_` in test mode).
- Do not commit this key; use environment variables.

## 3. Configure the backend

In your project’s `backend` folder:

```bash
cd backend
npm install
```

Create or edit `.env` (copy from `.env.example`):

```env
STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxx
FRONTEND_URL=http://localhost:4000
```

- **STRIPE_SECRET_KEY**: Your Stripe secret key from step 2.
- **FRONTEND_URL**: Base URL of your app (no trailing slash). Stripe will redirect users back here after payment. For local dev use `http://localhost:4000` (or the port you use).

## 4. Run the app

```bash
cd backend
npm run dev
```

Open **http://localhost:4000** (or your `FRONTEND_URL`).  
Go to **Premium** → choose a plan → **Pay with Stripe**. You’ll be redirected to Stripe Checkout to enter card details.

### Test card numbers (Test mode)

- **Success**: `4242 4242 4242 4242`
- **Decline**: `4000 0000 0000 0002`
- Use any future expiry (e.g. 12/34) and any 3-digit CVC.

## 5. Flow summary

1. User selects a plan and clicks **Pay with Stripe**.
2. Backend creates a **Checkout Session** and returns the session URL.
3. User is redirected to Stripe’s hosted payment page.
4. After payment, Stripe redirects to `FRONTEND_URL/?checkout=success&session_id=...`.
5. The app calls **POST /api/checkout/confirm-session** with `session_id`; the backend verifies the session with Stripe and saves the subscription in the database.
6. User sees the “Thank you! Your subscription is active.” message.

## 6. Going live

- In the Stripe Dashboard, complete **Activate your account** and switch to **Live mode**.
- Replace test keys with **Live** keys in `.env`:
  - `STRIPE_SECRET_KEY=sk_live_...`
- Set `FRONTEND_URL` to your production URL (e.g. `https://yourapp.com`).
- (Optional) Add **webhooks** for `checkout.session.completed` so subscriptions are recorded even if the user closes the browser before the redirect. See [Stripe webhooks](https://docs.stripe.com/webhooks).

## 7. If Stripe is not configured

If `STRIPE_SECRET_KEY` or `FRONTEND_URL` is missing, the **Pay with Stripe** button is hidden and the checkout form shows **“Complete checkout (no payment)”** so you can still test the flow without Stripe.
