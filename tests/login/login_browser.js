// TC-LOGIN-07 - browser-level test. Report these metrics separately from HTTP metrics.
// run: k6 run tests/login/login_browser.js
import { browser } from 'k6/browser';
import { check } from 'k6';
import { userForVu } from '../../lib/config.js';
import { BASE_URL, APP_PATH } from '../../lib/config.js';
import { buildSummary } from '../../lib/summary.js';

export const options = {
  scenarios: {
    ui: { executor: 'shared-iterations', vus: 1, iterations: 10, options: { browser: { type: 'chromium' } } },
  },
  thresholds: {
    browser_web_vital_lcp: ['p(95)<3000'],
    browser_web_vital_fcp: ['p(95)<1800'],
    browser_web_vital_ttfb: ['p(95)<800'],
    checks: ['rate>0.99'],
  },
};

export default async function () {
  const u = userForVu();
  const page = await browser.newPage();
  try {
    await page.goto(`${BASE_URL}${APP_PATH}/auth/login`, { waitUntil: 'networkidle' });
    await page.locator('input[name="username"]').type(u.u);
    await page.locator('input[name="password"]').type(u.p);
    await Promise.all([page.waitForNavigation(), page.locator('button[type="submit"]').click()]);
    check(page, { 'browser: reached dashboard': (p) => p.url().indexOf('/dashboard') !== -1 });
  } finally {
    await page.close();
  }
}

export const handleSummary = buildSummary('login_browser');
