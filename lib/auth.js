import http from 'k6/http';
import { check } from 'k6';
import { APP_URL } from '../config/config.js';

function csrfToken(html) {
  const patterns = [
    /name=["']_token["'][^>]*value=["']([^"']+)["']/i,
    /value=["']([^"']+)["'][^>]*name=["']_token["']/i,
    /name=["']csrf-token["'][^>]*content=["']([^"']+)["']/i,
    /:token="&quot;([^&]+)&quot;/i,
  ];
  for (const pattern of patterns) {
    const match = String(html || '').match(pattern);
    if (match) return match[1];
  }
  return '';
}

function authTags(name, extraTags) {
  return Object.assign({ module: 'login', transaction: name }, extraTags || {});
}

export function login(username, password, extraTags) {
  http.cookieJar().clear(APP_URL);
  const pageTags = authTags('login_page', extraTags);
  const page = http.get(`${APP_URL}/auth/login`, { tags: pageTags });
  const token = csrfToken(page.body);
  const pageOk = check(page, {
    'login page loaded': (response) => response.status === 200,
    'login page includes CSRF token': () => token.length > 0,
  }, pageTags);
  if (!pageOk) return false;

  const submitTags = authTags('login_submit', extraTags);
  const response = http.post(
    `${APP_URL}/auth/validate`,
    { _token: token, username, password },
    { tags: submitTags },
  );
  return check(response, {
    'valid login reaches dashboard': (result) => result.status === 200 && result.url.includes('/dashboard'),
  }, submitTags);
}

export function rejectInvalidLogin(extraTags) {
  const username = `invalid-${__VU}`;
  const tags = authTags('login_invalid', extraTags);
  http.cookieJar().clear(APP_URL);
  const page = http.get(`${APP_URL}/auth/login`, { tags });
  const token = csrfToken(page.body);
  if (!check(page, {
    'invalid-login page loaded': (response) => response.status === 200,
    'invalid-login page includes CSRF token': () => token.length > 0,
  }, tags)) return;

  const response = http.post(
    `${APP_URL}/auth/validate`,
    { _token: token, username, password: `Wrong-${__VU}-Password` },
    { tags },
  );
  check(response, {
    'invalid credentials stay unauthenticated': (result) =>
      result.status === 200 && !result.url.includes('/dashboard') && result.url.includes('/auth/login'),
  }, tags);
}
