(function () {
  'use strict';

  const API_BASE = window.API_BASE || (typeof location !== 'undefined' && location.origin ? location.origin + '/api' : 'http://localhost:4000/api');

  function el(id) {
    return document.getElementById(id);
  }

  function getToken() {
    return localStorage.getItem('loveace_token');
  }

  function setToken(token) {
    if (token) localStorage.setItem('loveace_token', token);
    else localStorage.removeItem('loveace_token');
  }

  function authHeaders() {
    const t = getToken();
    return t ? { Authorization: 'Bearer ' + t } : {};
  }

  async function api(method, path, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json', ...authHeaders() } };
    if (body && (method === 'POST' || method === 'PATCH')) opts.body = JSON.stringify(body);
    let res;
    try {
      res = await fetch(API_BASE + path, opts);
    } catch (err) {
      const msg = (err.message || '').toLowerCase();
      if (msg.includes('fetch') || msg === 'networkerror') {
        throw new Error('Cannot reach server. Start the backend: cd backend && npm run dev');
      }
      throw err;
    }
    if (res.status === 204) return {};
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText || 'Request failed');
    return data;
  }

  const screens = document.querySelectorAll('.screen');
  const appShell = el('app-shell');
  const welcomeScreen = el('screen-welcome');
  let chatPollingInterval = null;

  function showScreen(screenId, options = {}) {
    screens.forEach(function (s) {
      s.classList.toggle('active', s.id === 'screen-' + screenId);
    });
    if (screenId !== 'chat' && chatPollingInterval) {
      clearInterval(chatPollingInterval);
      chatPollingInterval = null;
    }
    if (screenId !== 'discovery') {
      var discoverySection = el('screen-discovery');
      if (discoverySection) discoverySection.classList.remove('filters-open');
    }
    document.querySelectorAll('.bottom-nav-link').forEach(function (btn) {
      const screen = btn.getAttribute('data-screen');
      const tab = btn.getAttribute('data-tab');
      const isActive = screen === screenId && (!tab || options.tab === tab);
      btn.classList.toggle('active', isActive);
    });
    if (screenId === 'matches') {
      const tab = options.tab || 'matches';
      const matchesTitle = el('matches-title');
      document.querySelectorAll('.tab').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-tab') === tab);
      });
      if (matchesTitle) matchesTitle.textContent = tab === 'messages' ? 'Messages' : 'Matches';
      const matchesList = el('matches-list');
      const messagesContainer = el('messages-list-container');
      if (matchesList && messagesContainer) {
        const showMessages = tab === 'messages';
        matchesList.hidden = showMessages;
        messagesContainer.hidden = !showMessages;
        if (showMessages && typeof loadConversations === 'function') loadConversations();
      }
    }
    if (screenId === 'checkout' && typeof loadCheckoutPlans === 'function') loadCheckoutPlans(options.checkout || {});
    if (screenId === 'store' && typeof loadStore === 'function') loadStore();
    if (screenId === 'favorites' && typeof loadFavorites === 'function') loadFavorites();
    if (screenId === 'notifications' && typeof loadNotifications === 'function') loadNotifications();
    if (screenId === 'profile' && typeof loadProfileForm === 'function') loadProfileForm();
    if (screenId === 'reset') {
      var tokenInput = el('reset-token');
      var stored = sessionStorage.getItem(RESET_TOKEN_KEY);
      if (tokenInput && stored && !tokenInput.value) tokenInput.value = stored;
    }
    document.querySelectorAll('.app-topbar-link').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-screen') === screenId && (!b.getAttribute('data-tab') || options.tab === b.getAttribute('data-tab')));
    });
    document.querySelectorAll('.sidebar-link').forEach(function (b) {
      var s = b.getAttribute('data-screen');
      var t = b.getAttribute('data-tab');
      b.classList.toggle('active', s === screenId && (!t || options.tab === t));
    });
  }

  function setLoggedIn(loggedIn) {
    if (loggedIn) {
      if (welcomeScreen) welcomeScreen.classList.remove('active');
      if (appShell) appShell.hidden = false;
      var modalMatch = el('modal-match');
      if (modalMatch) modalMatch.hidden = true;
      showScreen('discovery');
      if (typeof loadDiscovery === 'function') loadDiscovery();
      if (typeof loadMatches === 'function') loadMatches();
      if (typeof loadNotifications === 'function') loadNotifications();
      api('GET', '/users/me').then(function (d) {
        var nameEl = el('topbar-user-name');
        if (nameEl && d.user) nameEl.textContent = d.user.name || d.profile?.display_name || 'You';
      }).catch(function () {});
    } else {
      if (appShell) appShell.hidden = true;
      if (welcomeScreen) welcomeScreen.classList.add('active');
      setToken(null);
    }
  }

  function showAuthError(id, msg) {
    const e = el(id);
    if (e) {
      e.textContent = msg || '';
      e.hidden = !msg;
    }
  }

  function avatarBgStyle(photoUrl, fallback) {
    if (photoUrl) return ' style="background-image:url(\'' + String(photoUrl).replace(/'/g, '%27') + '\');background-size:cover;background-position:center;"';
    return fallback ? ' style="' + fallback + '"' : '';
  }

  // ----- Global search modal -----
  var searchDebounce = null;
  function openSearchModal() {
    var modal = el('modal-search');
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    var input = el('search-input');
    var results = el('search-results');
    if (results) results.innerHTML = '<p class="store-empty">Type at least 2 characters.</p>';
    if (input) {
      input.value = '';
      input.focus();
    }
  }

  function closeSearchModal() {
    var modal = el('modal-search');
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (searchDebounce) clearTimeout(searchDebounce);
  }

  // ----- Discovery info modal -----
  function openDiscoveryInfo() {
    var modal = el('modal-discovery-info');
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeDiscoveryInfo() {
    var modal = el('modal-discovery-info');
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  if (el('btn-discovery-info')) el('btn-discovery-info').addEventListener('click', openDiscoveryInfo);
  if (el('btn-discovery-info-close')) el('btn-discovery-info-close').addEventListener('click', closeDiscoveryInfo);
  if (el('btn-discovery-info-ok')) el('btn-discovery-info-ok').addEventListener('click', closeDiscoveryInfo);
  if (el('discovery-info-backdrop')) el('discovery-info-backdrop').addEventListener('click', closeDiscoveryInfo);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && el('modal-discovery-info') && !el('modal-discovery-info').hidden) closeDiscoveryInfo();
  });
  if (el('btn-open-search')) el('btn-open-search').addEventListener('click', openSearchModal);
  if (el('btn-search-close')) el('btn-search-close').addEventListener('click', closeSearchModal);
  if (el('search-backdrop')) el('search-backdrop').addEventListener('click', closeSearchModal);
  if (el('search-input')) {
    el('search-input').addEventListener('input', function () {
      var q = (el('search-input').value || '').trim();
      var out = el('search-results');
      if (!out) return;
      if (searchDebounce) clearTimeout(searchDebounce);
      if (q.length < 2) {
        out.innerHTML = '<p class="store-empty">Type at least 2 characters.</p>';
        return;
      }
      searchDebounce = setTimeout(async function () {
        try {
          var list = await api('GET', '/users/search?q=' + encodeURIComponent(q));
          if (!list || !list.length) {
            out.innerHTML = '<p class="store-empty">No players found.</p>';
            return;
          }
          out.innerHTML = list.map(function (p) {
            var meta = [p.usta_level, p.location].filter(Boolean).join(' • ');
            var avatarStyle = avatarBgStyle(p.photo_url, 'background:linear-gradient(145deg,var(--green-light),var(--green));');
            return (
              '<button type="button" class="message-item search-result-item" data-user-id="' + p.user_id + '" data-name="' + escapeHtml((p.display_name || 'Player') + (p.age != null ? ', ' + p.age : '')) + '" data-photo-url=\'' + String(p.photo_url || '').replace(/'/g, '&#39;') + '\'>' +
              '<div class="message-avatar"' + avatarStyle + '></div>' +
              '<div class="message-info"><strong>' + escapeHtml((p.display_name || 'Player') + (p.age != null ? ', ' + p.age : '')) + '</strong>' +
              '<span class="preview">' + escapeHtml(meta || 'Tap to open chat') + '</span></div></button>'
            );
          }).join('');
        } catch (err) {
          var msg = (err && err.message) ? err.message : 'Search failed.';
          if (String(msg).toLowerCase().includes('not found')) {
            msg = 'Search API not available. Restart backend (cd backend && npm run dev).';
          }
          out.innerHTML = '<p class="form-error">' + escapeHtml(msg) + '</p>';
        }
      }, 220);
    });
  }
  if (el('search-results')) {
    el('search-results').addEventListener('click', function (e) {
      var btn = e.target.closest('.search-result-item');
      if (!btn) return;
      var uid = parseInt(btn.getAttribute('data-user-id'), 10);
      var name = btn.getAttribute('data-name');
      var photoUrl = btn.getAttribute('data-photo-url') || '';
      if (!uid) return;
      closeSearchModal();
      startChatWithMatch(uid, name, photoUrl);
    });
  }

  // ----- Welcome -----
  function openAuthModal(mode) {
    var modal = el('modal-auth');
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    switchAuthTab(mode === 'signup' ? 'signup' : 'login');
  }

  function closeAuthModal() {
    var modal = el('modal-auth');
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    showAuthError('login-modal-error', '');
    showAuthError('signup-modal-error', '');
    var devWrap = el('auth-verify-dev-wrap');
    if (devWrap) devWrap.hidden = true;
  }

  // ----- Dev email verification (when SMTP is not configured) -----
  const VERIFY_TOKEN_KEY = 'loveace_verify_token';
  async function verifyEmailDevNow() {
    const token = sessionStorage.getItem(VERIFY_TOKEN_KEY);
    if (!token) return;
    try {
      await api('GET', '/auth/verify-email?token=' + encodeURIComponent(token));
      sessionStorage.removeItem(VERIFY_TOKEN_KEY);
      var devWrap = el('auth-verify-dev-wrap');
      if (devWrap) devWrap.hidden = true;
      // After verification, direct user to sign in.
      switchAuthTab('login');
      showAuthError('login-modal-error', 'Email verified. Please sign in.');
      showAuthError('signup-modal-error', '');
    } catch (err) {
      showAuthError('login-modal-error', err.message || 'Verification failed');
    }
  }

  if (el('btn-verify-email-dev')) {
    el('btn-verify-email-dev').addEventListener('click', function () { verifyEmailDevNow(); });
  }

  if (el('btn-verify-email-dev-screen')) {
    el('btn-verify-email-dev-screen').addEventListener('click', async function () {
      const token = sessionStorage.getItem(VERIFY_TOKEN_KEY);
      if (!token) return;
      try {
        await api('GET', '/auth/verify-email?token=' + encodeURIComponent(token));
        sessionStorage.removeItem(VERIFY_TOKEN_KEY);
        var devWrap = el('signup-verify-dev-wrap');
        if (devWrap) devWrap.hidden = true;
        showScreen('login');
        showAuthError('login-error', 'Email verified. Please sign in.');
      } catch (err) {
        showAuthError('signup-error', err.message || 'Verification failed');
      }
    });
  }

  function switchAuthTab(tab) {
    var isSignup = tab === 'signup';
    if (el('auth-tab-login')) el('auth-tab-login').classList.toggle('active', !isSignup);
    if (el('auth-tab-signup')) el('auth-tab-signup').classList.toggle('active', isSignup);
    if (el('auth-pane-login')) el('auth-pane-login').hidden = isSignup;
    if (el('auth-pane-signup')) el('auth-pane-signup').hidden = !isSignup;
  }

  if (el('btn-auth-close')) el('btn-auth-close').addEventListener('click', closeAuthModal);
  if (el('auth-modal-backdrop')) el('auth-modal-backdrop').addEventListener('click', closeAuthModal);
  if (el('auth-tab-login')) el('auth-tab-login').addEventListener('click', function () { switchAuthTab('login'); });
  if (el('auth-tab-signup')) el('auth-tab-signup').addEventListener('click', function () { switchAuthTab('signup'); });
  if (el('btn-forgot-password-modal')) {
    el('btn-forgot-password-modal').addEventListener('click', function () {
      closeAuthModal();
      showAuthError('forgot-error', '');
      if (el('form-forgot')) el('form-forgot').hidden = false;
      if (el('forgot-success')) el('forgot-success').hidden = true;
      showScreen('forgot');
    });
  }

  if (el('btn-welcome-signup')) el('btn-welcome-signup').addEventListener('click', function () { openAuthModal('signup'); });
  if (el('btn-welcome-signup-hero')) el('btn-welcome-signup-hero').addEventListener('click', function () { openAuthModal('signup'); });
  if (el('btn-welcome-signup-bottom')) el('btn-welcome-signup-bottom').addEventListener('click', function () { openAuthModal('signup'); });
  if (el('btn-welcome-login')) el('btn-welcome-login').addEventListener('click', function () { openAuthModal('login'); });
  if (el('btn-welcome-login-signup')) el('btn-welcome-login-signup').addEventListener('click', function () { openAuthModal('login'); });
  if (el('btn-welcome-login-card')) el('btn-welcome-login-card').addEventListener('click', function () { openAuthModal('login'); });
  if (el('btn-landing-continue')) {
    el('btn-landing-continue').addEventListener('click', function () {
      if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
      setLoggedIn(true);
    });
  }

  if (el('landing-email-form')) {
    el('landing-email-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (e.target.email && e.target.email.value || '').trim();
      if (email && el('form-signup') && el('form-signup').querySelector('[name="email"]')) {
        el('form-signup').querySelector('[name="email"]').value = email;
      }
      openAuthModal('signup');
    });
  }

  if (el('form-login-modal')) {
    el('form-login-modal').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthError('login-modal-error', '');
      var form = e.target;
      try {
        var data = await api('POST', '/auth/login', {
          email: (form.email && form.email.value || '').trim(),
          password: form.password && form.password.value
        });
        setToken(data.token);
        closeAuthModal();
        setLoggedIn(true);
      } catch (err) {
        showAuthError('login-modal-error', err.message || 'Login failed');
      }
    });
  }

  if (el('form-signup-modal')) {
    el('form-signup-modal').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthError('signup-modal-error', '');
      var form = e.target;
      var payload = {
        name: (form.name && form.name.value || '').trim(),
        email: (form.email && form.email.value || '').trim(),
        password: form.password && form.password.value,
        age: form.age && form.age.value ? parseInt(form.age.value, 10) : undefined,
        gender: form.gender && form.gender.value || undefined
      };
      if (!payload.name || !payload.email || !payload.password) {
        showAuthError('signup-modal-error', 'Please fill in name, email, and password.');
        return;
      }
      if (payload.password.length < 8) {
        showAuthError('signup-modal-error', 'Password must be at least 8 characters.');
        return;
      }
      try {
        var data = await api('POST', '/auth/signup', payload);
        if (data && data.requires_verification) {
          showAuthError('signup-modal-error', data.message || 'Please verify your email to continue.');
          if (data.verificationToken) {
            sessionStorage.setItem('loveace_verify_token', data.verificationToken);
            var devWrap = el('auth-verify-dev-wrap');
            if (devWrap) devWrap.hidden = false;
          }
          return;
        }
        setToken(data.token);
        try {
          await api('PATCH', '/users/me/profile', {
            location: (form.location && form.location.value || '').trim() || undefined,
            usta_level: (form.usta_level && form.usta_level.value || '').trim() || undefined
          });
        } catch (_) {}
        closeAuthModal();
        setLoggedIn(true);
      } catch (err) {
        showAuthError('signup-modal-error', err.message || 'Sign up failed');
      }
    });
  }

  document.querySelectorAll('.header-back').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const goto = btn.getAttribute('data-goto');
      if (goto) showScreen(goto);
    });
  });

  // ----- Login -----
  if (el('form-login')) {
    el('form-login').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthError('login-error', '');
      const form = e.target;
      try {
        const data = await api('POST', '/auth/login', { email: (form.email && form.email.value || '').trim(), password: form.password && form.password.value });
        setToken(data.token);
        setLoggedIn(true);
      } catch (err) {
        showAuthError('login-error', err.message || 'Login failed');
      }
    });
  }

  // ----- Forgot / Reset password -----
  const RESET_TOKEN_KEY = 'loveace_reset_token';
  if (el('btn-forgot-password')) {
    el('btn-forgot-password').addEventListener('click', function () {
      sessionStorage.removeItem(RESET_TOKEN_KEY);
      if (el('form-forgot')) el('form-forgot').hidden = false;
      if (el('forgot-success')) el('forgot-success').hidden = true;
      showAuthError('forgot-error', '');
      showScreen('forgot');
    });
  }
  if (el('form-forgot')) {
    el('form-forgot').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthError('forgot-error', '');
      const email = (e.target.email && e.target.email.value || '').trim();
      if (!email) { showAuthError('forgot-error', 'Please enter your email.'); return; }
      try {
        const data = await api('POST', '/auth/forgot-password', { email });
        if (data.resetToken) sessionStorage.setItem(RESET_TOKEN_KEY, data.resetToken);
        if (el('form-forgot')) el('form-forgot').hidden = true;
        const successEl = el('forgot-success');
        if (successEl) {
          successEl.hidden = false;
          const devHint = successEl.querySelector('.form-dev-hint');
          const resetBtn = el('btn-go-to-reset');
          if (devHint) devHint.hidden = !data.resetToken;
          if (resetBtn) resetBtn.hidden = !data.resetToken;
        }
      } catch (err) {
        showAuthError('forgot-error', err.message || 'Something went wrong.');
      }
    });
  }
  if (el('btn-go-to-reset')) {
    el('btn-go-to-reset').addEventListener('click', function () {
      const token = sessionStorage.getItem(RESET_TOKEN_KEY);
      const tokenInput = el('reset-token');
      if (tokenInput && token) tokenInput.value = token;
      showAuthError('reset-error', '');
      if (el('reset-success')) el('reset-success').hidden = true;
      if (el('form-reset')) el('form-reset').hidden = false;
      showScreen('reset');
    });
  }
  if (el('btn-reset-request-new')) {
    el('btn-reset-request-new').addEventListener('click', function () {
      showAuthError('reset-error', '');
      if (el('reset-request-link')) el('reset-request-link').hidden = true;
      showScreen('forgot');
    });
  }
  if (el('form-reset')) {
    el('form-reset').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthError('reset-error', '');
      if (el('reset-request-link')) el('reset-request-link').hidden = true;
      const form = e.target;
      const token = (form.token && form.token.value || '').trim();
      const password = form.password && form.password.value;
      const confirm = form.password_confirm && form.password_confirm.value;
      if (!token) {
        showAuthError('reset-error', 'No reset link. Request a new one below, or use the link from your email.');
        if (el('reset-request-link')) el('reset-request-link').hidden = false;
        return;
      }
      if (password !== confirm) { showAuthError('reset-error', 'Passwords do not match.'); return; }
      if (!password || password.length < 8) { showAuthError('reset-error', 'Password must be at least 8 characters.'); return; }
      try {
        await api('POST', '/auth/reset-password', { token, password });
        sessionStorage.removeItem(RESET_TOKEN_KEY);
        if (el('reset-success')) el('reset-success').hidden = false;
        form.hidden = true;
        setTimeout(function () {
          showScreen('login');
          form.hidden = false;
          if (el('reset-success')) el('reset-success').hidden = true;
        }, 2000);
      } catch (err) {
        showAuthError('reset-error', err.message || 'Reset failed.');
      }
    });
  }

  // ----- Signup -----
  if (el('form-signup')) {
    el('form-signup').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthError('signup-error', '');
      const form = e.target;
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Signing up…'; }
      const payload = {
        name: (form.name && form.name.value || '').trim(),
        email: (form.email && form.email.value || '').trim(),
        password: form.password && form.password.value,
        age: form.age && form.age.value ? parseInt(form.age.value, 10) : undefined,
        gender: form.gender && form.gender.value || undefined,
      };
      if (!payload.name || !payload.email || !payload.password) {
        showAuthError('signup-error', 'Please fill in name, email, and password.');
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Sign Up'; }
        return;
      }
      if (payload.password.length < 8) {
        showAuthError('signup-error', 'Password must be at least 8 characters.');
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Sign Up'; }
        return;
      }
      try {
        const data = await api('POST', '/auth/signup', payload);
        if (data && data.requires_verification) {
          showAuthError('signup-error', data.message || 'Please verify your email to continue.');
          if (data.verificationToken) {
            sessionStorage.setItem(VERIFY_TOKEN_KEY, data.verificationToken);
            var devWrap = el('signup-verify-dev-wrap');
            if (devWrap) devWrap.hidden = false;
          }
          return;
        }
        setToken(data.token);
        try {
          await api('PATCH', '/users/me/profile', {
            location: (form.location && form.location.value || '').trim() || undefined,
            usta_level: (form.usta_level && form.usta_level.value || '').trim() || undefined,
          });
        } catch (_) {}
        setLoggedIn(true);
      } catch (err) {
        showAuthError('signup-error', err.message || 'Sign up failed');
      }
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Sign Up'; }
    });
  }

  // ----- Discovery -----
  let discoveryStack = [];
  let currentDiscoveryIndex = 0;

  async function loadDiscovery() {
    try {
      const qParts = [];
      qParts.push('limit=50');

      // Optional filters from discovery UI
      const ageSelect = el('filter-age');
      if (ageSelect && ageSelect.value) {
        const ageText = String(ageSelect.value);
        const rangeMatch = ageText.match(/(\d+)\s*-\s*(\d+)/i);
        const plusMatch = ageText.match(/(\d+)\s*\+/i);
        if (rangeMatch) {
          qParts.push('age_min=' + encodeURIComponent(rangeMatch[1]));
          qParts.push('age_max=' + encodeURIComponent(rangeMatch[2]));
        } else if (plusMatch) {
          qParts.push('age_min=' + encodeURIComponent(plusMatch[1]));
        }
      }

      const locSelect = el('filter-location');
      if (locSelect && locSelect.value && !String(locSelect.value).toLowerCase().includes('all')) {
        // Options are like "Los Angeles" / "NYC"
        qParts.push('location=' + encodeURIComponent(String(locSelect.value)));
      }

      // Optional: explicit USTA select in discovery filters
      const ustaSelect = el('filter-usta');
      const ustaText = ustaSelect ? String(ustaSelect.value || '') : '';
      const ustaMatch = ustaText.match(/(\d+(?:\.\d+)?)/);
      if (ustaMatch) {
        qParts.push('level=' + encodeURIComponent(ustaMatch[1]));
      }

      // Fallback: level from "Find" screen range slider
      const levelEl = el('find-level');
      const level = levelEl ? levelEl.value : '';
      if (!ustaMatch && level) qParts.push('level=' + encodeURIComponent(level));

      const url = '/discovery?' + qParts.join('&');
      discoveryStack = await api('GET', url);
      currentDiscoveryIndex = 0;
      renderDiscoveryCard();
    } catch (err) {
      discoveryStack = [];
      renderDiscoveryCard();
    }
  }

  function renderDiscoveryGrid() {
    const grid = el('discovery-grid');
    const emptyEl = el('discovery-empty');
    if (!grid) return;
    if (!discoveryStack.length) {
      grid.innerHTML = '';
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;
    grid.innerHTML = discoveryStack.map(function (profile) {
      const name = profile.display_name || profile.name || 'Player';
      const age = profile.age != null ? profile.age : '';
      const location = profile.location || '—';
      const badge = profile.usta_level ? '<span class="browse-card-badge">' + escapeHtml(String(profile.usta_level).slice(0, 12)) + '</span>' : '';
      const photoStyle = profile.photo_url
        ? 'background-image:url(\'' + String(profile.photo_url).replace(/'/g, '%27') + '\');background-position:center;background-size:cover;'
        : '';
      const nameHtml = '<span class="browse-card-name-text">' + escapeHtml(name) + '</span>' + (age ? ' <span class="browse-card-age">' + escapeHtml(String(age)) + '</span>' : '');
      return (
        '<div class="browse-card-item" data-user-id="' + profile.user_id + '" data-profile=\'' + JSON.stringify({ user_id: profile.user_id, display_name: name, name: profile.name, photo_url: profile.photo_url }).replace(/'/g, '&#39;') + '\'>' +
        badge +
        '<div class="browse-card-photo" style="' + photoStyle + '"></div>' +
        '<div class="browse-card-body">' +
        '<p class="browse-card-name">' + nameHtml + '</p>' +
        '<p class="browse-card-location">' + escapeHtml(location) + '</p>' +
        '<div class="browse-card-actions">' +
        '<button type="button" class="btn-like-card" aria-label="Like">♥ Like</button>' +
        '<button type="button" class="btn-match-card" aria-label="Match">🎾 Match</button>' +
        '</div></div></div>'
      );
    }).join('');
  }

  var discoveryGridEl = el('discovery-grid');
  if (discoveryGridEl) {
    discoveryGridEl.addEventListener('click', async function (e) {
      var card = e.target.closest('.browse-card-item');
      if (!card) return;
      var userId = card.getAttribute('data-user-id');
      var profileJson = card.getAttribute('data-profile');
      if (!userId || !profileJson) return;
      var profile = {};
      try { profile = JSON.parse(profileJson); } catch (_) {}
      if (e.target.closest('.btn-like-card') || e.target.closest('.btn-match-card')) {
        e.preventDefault();
        try {
          var data = await api('POST', '/likes', { to_user_id: userId });
          if (data.matched) {
            showMatchModal(profile);
            loadMatches();
          }
          card.remove();
          if (discoveryGridEl && !discoveryGridEl.children.length && el('discovery-empty')) el('discovery-empty').hidden = false;
        } catch (_) {}
      }
    });
  }

  function renderDiscoveryCard() {
    const profile = discoveryStack[currentDiscoveryIndex];
    const card = el('discovery-card');
    const nameEl = el('discovery-name');
    const metaEl = el('discovery-meta');
    const photoEl = el('discovery-photo');
    const emptyEl = el('discovery-empty');
    const swipeWrap = el('discovery-swipe');
    if (!card) return;
    if (!profile) {
      if (card) card.hidden = true;
      if (swipeWrap) swipeWrap.hidden = true;
      if (nameEl) nameEl.textContent = '';
      if (metaEl) metaEl.textContent = '';
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (swipeWrap) swipeWrap.hidden = false;
    if (emptyEl) emptyEl.hidden = true;
    card.hidden = false;
    const name = profile.display_name || profile.name || 'Player';
    const age = profile.age != null ? profile.age : '';
    if (nameEl) {
      nameEl.innerHTML = '<span class="discovery-name-text">' + escapeHtml(name) + '</span>' +
        (age ? ' <span class="discovery-age">' + escapeHtml(String(age)) + '</span>' : '');
    }
    if (metaEl) {
      const levelHtml = profile.usta_level ? '<span class="discovery-level">' + escapeHtml(String(profile.usta_level)) + '</span>' : '';
      const locationHtml = profile.location ? '<span class="discovery-location">' + escapeHtml(String(profile.location)) + '</span>' : '';
      metaEl.innerHTML = levelHtml && locationHtml ? levelHtml + ' <span class="discovery-meta-sep">|</span> ' + locationHtml : (levelHtml || locationHtml || '—');
    }
    if (photoEl) {
      if (profile.photo_url) {
        photoEl.style.backgroundImage = 'url(\'' + String(profile.photo_url).replace(/'/g, '%27') + '\')';
        photoEl.style.backgroundPosition = 'center';
        photoEl.style.backgroundSize = 'cover';
      } else {
        photoEl.style.backgroundImage = 'linear-gradient(145deg, var(--green-light) 0%, var(--green) 100%)';
        photoEl.style.backgroundPosition = '';
        photoEl.style.backgroundSize = '';
      }
    }
  }

  if (el('btn-like')) {
    el('btn-like').addEventListener('click', async function () {
      const profile = discoveryStack[currentDiscoveryIndex];
      if (!profile) return;
      try {
        const data = await api('POST', '/likes', { to_user_id: profile.user_id });
        if (data.matched) {
          showMatchModal(profile);
          loadMatches();
        }
        currentDiscoveryIndex++;
        renderDiscoveryCard();
      } catch (e) {
        currentDiscoveryIndex++;
        renderDiscoveryCard();
      }
    });
  }
  if (el('btn-pass')) {
    el('btn-pass').addEventListener('click', async function () {
      const profile = discoveryStack[currentDiscoveryIndex];
      if (!profile) return;
      try {
        await api('POST', '/passes', { to_user_id: profile.user_id });
      } catch (_) {}
      currentDiscoveryIndex++;
      renderDiscoveryCard();
    });
  }

  let matchModalMatchedUser = null;
  function showMatchModal(profile) {
    matchModalMatchedUser = profile;
    const modal = el('modal-match');
    const namesEl = el('match-highlight-names');
    const photoEl = el('match-highlight-photo');
    if (namesEl) namesEl.textContent = (profile.display_name || profile.name) + ' & You';
    if (photoEl && profile.photo_url) {
      photoEl.style.backgroundImage = 'url(\'' + String(profile.photo_url).replace(/'/g, '%27') + '\')';
      photoEl.style.backgroundPosition = 'center';
      photoEl.style.backgroundSize = 'cover';
    }
    if (modal) modal.hidden = false;
  }

  if (el('btn-start-chat')) {
    el('btn-start-chat').addEventListener('click', function () {
      if (el('modal-match')) el('modal-match').hidden = true;
      if (matchModalMatchedUser) {
        startChatWithMatch(
          matchModalMatchedUser.user_id,
          matchModalMatchedUser.display_name || matchModalMatchedUser.name || 'Match',
          matchModalMatchedUser.photo_url || ''
        );
        matchModalMatchedUser = null;
      }
    });
  }
  if (el('modal-match')) {
    el('modal-match').addEventListener('click', function (e) {
      if (e.target === this) this.hidden = true;
    });
  }

  // ----- Find / filters -----
  const findLevel = el('find-level');
  const findLevelValue = el('find-level-value');
  if (findLevel && findLevelValue) {
    findLevel.addEventListener('input', function () { findLevelValue.textContent = findLevel.value; });
  }
  if (el('btn-filters-burger') && el('screen-discovery')) {
    const discoverySection = el('screen-discovery');
    const burgerBtn = el('btn-filters-burger');
    const burgerTextEl = burgerBtn.querySelector('.filters-burger-text');
    const closedLabel = burgerBtn.getAttribute('data-closed-label') || 'Filters';
    const openLabel = burgerBtn.getAttribute('data-open-label') || 'Apply Filters';

    function syncBurgerLabel() {
      const isOpen = discoverySection.classList.contains('filters-open');
      burgerBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (burgerTextEl) burgerTextEl.textContent = isOpen ? openLabel : closedLabel;
    }

    syncBurgerLabel();

    burgerBtn.addEventListener('click', function () {
      const isOpen = discoverySection.classList.contains('filters-open');
      if (isOpen) {
        discoverySection.classList.remove('filters-open');
        syncBurgerLabel();
        showScreen('discovery');
        loadDiscovery();
      } else {
        discoverySection.classList.add('filters-open');
        syncBurgerLabel();
      }
    });
  }
  if (el('btn-apply-filters-find')) {
    el('btn-apply-filters-find').addEventListener('click', function () {
      showScreen('discovery');
      loadDiscovery();
    });
  }
  document.querySelectorAll('.app-topbar-link, .sidebar-link').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var screen = btn.getAttribute('data-screen');
      var tab = btn.getAttribute('data-tab');
      if (screen) showScreen(screen, tab ? { tab: tab } : {});
    });
  });
  if (el('nav-messages-top')) {
    el('nav-messages-top').addEventListener('click', function () { showScreen('matches', { tab: 'messages' }); });
  }
  if (el('btn-open-notifications')) {
    el('btn-open-notifications').addEventListener('click', function () {
      showScreen('notifications');
    });
  }

  // ----- Checkout -----
  var selectedPlanId = null;
  var stripeCheckoutEnabled = false;

  function setCheckoutSuccessCopy(planId) {
    var titleEl = el('checkout-success-title');
    var detailEl = el('checkout-success-detail');
    if (planId === 'profile_boost') {
      if (titleEl) titleEl.textContent = 'Boost is active';
      if (detailEl) detailEl.textContent = 'Your profile is prioritized in Discover for the next 24 hours.';
    } else if (planId === 'premium_yearly' || planId === 'premium_monthly') {
      if (titleEl) titleEl.textContent = 'Welcome to Premium';
      if (detailEl) detailEl.textContent = 'Your plan is saved. Enjoy full Premium access in the app.';
    } else {
      if (titleEl) titleEl.textContent = 'You’re all set';
      if (detailEl) detailEl.textContent = 'Thank you for your purchase.';
    }
  }

  async function loadCheckoutPlans(opts) {
    opts = opts || {};
    var wrap = el('checkout-form-wrap');
    var success = el('checkout-success');
    var stripeBtn = el('checkout-stripe-btn');
    var mockWrap = el('checkout-mock-wrap');
    var payHint = el('checkout-pay-hint');
    var modeNote = el('checkout-mode-note');
    var selSummary = el('checkout-selected-label');
    if (wrap) wrap.hidden = true;
    if (success) success.hidden = true;
    if (selSummary) { selSummary.hidden = true; selSummary.textContent = ''; }
    selectedPlanId = null;
    var container = el('checkout-plans');
    if (!container) return;
    try {
      var data = await api('GET', '/checkout/plans');
      stripeCheckoutEnabled = !!data.stripe_enabled;
      if (modeNote) {
        if (!data.stripe_enabled) {
          modeNote.hidden = false;
          if (!data.stripe_secret_configured && !data.frontend_url_configured) {
            modeNote.textContent = 'Stripe checkout is off: set STRIPE_SECRET_KEY and FRONTEND_URL in backend .env. Use Complete purchase below for a free demo.';
          } else if (!data.stripe_secret_configured) {
            modeNote.textContent = 'Add STRIPE_SECRET_KEY to enable Pay with Stripe. Until then, use Complete purchase for demo.';
          } else {
            modeNote.textContent = 'Set FRONTEND_URL in .env (your live app URL) so Stripe can return after payment. Until then, use Complete purchase for demo.';
          }
        } else {
          modeNote.hidden = true;
        }
      }
      var plans = data.plans || [];
      var order = { premium_yearly: 0, premium_monthly: 1, profile_boost: 2 };
      plans.sort(function (a, b) {
        var ia = order[a.id] != null ? order[a.id] : 99;
        var ib = order[b.id] != null ? order[b.id] : 99;
        return ia - ib;
      });
      container.innerHTML = plans.map(function (p) {
        var raw = p.price_cents != null ? p.price_cents : p.price;
        var price = Number(raw) || 0;
        var label;
        if (price === 0) label = 'Free';
        else if (p.period === 'year') label = (price / 100).toFixed(2) + '/year';
        else if (p.period === 'month') label = (price / 100).toFixed(2) + '/mo';
        else label = (price / 100).toFixed(2) + ' once';
        var pid = p.id || p.plan_id;
        var featClass = p.id === 'premium_yearly' ? ' checkout-plan--featured' : '';
        var tagHtml = '';
        if (p.id === 'premium_yearly') tagHtml = '<span class="checkout-plan-tag">Best value</span>';
        else if (p.id === 'profile_boost') tagHtml = '<span class="checkout-plan-tag checkout-plan-tag--boost">One-time</span>';
        var planName = escapeHtml(p.name || pid);
        return (
          '<button type="button" class="checkout-plan' + featClass + '" data-plan-id="' + escapeHtml(pid) + '" data-plan-name="' + planName + '" data-price="' + (price || 0) + '">' +
          tagHtml +
          '<span class="checkout-plan-row">' +
          '<span class="checkout-plan-name">' + planName + '</span>' +
          '<span class="checkout-plan-price">$' + label + '</span></span></button>'
        );
      }).join('');
      container.querySelectorAll('.checkout-plan').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var errEl = el('checkout-error');
          if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
          container.querySelectorAll('.checkout-plan').forEach(function (b) { b.classList.remove('selected'); });
          btn.classList.add('selected');
          selectedPlanId = btn.getAttribute('data-plan-id');
          if (selSummary) {
            selSummary.hidden = false;
            selSummary.textContent = 'Selected: ' + (btn.getAttribute('data-plan-name') || selectedPlanId);
          }
          if (wrap) wrap.hidden = false;
          if (stripeBtn) stripeBtn.hidden = !stripeCheckoutEnabled;
          if (mockWrap) mockWrap.hidden = stripeCheckoutEnabled;
          if (payHint) {
            payHint.hidden = !stripeCheckoutEnabled;
            payHint.textContent = stripeCheckoutEnabled
              ? 'You will be redirected to Stripe to pay securely.'
              : 'Complete purchase below records your plan in the app (demo — no card charge).';
          }
        });
      });
      if (opts.preselectPlanId) {
        var preBtn = container.querySelector('.checkout-plan[data-plan-id="' + opts.preselectPlanId + '"]');
        if (preBtn) preBtn.click();
      }
    } catch (_) {
      container.innerHTML = '<p class="form-error">Could not load plans.</p>';
    }
  }

  if (el('checkout-stripe-btn')) {
    el('checkout-stripe-btn').addEventListener('click', async function () {
      var errEl = el('checkout-error');
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
      if (!selectedPlanId) {
        if (errEl) { errEl.textContent = 'Please select a plan.'; errEl.hidden = false; }
        return;
      }
      var btn = el('checkout-stripe-btn');
      if (btn) { btn.disabled = true; btn.textContent = 'Redirecting…'; }
      try {
        var data = await api('POST', '/checkout/create-session', { plan_id: selectedPlanId });
        if (data.url) window.location.href = data.url;
        else if (errEl) { errEl.textContent = 'No payment link received.'; errEl.hidden = false; }
      } catch (err) {
        if (errEl) { errEl.textContent = err.message || 'Could not start checkout.'; errEl.hidden = false; }
      }
      if (btn) { btn.disabled = false; btn.textContent = 'Pay with Stripe'; }
    });
  }

  if (el('form-checkout')) {
    el('form-checkout').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errEl = el('checkout-error');
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
      if (!selectedPlanId) {
        if (errEl) { errEl.textContent = 'Please select a plan.'; errEl.hidden = false; }
        return;
      }
      var submitBtn = el('checkout-submit');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Processing…'; }
      try {
        var done = await api('POST', '/checkout/complete', { plan_id: selectedPlanId });
        var pid = (done && done.subscription && done.subscription.plan_id) || selectedPlanId;
        setCheckoutSuccessCopy(pid);
        if (el('checkout-form-wrap')) el('checkout-form-wrap').hidden = true;
        if (el('checkout-plans')) el('checkout-plans').innerHTML = '';
        if (el('checkout-success')) el('checkout-success').hidden = false;
      } catch (err) {
        if (errEl) { errEl.textContent = err.message || 'Checkout failed.'; errEl.hidden = false; }
      }
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Complete checkout (no payment)'; }
    });
  }
  if (el('checkout-done')) {
    el('checkout-done').addEventListener('click', function () {
      if (el('checkout-success')) el('checkout-success').hidden = true;
      showScreen('discovery');
    });
  }

  if (el('btn-sidebar-boost')) {
    el('btn-sidebar-boost').addEventListener('click', function () {
      var planId = el('btn-sidebar-boost').getAttribute('data-boost-plan') || 'profile_boost';
      showScreen('checkout', { checkout: { preselectPlanId: planId } });
    });
  }

  // ----- Store -----
  var STORE_CART_KEY = 'loveace_store_cart_v1';
  var storeMerchCache = [];
  var storeListingsCache = [];
  var storeStripeEnabled = false;

  function formatStorePrice(cents) {
    return '$' + (Number(cents) / 100).toFixed(2);
  }

  function loadStoreCart() {
    try {
      var raw = sessionStorage.getItem(STORE_CART_KEY);
      var c = raw ? JSON.parse(raw) : null;
      if (!c || typeof c !== 'object') return { merch: {}, listings: [] };
      if (!c.merch || typeof c.merch !== 'object') c.merch = {};
      if (!Array.isArray(c.listings)) c.listings = [];
      return c;
    } catch (_) {
      return { merch: {}, listings: [] };
    }
  }

  function saveStoreCart(c) {
    sessionStorage.setItem(STORE_CART_KEY, JSON.stringify(c));
    updateStoreCartBadge();
    renderStoreCartModal();
  }

  function updateStoreCartBadge() {
    var c = loadStoreCart();
    var n = 0;
    Object.keys(c.merch).forEach(function (id) { n += Number(c.merch[id]) || 0; });
    n += c.listings.length;
    var badge = el('store-cart-count');
    if (badge) badge.textContent = String(n);
  }

  function merchBg(url) {
    if (!url) return 'background:linear-gradient(145deg,rgba(180,242,48,0.25),rgba(125,211,252,0.2));';
    return 'background-image:url(\'' + String(url).replace(/'/g, '%27') + '\');background-size:cover;background-position:center;';
  }

  function renderStoreMerchGrid() {
    var grid = el('store-merch-grid');
    if (!grid) return;
    if (!storeMerchCache.length) {
      grid.innerHTML = '<p class="store-empty">No products yet.</p>';
      return;
    }
    grid.innerHTML = storeMerchCache.map(function (item) {
      return (
        '<article class="store-card">' +
        '<div class="store-card-photo" style="' + merchBg(item.image_url) + '"></div>' +
        '<div class="store-card-body">' +
        '<h3 class="store-card-title">' + escapeHtml(item.title) + '</h3>' +
        '<p class="store-card-desc">' + escapeHtml(String(item.description || '').slice(0, 140)) + '</p>' +
        '<div class="store-card-row">' +
        '<span class="store-card-price">' + formatStorePrice(item.price_cents) + '</span>' +
        '<button type="button" class="btn btn-primary store-add-merch" data-merch-id="' + item.id + '">Add to cart</button>' +
        '</div></div></article>'
      );
    }).join('');
  }

  function renderStoreMarketGrid() {
    var grid = el('store-market-grid');
    if (!grid) return;
    if (!storeListingsCache.length) {
      grid.innerHTML = '<p class="store-empty">No listings yet. Premium members can sell gear in “Sell yours”.</p>';
      return;
    }
    grid.innerHTML = storeListingsCache.map(function (l) {
      return (
        '<article class="store-card store-card-market" data-listing-id="' + l.id + '">' +
        '<div class="store-card-photo" style="' + merchBg(l.image_url) + '"></div>' +
        '<div class="store-card-body">' +
        '<h3 class="store-card-title">' + escapeHtml(l.title) + '</h3>' +
        '<p class="store-card-seller">Sold by ' + escapeHtml(l.seller_name || 'Member') + '</p>' +
        '<p class="store-card-condition">' + escapeHtml(l.condition) + '</p>' +
        '<p class="store-card-desc">' + escapeHtml(String(l.description || '').slice(0, 120)) + '</p>' +
        '<div class="store-card-row">' +
        '<span class="store-card-price">' + formatStorePrice(l.price_cents) + '</span>' +
        '<button type="button" class="btn btn-outline store-add-listing" data-listing-id="' + l.id + '">Add to cart</button>' +
        '</div></div></article>'
      );
    }).join('');
  }

  function switchStoreTab(name) {
    document.querySelectorAll('.store-tab').forEach(function (t) {
      var on = t.getAttribute('data-store-tab') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['merch', 'market', 'sell'].forEach(function (p) {
      var panel = el('store-panel-' + p);
      if (panel) {
        var show = p === name;
        panel.hidden = !show;
        panel.classList.toggle('active', show);
      }
    });
  }

  function renderStoreCartModal() {
    var linesEl = el('store-cart-lines');
    var totalEl = el('store-cart-total');
    if (!linesEl) return;
    var c = loadStoreCart();
    var lines = [];
    var total = 0;
    Object.keys(c.merch).forEach(function (id) {
      var qty = Number(c.merch[id]) || 0;
      if (qty < 1) return;
      var m = storeMerchCache.find(function (x) { return String(x.id) === String(id); });
      if (!m) return;
      var sub = m.price_cents * qty;
      total += m.price_cents * qty;
      lines.push({
        html:
          '<div class="store-cart-line">' +
          '<div><strong>' + escapeHtml(m.title) + '</strong><span class="store-cart-meta">Merch × ' + qty + '</span></div>' +
          '<div class="store-cart-line-right">' +
          '<span>' + formatStorePrice(sub) + '</span>' +
          '<button type="button" class="btn-link store-remove-merch" data-merch-id="' + m.id + '">Remove</button></div></div>',
      });
    });
    c.listings.forEach(function (lid) {
      var l = storeListingsCache.find(function (x) { return Number(x.id) === Number(lid); });
      if (!l) return;
      total += l.price_cents;
      lines.push({
        html:
          '<div class="store-cart-line">' +
          '<div><strong>' + escapeHtml(l.title) + '</strong><span class="store-cart-meta">Pre-loved · ' + escapeHtml(l.seller_name || '') + '</span></div>' +
          '<div class="store-cart-line-right">' +
          '<span>' + formatStorePrice(l.price_cents) + '</span>' +
          '<button type="button" class="btn-link store-remove-listing" data-listing-id="' + l.id + '">Remove</button></div></div>',
      });
    });
    linesEl.innerHTML = lines.length ? lines.map(function (x) { return x.html; }).join('') : '<p class="store-empty">Your cart is empty.</p>';
    if (totalEl) totalEl.textContent = formatStorePrice(total);
  }

  async function loadStore() {
    updateStoreCartBadge();
    renderStoreCartModal();
    try {
      storeMerchCache = await api('GET', '/store/merch');
    } catch (e) {
      storeMerchCache = [];
      var grid = el('store-merch-grid');
      if (grid) grid.innerHTML = '<p class="form-error">Could not load merch. Check connection.</p>';
    }
    renderStoreMerchGrid();
    try {
      storeListingsCache = await api('GET', '/store/listings');
    } catch (e) {
      storeListingsCache = [];
      var mg = el('store-market-grid');
      if (mg) mg.innerHTML = '<p class="form-error">Could not load marketplace.</p>';
    }
    renderStoreMarketGrid();
    renderStoreCartModal();
    try {
      var cfg = await api('GET', '/store/checkout-config');
      storeStripeEnabled = !!(cfg && cfg.stripe_enabled);
    } catch (_) {
      storeStripeEnabled = false;
    }
    try {
      var st = await api('GET', '/store/seller-status');
      var gate = el('store-sell-gate');
      var wrap = el('store-sell-form-wrap');
      if (st && st.can_sell) {
        if (gate) gate.hidden = true;
        if (wrap) wrap.hidden = false;
        loadMyListings();
      } else {
        if (gate) gate.hidden = false;
        if (wrap) wrap.hidden = true;
      }
    } catch (e) {
      if (el('store-sell-gate')) el('store-sell-gate').hidden = false;
      if (el('store-sell-form-wrap')) el('store-sell-form-wrap').hidden = true;
    }
  }

  async function loadMyListings() {
    var container = el('store-my-listings');
    if (!container) return;
    try {
      var rows = await api('GET', '/store/my-listings');
      if (!rows.length) {
        container.innerHTML = '<p class="store-empty">You have no listings yet.</p>';
        return;
      }
      container.innerHTML = rows.map(function (r) {
        var st = r.status === 'sold' ? '<span class="store-status store-status-sold">Sold</span>' : '<span class="store-status store-status-active">Active</span>';
        var del = r.status === 'active'
          ? '<button type="button" class="btn-link store-delete-listing" data-listing-id="' + r.id + '">Delete</button>'
          : '';
        return (
          '<div class="store-my-row">' +
          '<div><strong>' + escapeHtml(r.title) + '</strong> · ' + formatStorePrice(r.price_cents) + ' ' + st + '</div>' +
          '<div>' + del + '</div></div>'
        );
      }).join('');
    } catch (e) {
      container.innerHTML = '<p class="form-error">Could not load your listings.</p>';
    }
  }

  document.querySelectorAll('.store-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      switchStoreTab(tab.getAttribute('data-store-tab'));
    });
  });

  if (el('btn-store-add-merch-quick')) {
    el('btn-store-add-merch-quick').addEventListener('click', function () {
      switchStoreTab('merch');
      var form = el('form-store-merch');
      if (form && typeof form.scrollIntoView === 'function') {
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      var title = form ? form.querySelector('input[name="title"]') : null;
      if (title && typeof title.focus === 'function') title.focus();
    });
  }

  var merchGrid = el('store-merch-grid');
  if (merchGrid) {
    merchGrid.addEventListener('click', function (e) {
      var b = e.target.closest('.store-add-merch');
      if (!b) return;
      var id = b.getAttribute('data-merch-id');
      var c = loadStoreCart();
      var k = String(id);
      c.merch[k] = (Number(c.merch[k]) || 0) + 1;
      saveStoreCart(c);
    });
  }

  var marketGrid = el('store-market-grid');
  if (marketGrid) {
    marketGrid.addEventListener('click', function (e) {
      var b = e.target.closest('.store-add-listing');
      if (!b) return;
      var id = Number(b.getAttribute('data-listing-id'));
      var c = loadStoreCart();
      if (c.listings.indexOf(id) === -1) c.listings.push(id);
      saveStoreCart(c);
    });
  }

  function openStoreCartModal(open) {
    var m = el('modal-store-cart');
    if (m) m.hidden = !open;
    if (open) renderStoreCartModal();
  }

  if (el('btn-store-open-cart')) {
    el('btn-store-open-cart').addEventListener('click', function () { openStoreCartModal(true); });
  }
  if (el('store-cart-backdrop')) {
    el('store-cart-backdrop').addEventListener('click', function () { openStoreCartModal(false); });
  }
  if (el('btn-store-cart-close')) {
    el('btn-store-cart-close').addEventListener('click', function () { openStoreCartModal(false); });
  }

  var cartLines = el('store-cart-lines');
  if (cartLines) {
    cartLines.addEventListener('click', function (e) {
      var rm = e.target.closest('.store-remove-merch');
      if (rm) {
        var c = loadStoreCart();
        delete c.merch[String(rm.getAttribute('data-merch-id'))];
        saveStoreCart(c);
        return;
      }
      var rl = e.target.closest('.store-remove-listing');
      if (rl) {
        var id = Number(rl.getAttribute('data-listing-id'));
        var c2 = loadStoreCart();
        c2.listings = c2.listings.filter(function (x) { return x !== id; });
        saveStoreCart(c2);
      }
    });
  }

  if (el('btn-store-goto-premium')) {
    el('btn-store-goto-premium').addEventListener('click', function () {
      showScreen('checkout');
    });
  }

  if (el('form-store-listing')) {
    el('form-store-listing').addEventListener('submit', async function (e) {
      e.preventDefault();
      var msg = el('form-store-listing-msg');
      if (msg) { msg.hidden = true; msg.textContent = ''; }
      var form = e.target;
      var dollars = parseFloat(String(form.price_dollars && form.price_dollars.value || '').trim());
      if (!(dollars > 0)) {
        if (msg) { msg.textContent = 'Enter a valid price.'; msg.hidden = false; }
        return;
      }
      var cents = Math.round(dollars * 100);
      try {
        await api('POST', '/store/listings', {
          title: form.title && form.title.value,
          description: form.description && form.description.value,
          condition: form.condition && form.condition.value,
          price_cents: cents,
          image_url: (form.image_url && form.image_url.value || '').trim(),
        });
        form.reset();
        loadStore();
      } catch (err) {
        if (msg) {
          msg.textContent = err.message || 'Could not publish.';
          msg.hidden = false;
        }
      }
    });
  }

  if (el('form-store-merch')) {
    el('form-store-merch').addEventListener('submit', async function (e) {
      e.preventDefault();
      var msg = el('form-store-merch-msg');
      if (msg) { msg.hidden = true; msg.textContent = ''; }
      var form = e.target;
      var dollars = parseFloat(String(form.price_dollars && form.price_dollars.value || '').trim());
      if (!(dollars > 0)) {
        if (msg) { msg.textContent = 'Enter a valid price.'; msg.hidden = false; }
        return;
      }
      try {
        await api('POST', '/store/merch', {
          title: form.title && form.title.value,
          description: form.description && form.description.value,
          image_url: (form.image_url && form.image_url.value || '').trim(),
          price_cents: Math.round(dollars * 100),
        });
        form.reset();
        if (msg) { msg.textContent = 'Merch item added.'; msg.hidden = false; }
        loadStore();
      } catch (err) {
        if (msg) {
          msg.textContent = err.message || 'Could not add merch item.';
          msg.hidden = false;
        }
      }
    });
  }

  var myListingsEl = el('store-my-listings');
  if (myListingsEl) {
    myListingsEl.addEventListener('click', async function (e) {
      var b = e.target.closest('.store-delete-listing');
      if (!b) return;
      var id = b.getAttribute('data-listing-id');
      try {
        await api('DELETE', '/store/listings/' + id);
        loadStore();
      } catch (err) {
        alert(err.message || 'Delete failed');
      }
    });
  }

  if (el('btn-store-checkout')) {
    el('btn-store-checkout').addEventListener('click', async function () {
      var msg = el('store-checkout-msg');
      if (msg) { msg.hidden = true; msg.textContent = ''; }
      var c = loadStoreCart();
      var lines = [];
      Object.keys(c.merch).forEach(function (id) {
        var q = Number(c.merch[id]) || 0;
        if (q > 0) lines.push({ type: 'merch', id: Number(id), qty: q });
      });
      c.listings.forEach(function (lid) {
        lines.push({ type: 'listing', id: Number(lid), qty: 1 });
      });
      if (!lines.length) {
        if (msg) { msg.textContent = 'Cart is empty.'; msg.hidden = false; }
        return;
      }
      try {
        if (storeStripeEnabled) {
          var data = await api('POST', '/store/create-session', { lines: lines });
          if (data && data.url) {
            window.location.href = data.url;
            return;
          }
          throw new Error('No Stripe checkout URL received.');
        } else {
          await api('POST', '/store/checkout', { lines: lines });
          sessionStorage.setItem(STORE_CART_KEY, JSON.stringify({ merch: {}, listings: [] }));
          updateStoreCartBadge();
          openStoreCartModal(false);
          loadStore();
          alert('Order complete! Thanks for supporting LoveAce.');
        }
      } catch (err) {
        if (msg) { msg.textContent = err.message || 'Checkout failed.'; msg.hidden = false; }
      }
    });
  }

  // ----- Matches list -----
  const favoriteUserIds = new Set();
  const FAVORITES_LOCAL_KEY = 'loveace_favorites_local_v1';
  let matchesCache = [];

  function loadLocalFavoriteIds() {
    try {
      const raw = localStorage.getItem(FAVORITES_LOCAL_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.map(Number).filter(function (x) { return Number.isInteger(x) && x > 0; }) : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalFavoriteIds(idsSet) {
    try {
      localStorage.setItem(FAVORITES_LOCAL_KEY, JSON.stringify(Array.from(idsSet)));
    } catch (_) {}
  }

  async function loadFavoriteIds() {
    try {
      const rows = await api('GET', '/favorites');
      favoriteUserIds.clear();
      (rows || []).forEach(function (r) {
        const uid = Number(r.user_id != null ? r.user_id : r.to_user_id);
        if (Number.isInteger(uid) && uid > 0) favoriteUserIds.add(uid);
      });
      saveLocalFavoriteIds(favoriteUserIds);
    } catch (_) {}
    if (!favoriteUserIds.size) {
      loadLocalFavoriteIds().forEach(function (id) { favoriteUserIds.add(id); });
    }
  }

  async function loadMatches() {
    try {
      await loadFavoriteIds();
      const list = await api('GET', '/matches');
      matchesCache = list || [];
      const container = el('matches-list');
      const countEl = el('matches-count');
      if (countEl) countEl.textContent = list.length;
      if (!container) return;
      container.innerHTML = list.map(function (m) {
        const name = m.display_name || 'Match';
        const age = m.age != null ? ', ' + m.age : '';
        const meta = [m.usta_level, m.location].filter(Boolean).join(' • ') || 'Start the conversation!';
        const avatarStyle = avatarBgStyle(m.photo_url, 'background:linear-gradient(145deg,var(--green-light),var(--green));');
        const isFav = favoriteUserIds.has(Number(m.user_id));
        return (
          '<div class="match-item" data-user-id="' + m.user_id + '" data-name="' + escapeHtml(name + age) + '" data-photo-url=\'' + String(m.photo_url || '').replace(/'/g, '&#39;') + '\'>' +
          '<div class="match-avatar"' + avatarStyle + '></div>' +
          '<div class="match-info"><strong>' + escapeHtml(name + age) + '</strong><span>' + escapeHtml(meta) + '</span></div>' +
          '<div class="match-actions">' +
          '<button type="button" class="match-start-chat btn btn-primary">Start Chatting</button>' +
          '<button type="button" class="match-favorite btn btn-outline' + (isFav ? ' active' : '') + '" aria-label="Favorite">' + (isFav ? '★ Favorited' : '☆ Favorite') + '</button>' +
          '<button type="button" class="match-unmatch btn-link" aria-label="Unmatch">Unmatch</button></div></div>'
        );
      }).join('');
    } catch (_) {}
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function startChatWithMatch(userId, displayName, photoUrl) {
    var uid = typeof userId === 'number' ? userId : parseInt(userId, 10);
    if (isNaN(uid)) return;
    openChat({ user_id: uid, display_name: displayName || 'Match', photo_url: photoUrl || '' });
    showScreen('chat');
  }

  // Delegate from matches list container so "Start Chatting" and card clicks always work
  var matchesListContainer = el('matches-list');
  if (matchesListContainer) {
    matchesListContainer.addEventListener('click', async function (e) {
      var card = e.target.closest('.match-item');
      if (!card) return;
      var userId = card.getAttribute('data-user-id');
      var name = card.getAttribute('data-name');
      var photoUrl = card.getAttribute('data-photo-url') || '';
      if (!userId) return;
      if (e.target.closest('.match-unmatch')) {
        e.preventDefault();
        e.stopPropagation();
        unmatchUser(userId);
        return;
      }
      if (e.target.closest('.match-start-chat')) {
        e.preventDefault();
        e.stopPropagation();
        startChatWithMatch(userId, name, photoUrl);
        return;
      }
      if (e.target.closest('.match-favorite')) {
        e.preventDefault();
        e.stopPropagation();
        try {
          var uidNum = Number(userId);
          if (favoriteUserIds.has(uidNum)) {
            await api('DELETE', '/favorites/' + uidNum);
            favoriteUserIds.delete(uidNum);
          } else {
            await api('POST', '/favorites', { to_user_id: uidNum });
            favoriteUserIds.add(uidNum);
          }
          saveLocalFavoriteIds(favoriteUserIds);
          loadMatches();
          if (document.getElementById('screen-favorites')?.classList.contains('active')) loadFavorites();
        } catch (_) {
          // Fallback: keep local favorites functional even if backend route isn't live yet.
          var uidLocal = Number(userId);
          if (favoriteUserIds.has(uidLocal)) favoriteUserIds.delete(uidLocal);
          else favoriteUserIds.add(uidLocal);
          saveLocalFavoriteIds(favoriteUserIds);
          loadMatches();
          if (document.getElementById('screen-favorites')?.classList.contains('active')) loadFavorites();
        }
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      startChatWithMatch(userId, name, photoUrl);
    });
  }

  async function unmatchUser(userId) {
    if (!confirm('Remove this match? You won\'t be able to message each other.')) return;
    try {
      await api('DELETE', '/matches/' + userId);
      if (currentChatPartner && Number(currentChatPartner.user_id) === Number(userId)) {
        currentChatPartner = null;
        showScreen('matches', { tab: 'matches' });
      }
      loadMatches();
      if (typeof loadConversations === 'function') loadConversations();
    } catch (_) {}
  }

  // ----- Favorites -----
  async function loadFavorites() {
    try {
      let list = [];
      try {
        list = await api('GET', '/favorites');
      } catch (_) {
        // Backend fallback: derive favorites from local ids + current matches cache.
        const localIds = new Set(loadLocalFavoriteIds());
        list = (matchesCache || [])
          .filter(function (m) { return localIds.has(Number(m.user_id)); })
          .map(function (m) {
            return {
              user_id: m.user_id,
              display_name: m.display_name,
              age: m.age,
              usta_level: m.usta_level,
              location: m.location,
              photo_url: m.photo_url,
            };
          });
      }
      const container = el('favorites-list');
      const countEl = el('favorites-count');
      if (countEl) countEl.textContent = list.length;
      if (!container) return;
      if (!list.length) {
        container.innerHTML = '<p class="store-empty">No favorites yet. Add people from Matches.</p>';
        return;
      }
      container.innerHTML = list.map(function (m) {
        const name = m.display_name || 'Favorite';
        const age = m.age != null ? ', ' + m.age : '';
        const meta = [m.usta_level, m.location].filter(Boolean).join(' • ') || 'Favorite player';
        const avatarStyle = avatarBgStyle(m.photo_url, 'background:linear-gradient(145deg,var(--green-light),var(--green));');
        return (
          '<div class="match-item favorite-item" data-user-id="' + m.user_id + '" data-name="' + escapeHtml(name + age) + '" data-photo-url=\'' + String(m.photo_url || '').replace(/'/g, '&#39;') + '\'>' +
          '<div class="match-avatar"' + avatarStyle + '></div>' +
          '<div class="match-info"><strong>' + escapeHtml(name + age) + '</strong><span>' + escapeHtml(meta) + '</span></div>' +
          '<div class="match-actions">' +
          '<button type="button" class="match-start-chat btn btn-primary">Start Chatting</button>' +
          '<button type="button" class="match-unfavorite btn-link" aria-label="Remove favorite">Remove</button></div></div>'
        );
      }).join('');
    } catch (_) {}
  }

  var favoritesListContainer = el('favorites-list');
  if (favoritesListContainer) {
    favoritesListContainer.addEventListener('click', async function (e) {
      var card = e.target.closest('.favorite-item');
      if (!card) return;
      var userId = card.getAttribute('data-user-id');
      var name = card.getAttribute('data-name');
      var photoUrl = card.getAttribute('data-photo-url') || '';
      if (!userId) return;
      if (e.target.closest('.match-unfavorite')) {
        e.preventDefault();
        e.stopPropagation();
        try {
          await api('DELETE', '/favorites/' + Number(userId));
          favoriteUserIds.delete(Number(userId));
          loadFavorites();
          loadMatches();
        } catch (_) {}
        return;
      }
      if (e.target.closest('.match-start-chat')) {
        e.preventDefault();
        e.stopPropagation();
        startChatWithMatch(userId, name, photoUrl);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      startChatWithMatch(userId, name, photoUrl);
    });
  }

  // ----- Notifications -----
  function notificationText(item) {
    var actor = item && item.display_name ? item.display_name : 'Someone';
    if (item && item.type === 'match') return actor + ' matched with you';
    if (item && item.type === 'like') return actor + ' liked your profile';
    return actor + ' sent a new activity';
  }

  async function loadNotifications() {
    var listEl = el('notifications-list');
    var countEl = el('notifications-count');
    var badgeEl = el('notifications-badge');
    var clearBtn = el('btn-notifications-clear-all');
    try {
      var items = await api('GET', '/activity');
      if (countEl) countEl.textContent = String(items.length);
      if (badgeEl) badgeEl.textContent = String(items.length);
      if (clearBtn) clearBtn.hidden = items.length === 0;
      if (!listEl) return;
      if (!items.length) {
        listEl.innerHTML = '<p class="store-empty">No notifications yet.</p>';
        return;
      }
      listEl.innerHTML = items.map(function (n) {
        var avatarStyle = avatarBgStyle(n.photo_url, 'background:linear-gradient(145deg,var(--green-light),var(--green));');
        var t = n.created_at ? formatTime(n.created_at) : '';
        var tag = '<span class="notification-tag">NEW</span>';
        return (
          '<div class="message-item notification-item" data-activity-id="' + n.id + '">' +
          '<div class="message-avatar"' + avatarStyle + '></div>' +
          '<div class="message-info"><strong>' + escapeHtml(notificationText(n)) + '</strong>' + tag + '<span class="time">' + escapeHtml(t) + '</span></div>' +
          '<button type="button" class="btn-link notification-dismiss" aria-label="Dismiss">Dismiss</button>' +
          '</div>'
        );
      }).join('');
    } catch (_) {
      if (listEl) listEl.innerHTML = '<p class="form-error">Could not load notifications.</p>';
      if (countEl) countEl.textContent = '0';
      if (badgeEl) badgeEl.textContent = '0';
      if (clearBtn) clearBtn.hidden = true;
    }
  }

  var notificationsListContainer = el('notifications-list');
  if (notificationsListContainer) {
    notificationsListContainer.addEventListener('click', async function (e) {
      var dismiss = e.target.closest('.notification-dismiss');
      if (!dismiss) return;
      var card = dismiss.closest('.notification-item');
      if (!card) return;
      var id = card.getAttribute('data-activity-id');
      if (!id) return;
      try {
        await api('DELETE', '/activity/' + id);
      } catch (_) {}
      loadNotifications();
    });
  }

  if (el('btn-notifications-clear-all')) {
    el('btn-notifications-clear-all').addEventListener('click', async function () {
      try {
        await api('DELETE', '/activity');
      } catch (_) {
        // Fallback for servers that don't yet have DELETE /activity
        try {
          var items = await api('GET', '/activity');
          for (var i = 0; i < items.length; i++) {
            try { await api('DELETE', '/activity/' + items[i].id); } catch (_) {}
          }
        } catch (_) {}
      }
      loadNotifications();
    });
  }

  // ----- Tabs (Matches / Messages) -----
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var t = this.getAttribute('data-tab');
      showScreen('matches', { tab: t });
    });
  });

  // ----- Messages list -----
  async function loadConversations() {
    try {
      var list = await api('GET', '/messages/conversations');
      var container = el('messages-list');
      if (!container) return;
      container.innerHTML = list.map(function (c) {
        var name = c.display_name || 'User';
        var age = c.age != null ? ', ' + c.age : '';
        var preview = (c.last_message || '').slice(0, 40) + (c.last_message && c.last_message.length > 40 ? '…' : '');
        var time = c.last_at ? formatTime(c.last_at) : '';
        var avatarStyle = avatarBgStyle(c.photo_url, 'background:linear-gradient(145deg,var(--green-light),var(--green));');
        return (
          '<button type="button" class="message-item" data-user-id="' + c.user_id + '" data-name="' + escapeHtml(name + age) + '" data-photo-url=\'' + String(c.photo_url || '').replace(/'/g, '&#39;') + '\'>' +
          '<div class="message-avatar"' + avatarStyle + '></div><div class="message-info">' +
          '<strong>' + escapeHtml(name + age) + '</strong><span class="preview">' + escapeHtml(preview) + '</span><span class="time">' + escapeHtml(time) + '</span></div></button>'
        );
      }).join('');
      container.querySelectorAll('.message-item').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var uid = parseInt(btn.getAttribute('data-user-id'), 10);
          var name = btn.getAttribute('data-name');
          var photoUrl = btn.getAttribute('data-photo-url') || '';
          startChatWithMatch(uid, name, photoUrl);
        });
      });
    } catch (_) {}
  }

  function formatTime(iso) {
    var d = new Date(iso);
    var now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  // ----- Chat -----
  var currentChatPartner = null;

  function startChatPolling() {
    if (chatPollingInterval) clearInterval(chatPollingInterval);
    chatPollingInterval = setInterval(function () {
      if (!currentChatPartner || currentChatPartner.user_id == null) return;
      loadChatMessages();
    }, 3500);
  }

  function openChat(partner) {
    if (!partner || partner.user_id == null) return;
    currentChatPartner = {
      user_id: Number(partner.user_id),
      display_name: partner.display_name || partner.name || 'Chat',
      photo_url: partner.photo_url || '',
    };
    var nameEl = el('chat-partner-name');
    if (nameEl) nameEl.textContent = currentChatPartner.display_name;
    var avatarEl = el('chat-partner-avatar');
    if (avatarEl) {
      avatarEl.style.background = currentChatPartner.photo_url
        ? 'url(\'' + String(currentChatPartner.photo_url).replace(/'/g, '%27') + '\') center/cover'
        : 'linear-gradient(145deg, rgba(180,242,48,0.35), rgba(56,189,248,0.35))';
    }
    var messagesEl = el('chat-messages');
    if (messagesEl) messagesEl.innerHTML = '';
    loadChatMessages();
    startChatPolling();
  }

  async function loadChatMessages() {
    if (!currentChatPartner || currentChatPartner.user_id == null) return;
    var container = el('chat-messages');
    if (!container) return;
    try {
      var messages = await api('GET', '/messages/' + currentChatPartner.user_id);
      var me = await api('GET', '/users/me');
      var myId = me && me.user && me.user.id;
      container.innerHTML = (messages || []).map(function (m) {
        var sent = m.sender_id === myId;
        return '<div class="chat-bubble ' + (sent ? 'sent' : 'received') + '"><span>' + escapeHtml(m.body) + '</span> 🎾</div>';
      }).join('');
      container.scrollTop = container.scrollHeight;
    } catch (err) {
      container.innerHTML = '<p class="chat-error">Could not load messages. You can still send a new one.</p>';
    }
  }

  if (el('chat-back')) {
    el('chat-back').addEventListener('click', function () { showScreen('matches', { tab: 'messages' }); });
  }
  if (el('chat-unmatch')) {
    el('chat-unmatch').addEventListener('click', function () {
      if (currentChatPartner && currentChatPartner.user_id) unmatchUser(currentChatPartner.user_id);
    });
  }
  if (el('chat-send')) el('chat-send').addEventListener('click', sendChatMessage);
  if (el('chat-input')) {
    el('chat-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendChatMessage(); }
    });
  }

  function sendChatMessage() {
    var input = el('chat-input');
    var body = input && input.value && input.value.trim();
    if (!body || !currentChatPartner) return;
    api('POST', '/messages', { receiver_id: currentChatPartner.user_id, body: body })
      .then(function () {
        input.value = '';
        loadChatMessages();
      })
      .catch(function () {});
  }

  // ----- Profile / Settings -----
  async function loadProfileForm() {
    var form = el('form-profile');
    if (!form) return;
    try {
      var data = await api('GET', '/users/me');
      var profile = data.profile || {};
      var u = data.user || {};
      if (form.display_name) form.display_name.value = profile.display_name || u.name || '';
      if (form.age) form.age.value = profile.age != null ? profile.age : '';
      if (form.gender) form.gender.value = profile.gender || '';
      if (form.location) form.location.value = profile.location || '';
      if (form.usta_level) form.usta_level.value = profile.usta_level || '';
      if (form.bio) form.bio.value = profile.bio || '';
      if (form.looking_for) form.looking_for.value = profile.looking_for || 'both';
      if (form.photo_url) form.photo_url.value = profile.photo_url || '';
      var preview = el('profile-photo-preview');
      if (preview) {
        preview.style.background = profile.photo_url
          ? 'url(' + profile.photo_url + ') center/cover'
          : 'linear-gradient(145deg, rgba(180,242,48,0.24), rgba(56,189,248,0.22))';
      }
    } catch (_) {}
    if (el('profile-save-error')) el('profile-save-error').hidden = true;
    if (el('profile-save-ok')) el('profile-save-ok').hidden = true;
    if (el('change-password-error')) el('change-password-error').hidden = true;
    if (el('change-password-ok')) el('change-password-ok').hidden = true;
  }

  if (el('profile-photo-file')) {
    var cropState = {
      img: null,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragOrigX: 0,
      dragOrigY: 0,
    };

    function cropCanvasEl() { return el('profile-crop-canvas'); }
    function cropModalEl() { return el('profile-crop-modal'); }

    function renderCropCanvas() {
      var canvas = cropCanvasEl();
      if (!canvas || !cropState.img) return;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      var size = canvas.width;
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#0a1016';
      ctx.fillRect(0, 0, size, size);
      var img = cropState.img;
      var baseScale = Math.max(size / img.width, size / img.height);
      var drawW = img.width * baseScale * cropState.scale;
      var drawH = img.height * baseScale * cropState.scale;
      var x = (size - drawW) / 2 + cropState.offsetX;
      var y = (size - drawH) / 2 + cropState.offsetY;
      ctx.drawImage(img, x, y, drawW, drawH);
    }

    function openCropModal(srcData) {
      var modal = cropModalEl();
      var zoom = el('profile-crop-zoom');
      if (!modal || !zoom) return;
      var img = new Image();
      img.onload = function () {
        cropState.img = img;
        cropState.scale = 1;
        cropState.offsetX = 0;
        cropState.offsetY = 0;
        zoom.value = '1';
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        renderCropCanvas();
      };
      img.onerror = function () {
        var errEl = el('profile-save-error');
        if (errEl) { errEl.textContent = 'Could not read this image.'; errEl.hidden = false; }
      };
      img.src = srcData;
    }

    function closeCropModal() {
      var modal = cropModalEl();
      if (!modal) return;
      modal.hidden = true;
      document.body.style.overflow = '';
      cropState.img = null;
    }

    function applyCropToProfile() {
      var canvas = cropCanvasEl();
      if (!canvas || !cropState.img) return;
      // Keep payload comfortably below backend JSON limit.
      var qualities = [0.82, 0.72, 0.62, 0.52, 0.44, 0.36, 0.3];
      var maxLen = 76000;
      var dataUrl = '';
      for (var i = 0; i < qualities.length; i++) {
        dataUrl = canvas.toDataURL('image/jpeg', qualities[i]);
        if (dataUrl.length <= maxLen) break;
      }
      if (!dataUrl || dataUrl.length > maxLen) {
        var errEl = el('profile-save-error');
        if (errEl) { errEl.textContent = 'Image is still too large after crop/compression.'; errEl.hidden = false; }
        return;
      }
      var hidden = el('profile-photo-url');
      var preview = el('profile-photo-preview');
      if (hidden) hidden.value = dataUrl;
      if (preview) preview.style.background = 'url(' + dataUrl + ') center/cover';
      closeCropModal();
    }

    function pointerPos(evt) {
      var canvas = cropCanvasEl();
      if (!canvas) return { x: 0, y: 0 };
      var rect = canvas.getBoundingClientRect();
      var clientX = evt.clientX != null ? evt.clientX : (evt.touches && evt.touches[0] ? evt.touches[0].clientX : 0);
      var clientY = evt.clientY != null ? evt.clientY : (evt.touches && evt.touches[0] ? evt.touches[0].clientY : 0);
      return { x: clientX - rect.left, y: clientY - rect.top };
    }

    var cropCanvas = cropCanvasEl();
    if (cropCanvas) {
      var onDown = function (evt) {
        if (!cropState.img) return;
        var p = pointerPos(evt);
        cropState.dragging = true;
        cropState.dragStartX = p.x;
        cropState.dragStartY = p.y;
        cropState.dragOrigX = cropState.offsetX;
        cropState.dragOrigY = cropState.offsetY;
      };
      var onMove = function (evt) {
        if (!cropState.dragging) return;
        var p = pointerPos(evt);
        cropState.offsetX = cropState.dragOrigX + (p.x - cropState.dragStartX);
        cropState.offsetY = cropState.dragOrigY + (p.y - cropState.dragStartY);
        renderCropCanvas();
      };
      var onUp = function () { cropState.dragging = false; };
      cropCanvas.addEventListener('mousedown', onDown);
      cropCanvas.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      cropCanvas.addEventListener('touchstart', onDown, { passive: true });
      cropCanvas.addEventListener('touchmove', onMove, { passive: true });
      window.addEventListener('touchend', onUp, { passive: true });
    }

    if (el('profile-crop-zoom')) {
      el('profile-crop-zoom').addEventListener('input', function (e) {
        cropState.scale = parseFloat(e.target.value || '1') || 1;
        renderCropCanvas();
      });
    }
    if (el('btn-profile-crop-close')) el('btn-profile-crop-close').addEventListener('click', closeCropModal);
    if (el('btn-profile-crop-cancel')) el('btn-profile-crop-cancel').addEventListener('click', closeCropModal);
    if (el('profile-crop-backdrop')) el('profile-crop-backdrop').addEventListener('click', closeCropModal);
    if (el('btn-profile-crop-apply')) el('btn-profile-crop-apply').addEventListener('click', applyCropToProfile);

    el('profile-photo-file').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var errEl = el('profile-save-error');
      if (errEl) errEl.hidden = true;
      if (!file.type || !file.type.startsWith('image/')) {
        if (errEl) { errEl.textContent = 'Please select an image file.'; errEl.hidden = false; }
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        if (errEl) { errEl.textContent = 'Image is too large (max 8MB).'; errEl.hidden = false; }
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var srcData = String(reader.result || '');
        openCropModal(srcData);
      };
      reader.readAsDataURL(file);
    });
  }

  if (el('btn-remove-profile-photo')) {
    el('btn-remove-profile-photo').addEventListener('click', function () {
      var hidden = el('profile-photo-url');
      var preview = el('profile-photo-preview');
      var fileInput = el('profile-photo-file');
      if (hidden) hidden.value = '';
      if (fileInput) fileInput.value = '';
      if (preview) preview.style.background = 'linear-gradient(145deg, rgba(180,242,48,0.24), rgba(56,189,248,0.22))';
    });
  }

  if (el('form-profile')) {
    el('form-profile').addEventListener('submit', async function (e) {
      e.preventDefault();
      var form = e.target;
      var errEl = el('profile-save-error');
      var okEl = el('profile-save-ok');
      if (errEl) errEl.hidden = true;
      if (okEl) okEl.hidden = true;
      try {
        await api('PATCH', '/users/me/profile', {
          display_name: (form.display_name && form.display_name.value || '').trim() || undefined,
          age: form.age && form.age.value ? parseInt(form.age.value, 10) : undefined,
          gender: (form.gender && form.gender.value) || undefined,
          bio: (form.bio && form.bio.value || '').trim() || undefined,
          location: (form.location && form.location.value || '').trim() || undefined,
          usta_level: (form.usta_level && form.usta_level.value || '').trim() || undefined,
          photo_url: form.photo_url ? form.photo_url.value : undefined,
          looking_for: (form.looking_for && form.looking_for.value) || undefined,
        });
        if (okEl) { okEl.hidden = false; okEl.textContent = 'Profile saved.'; }
      } catch (err) {
        if (errEl) { errEl.textContent = err.message || 'Save failed.'; errEl.hidden = false; }
      }
    });
  }

  if (el('form-change-password')) {
    el('form-change-password').addEventListener('submit', async function (e) {
      e.preventDefault();
      var form = e.target;
      var errEl = el('change-password-error');
      var okEl = el('change-password-ok');
      if (errEl) errEl.hidden = true;
      if (okEl) okEl.hidden = true;
      var newP = form.new_password && form.new_password.value;
      var confirmP = form.new_password_confirm && form.new_password_confirm.value;
      if (newP !== confirmP) {
        if (errEl) { errEl.textContent = 'New passwords do not match.'; errEl.hidden = false; }
        return;
      }
      if (newP && newP.length < 8) {
        if (errEl) { errEl.textContent = 'Password must be at least 8 characters.'; errEl.hidden = false; }
        return;
      }
      try {
        await api('POST', '/auth/change-password', {
          current_password: form.current_password && form.current_password.value,
          new_password: newP,
        });
        form.reset();
        if (okEl) { okEl.hidden = false; okEl.textContent = 'Password updated.'; }
      } catch (err) {
        if (errEl) { errEl.textContent = err.message || 'Change failed.'; errEl.hidden = false; }
      }
    });
  }

  if (el('btn-delete-account')) {
    el('btn-delete-account').addEventListener('click', async function () {
      if (!confirm('Permanently delete your account and all data? This cannot be undone.')) return;
      try {
        await api('DELETE', '/users/me');
        setToken(null);
        setLoggedIn(false);
        showScreen('welcome');
        if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
      } catch (err) {
        if (el('profile-save-error')) {
          el('profile-save-error').textContent = err.message || 'Delete failed.';
          el('profile-save-error').hidden = false;
        }
      }
    });
  }

  document.querySelectorAll('.header-menu, .app-avatar-btn').forEach(function (btn) {
    btn.addEventListener('click', function () { showScreen('profile'); });
  });
  document.querySelectorAll('.app-icon-btn[data-screen]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var s = btn.getAttribute('data-screen');
      if (s) showScreen(s);
    });
  });

  // ----- Bottom nav -----
  if (el('nav-messages')) {
    el('nav-messages').addEventListener('click', function () { showScreen('matches', { tab: 'messages' }); });
  }
  document.querySelectorAll('.bottom-nav-link[data-screen]').forEach(function (btn) {
    if (btn.id === 'nav-messages') return;
    btn.addEventListener('click', function () {
      var screen = btn.getAttribute('data-screen');
      if (screen) showScreen(screen);
    });
  });
  if (el('btn-logout')) {
    el('btn-logout').addEventListener('click', function () {
      setLoggedIn(false);
      showScreen('welcome');
      if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
    });
  }

  if (el('btn-logout-profile')) {
    el('btn-logout-profile').addEventListener('click', function () {
      setLoggedIn(false);
      showScreen('welcome');
      if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
    });
  }

  // ----- Boot -----
  var modalMatch = el('modal-match');
  if (modalMatch) modalMatch.hidden = true;

  function handleStripeReturn() {
    var params = new URLSearchParams(window.location.search);
    var checkout = params.get('checkout');
    var storeCheckout = params.get('store_checkout');
    var sessionId = params.get('session_id');
    if (storeCheckout === 'success' && sessionId && getToken()) {
      api('POST', '/store/confirm-session', { session_id: sessionId })
        .then(function () {
          if (history.replaceState) history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
          else window.location.search = '';
          sessionStorage.setItem(STORE_CART_KEY, JSON.stringify({ merch: {}, listings: [] }));
          updateStoreCartBadge();
          setLoggedIn(true);
          showScreen('store');
          loadStore();
          alert('Store payment successful! Order completed.');
        })
        .catch(function () {});
      return true;
    }
    if (checkout !== 'success' || !sessionId || !getToken()) return false;
    api('POST', '/checkout/confirm-session', { session_id: sessionId })
      .then(function (data) {
        if (history.replaceState) history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
        else window.location.search = '';
        var pid = (data && data.subscription && data.subscription.plan_id) || 'premium_monthly';
        setCheckoutSuccessCopy(pid);
        setLoggedIn(true);
        showScreen('checkout');
        if (el('checkout-form-wrap')) el('checkout-form-wrap').hidden = true;
        if (el('checkout-plans')) el('checkout-plans').innerHTML = '';
        if (el('checkout-success')) el('checkout-success').hidden = false;
      })
      .catch(function () {});
    return true;
  }

  var urlParams = new URLSearchParams(window.location.search);
  var verifyTokenFromUrl = urlParams.get('verify_email');
  if (verifyTokenFromUrl) {
    try {
      if (history.replaceState) history.replaceState({}, '', window.location.pathname + window.location.hash || '');
    } catch (_) {}
    api('GET', '/auth/verify-email?token=' + encodeURIComponent(verifyTokenFromUrl))
      .then(function () {
        setLoggedIn(false);
        showScreen('login');
        if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
        showAuthError('login-error', 'Email verified. Please sign in.');
      })
      .catch(function (err) {
        setLoggedIn(false);
        showScreen('login');
        if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
        showAuthError('login-error', err.message || 'Verification failed.');
      });
    return;
  }

  var resetTokenFromUrl = urlParams.get('reset');
  if (resetTokenFromUrl) {
    var tokenInput = el('reset-token');
    if (tokenInput) tokenInput.value = resetTokenFromUrl;
    sessionStorage.setItem(RESET_TOKEN_KEY, resetTokenFromUrl);
    if (history.replaceState) history.replaceState({}, '', window.location.pathname + window.location.hash || '');
    showScreen('reset');
  } else if (getToken()) {
    if (handleStripeReturn()) return;
    fetch(API_BASE + '/users/me', { headers: authHeaders() })
      .then(function (r) {
        if (r.ok) {
          // When logged in, go directly to the app UI (not landing page).
          setLoggedIn(true);
        } else {
          setLoggedIn(false);
          showScreen('welcome');
          if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
        }
      })
      .catch(function () {
        setLoggedIn(false);
        showScreen('welcome');
        if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
      });
  } else {
    setLoggedIn(false);
    showScreen('welcome');
    if (el('landing-continue-wrap')) el('landing-continue-wrap').hidden = true;
  }
})();
