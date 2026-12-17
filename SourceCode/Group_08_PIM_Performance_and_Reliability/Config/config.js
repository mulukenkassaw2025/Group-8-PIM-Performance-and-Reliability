export const APP_PATH = `/${(__ENV.APP_PATH || '/web/index.php').replace(/^\/+|\/+$/g, '')}`;
const configuredBaseUrl = (__ENV.BASE_URL || 'https://opensource-demo.orangehrmlive.com/').replace(/\/+$/, '');
export const BASE_URL = configuredBaseUrl.endsWith(APP_PATH)
  ? configuredBaseUrl.slice(0, -APP_PATH.length).replace(/\/+$/, '')
  : configuredBaseUrl;
export const APP_URL = `${BASE_URL}${APP_PATH}`;
export const API_URL = `${APP_URL}/api/v2`;
export const RUN_ID = __ENV.RUN_ID || '';

export function users() {
  const configured = (__ENV.OHRM_USERS || '').split(',').filter(Boolean);
  if (configured.length) {
    return configured.map((entry) => {
      const separator = entry.indexOf(':');
      if (separator <= 0 || separator === entry.length - 1) {
        throw new Error('Each OHRM_USERS entry must use username:password format');
      }
      return { username: entry.slice(0, separator), password: entry.slice(separator + 1) };
    });
  }

  if (!__ENV.OHRM_USER || !__ENV.OHRM_PASS) {
    throw new Error('Set OHRM_USER and OHRM_PASS, or provide OHRM_USERS');
  }
  return [{ username: __ENV.OHRM_USER, password: __ENV.OHRM_PASS }];
}

export function requireUsers() {
  users();
}

export function userForVu(vu) {
  const accounts = users();
  return accounts[((vu || __VU) - 1) % accounts.length];
}

export function requireRunId() {
  if (!/^[A-Za-z0-9]{3}$/.test(RUN_ID)) {
    throw new Error('Set RUN_ID to a new, unique three-character value for each employee-write test run');
  }
}
