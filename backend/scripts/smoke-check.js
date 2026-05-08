import 'dotenv/config';

const baseUrl = (process.env.SMOKE_BASE_URL || process.env.API_BASE_URL || 'http://localhost:4000').replace(/\/$/, '');
const loginEmail = (process.env.SMOKE_LOGIN_EMAIL || 'mike@example.com').toLowerCase();
const loginPassword = process.env.SMOKE_LOGIN_PASSWORD || 'password123';

let failed = false;

function fail(name, detail) {
  failed = true;
  console.error(`FAIL ${name}:`, detail);
}

function ok(name, extra) {
  console.log(`OK   ${name}` + (extra != null ? ` (${extra})` : ''));
}

async function getJson(path, headers = {}) {
  const res = await fetch(baseUrl + path, { method: 'GET', headers: { ...headers } });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

async function postJson(path, body, headers = {}) {
  const res = await fetch(baseUrl + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

async function patchJson(path, body, headers = {}) {
  const res = await fetch(baseUrl + path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

async function run() {
  console.log('Smoke base URL:', baseUrl);

  // --- Public ---
  {
    const { res, data } = await getJson('/api/health');
    if (!res.ok || !data.ok) fail('health', `${res.status} ${JSON.stringify(data)}`);
    else ok('health', res.status);
  }

  {
    const { res, data } = await getJson('/api/checkout/plans');
    if (!res.ok || !Array.isArray(data.plans)) fail('checkout plans', `${res.status} ${JSON.stringify(data)}`);
    else ok('checkout plans', `${data.plans.length} plans`);
  }

  {
    const { res, data } = await getJson('/api/store/merch');
    if (!res.ok || !Array.isArray(data)) fail('store merch', `${res.status} ${JSON.stringify(data)}`);
    else ok('store merch', `${data.length} items`);
  }

  {
    const { res, data } = await getJson('/api/store/listings');
    if (!res.ok || !Array.isArray(data)) fail('store listings', `${res.status} ${JSON.stringify(data)}`);
    else ok('store listings', `${data.length} items`);
  }

  // --- Auth ---
  let token = null;
  {
    const { res, data } = await postJson('/api/auth/login', { email: loginEmail, password: loginPassword });
    if (!res.ok || !data.token) {
      fail(
        'login',
        `${res.status} ${data.error || JSON.stringify(data)} — run: npm --prefix backend run seed`
      );
      if (failed) {
        process.exitCode = 1;
        return;
      }
    } else {
      token = data.token;
      ok('login', loginEmail);
    }
  }

  const auth = { Authorization: 'Bearer ' + token };

  {
    const { res, data } = await getJson('/api/users/me', auth);
    if (!res.ok || !data.user) fail('users/me', `${res.status} ${JSON.stringify(data)}`);
    else ok('users/me', data.user.email || 'user');
  }

  {
    const { res, data } = await getJson('/api/discovery', auth);
    if (!res.ok || !Array.isArray(data)) fail('discovery', `${res.status}`);
    else ok('discovery', `${data.length} profiles`);
  }

  {
    const { res, data } = await getJson('/api/matches', auth);
    if (!res.ok || !Array.isArray(data)) fail('matches', `${res.status}`);
    else ok('matches', `${data.length} matches`);
  }

  {
    const { res, data } = await getJson('/api/messages/conversations', auth);
    if (!res.ok || !Array.isArray(data)) fail('messages/conversations', `${res.status}`);
    else ok('messages/conversations', `${data.length} threads`);
  }

  {
    const { res, data } = await getJson('/api/favorites', auth);
    if (!res.ok || !Array.isArray(data)) fail('favorites', `${res.status}`);
    else ok('favorites', `${data.length} rows`);
  }

  {
    const { res, data } = await getJson('/api/activity', auth);
    if (!res.ok || !Array.isArray(data)) fail('activity', `${res.status}`);
    else ok('activity', `${data.length} events`);
  }

  {
    const { res, data } = await getJson('/api/checkout/subscription', auth);
    if (!res.ok) fail('checkout/subscription', `${res.status} ${JSON.stringify(data)}`);
    else ok('checkout/subscription', data ? 'has row' : 'null');
  }

  {
    const { res, data } = await getJson('/api/store/seller-status', auth);
    if (!res.ok || typeof data.can_sell !== 'boolean') fail('store/seller-status', `${res.status} ${JSON.stringify(data)}`);
    else ok('store/seller-status', 'can_sell=' + data.can_sell);
  }

  {
    const { res, data } = await getJson('/api/store/checkout-config', auth);
    if (!res.ok || typeof data.stripe_enabled !== 'boolean') fail('store/checkout-config', `${res.status} ${JSON.stringify(data)}`);
    else ok('store/checkout-config', 'stripe=' + data.stripe_enabled);
  }

  {
    const { res, data } = await patchJson('/api/users/me/profile', { bio: 'Smoke bio ' + Math.random().toString(36).slice(2, 8) }, auth);
    if (!res.ok || data == null || data.user_id == null) fail('PATCH users/me/profile', `${res.status} ${JSON.stringify(data)}`);
    else ok('PATCH users/me/profile', 'updated');
  }

  {
    const { res, data } = await getJson('/api/users/search?q=mi', auth);
    if (!res.ok || !Array.isArray(data)) fail('users/search', `${res.status} ${JSON.stringify(data)}`);
    else ok('users/search', `${data.length} hits`);
  }

  // --- Mutations (safe idempotency where possible) ---
  let discoveryProfiles = [];
  {
    const { res, data } = await getJson('/api/discovery', auth);
    if (res.ok && Array.isArray(data)) discoveryProfiles = data;
  }

  const targetPassId = discoveryProfiles[0] && discoveryProfiles[0].user_id;
  if (targetPassId) {
    const { res, data } = await postJson('/api/passes', { to_user_id: targetPassId }, auth);
    if (!res.ok || (!data.passed && !data.already)) fail('POST passes', `${res.status} ${JSON.stringify(data)}`);
    else ok('POST passes', 'to_user_id ' + targetPassId);
  } else {
    ok('POST passes', 'skipped (empty discovery)');
  }

  const { res: mRes, data: matches } = await getJson('/api/matches', auth);
  const matchUserId = mRes.ok && Array.isArray(matches) && matches[0] ? Number(matches[0].user_id) : null;

  if (matchUserId) {
    const { res, data } = await getJson('/api/messages/' + matchUserId, auth);
    if (!res.ok || !Array.isArray(data)) fail('GET messages/:id', `${res.status}`);
    else ok('GET messages/' + matchUserId, `${data.length} msgs`);

    const { res: pRes, data: pData } = await postJson(
      '/api/messages',
      {
        receiver_id: matchUserId,
        body: 'Smoke check ping ' + Math.random().toString(36).slice(2, 10),
      },
      auth
    );
    if (!pRes.ok) fail('POST messages', `${pRes.status} ${JSON.stringify(pData)}`);
    else ok('POST messages', 'to match ' + matchUserId);
  } else {
    ok('messages thread', 'skipped (no matches)');
  }

  const favTarget = discoveryProfiles.find((p) => p.user_id && Number(p.user_id) !== matchUserId)?.user_id || targetPassId;
  if (favTarget) {
    const { res, data } = await postJson('/api/favorites', { to_user_id: favTarget }, auth);
    if (!res.ok || (!data.favorited && !data.already)) fail('POST favorites', `${res.status} ${JSON.stringify(data)}`);
    else ok('POST favorites', 'to_user_id ' + favTarget);
  }

  {
    const { res, data } = await postJson('/api/checkout/complete', { plan_id: 'profile_boost' }, auth);
    if (!res.ok || !data.ok) fail('POST checkout/complete (mock)', `${res.status} ${JSON.stringify(data)}`);
    else ok('POST checkout/complete', 'profile_boost');
  }

  // Stripe session: optional — 503 when not configured
  {
    const { res, data } = await postJson('/api/checkout/create-session', { plan_id: 'premium_monthly' }, auth);
    if (res.status === 503 && data.error) ok('checkout/create-session', '503 (Stripe not configured — OK)');
    else if (res.ok && data.url) ok('checkout/create-session', 'session URL returned');
    else if (!res.ok) fail('checkout/create-session', `${res.status} ${JSON.stringify(data)}`);
    else ok('checkout/create-session', res.status);
  }

  if (failed) {
    process.exitCode = 1;
    console.error('\nSome checks failed.');
    return;
  }
  console.log('\nAll smoke checks passed.');
}

run();
