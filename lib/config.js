// Central configuration. All secrets come from environment variables (-e or shell), never source code.
export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
export const APP_PATH = __ENV.APP_PATH || '/web/index.php'; // change if your install has a different path
export const PREFIX = `${BASE_URL}${APP_PATH}`;
export const RUN_ID = __ENV.RUN_ID || '';

// Writes need a run id that is NEW for every run, otherwise employee IDs collide with the previous run.
export function requireRunId() {
  if (!/^[A-Za-z0-9]{3}$/.test(RUN_ID)) {
    throw new Error('Pass a unique 3-character RUN_ID, e.g. -e RUN_ID=a01 (use a new value every run)');
  }
}

export function users() {
  const list = (__ENV.OHRM_USERS || '')
    .split(',').filter(Boolean)
    .map((p) => { const i = p.indexOf(':'); return { u: p.slice(0, i), p: p.slice(i + 1) }; });
  if (list.length) return list;
  if (!__ENV.OHRM_USER || !__ENV.OHRM_PASS) {
    throw new Error('Set OHRM_USER and OHRM_PASS (or OHRM_USERS) as environment variables');
  }
  return [{ u: __ENV.OHRM_USER, p: __ENV.OHRM_PASS }];
}

export function userForVu() {
  const l = users();
  return l[Math.max(__VU - 1, 0) % l.length];
}
