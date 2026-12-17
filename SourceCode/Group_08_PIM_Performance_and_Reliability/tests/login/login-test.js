import { makePlan } from '../../lib/profiles.js';
import { login, rejectInvalidLogin } from '../../lib/auth.js';
import { requireUsers, userForVu } from '../../config/config.js';
import { buildSummary } from '../../lib/summary.js';
import { think } from '../../lib/flows.js';
import { Rate } from 'k6/metrics';

const PROFILE = __ENV.PROFILE || 'baseline';
const plan = makePlan('login', PROFILE);
const businessSuccess = new Rate('business_success');

const thresholds = Object.assign({}, plan.options.thresholds);

if (PROFILE !== 'invalid') {
  thresholds.business_success = ['rate>=0.99'];
}

export const options = Object.assign({}, plan.options, { thresholds });

if (PROFILE !== 'invalid') requireUsers();

export default function () {
  const tags = { phase: plan.phase() };
  if (PROFILE === 'invalid') {
    rejectInvalidLogin(tags);
  } else {
    const account = userForVu();
    const loginSuccess = login(account.username, account.password, tags);
    businessSuccess.add(loginSuccess);
  }
  think(1, PROFILE === 'endurance' ? 3 : 1);
}

export const handleSummary = buildSummary(`login_${PROFILE}`);