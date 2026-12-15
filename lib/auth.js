import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, PREFIX } from './config.js';

const TOKEN_RE = /:token="&quot;([^&]+)&quot;"/; // CSRF token embedded in the login page

function tg(name, extra) {
  return Object.assign({ module: 'login', kind: 'auth', name }, extra || {});
}

// Real login: GET page (CSRF token) + POST credentials. Validates the business result (lands on dashboard).
export function login(user, pass, extraTags) {
  http.cookieJar().clear(BASE_URL); // always authenticate from a clean session
  const page = http.get(`${PREFIX}/auth/login`, { tags: tg('GET login page', extraTags) });
  const m = page.body && String(page.body).match(TOKEN_RE);
  if (!check(page, { 'login page returned CSRF token': () => !!m }, tg('GET login page', extraTags))) {
    return false;
  }
  const res = http.post(`${PREFIX}/auth/validate`, { _token: m[1], username: user, password: pass },
    { tags: tg('POST auth validate', extraTags) });
  return check(res, {
    'login 200 after redirects': (r) => r.status === 200,
    'login lands on dashboard': (r) => r.url.indexOf('/dashboard') !== -1,
  }, tg('POST auth validate', extraTags));
}

// Negative test: wrong credentials must be rejected and must NOT reach the dashboard.
export function loginInvalid(user, pass, extraTags) {
  http.cookieJar().clear(BASE_URL);
  const page = http.get(`${PREFIX}/auth/login`, { tags: tg('GET login page', extraTags) });
  const m = page.body && String(page.body).match(TOKEN_RE);
  if (!m) return false;
  const res = http.post(`${PREFIX}/auth/validate`, { _token: m[1], username: user, password: pass },
    { tags: tg('POST auth validate (invalid)', extraTags) });
  return check(res, {
    'invalid login rejected': (r) => r.url.indexOf('/dashboard') === -1 && r.url.indexOf('/auth/login') !== -1,
  }, tg('POST auth validate (invalid)', extraTags));
}
