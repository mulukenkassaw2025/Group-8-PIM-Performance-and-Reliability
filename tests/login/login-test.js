// TC-LOGIN-01..06   run: k6 run -e PROFILE=baseline tests/login/login-test.js
import { loginInvalid, login } from '../../lib/auth.js';
import { userForVu } from '../../lib/config.js';
import { makePlan } from '../../lib/profiles.js';
import { buildSummary } from '../../lib/summary.js';
import { think } from '../../lib/flows.js';

const PROFILE = __ENV.PROFILE || 'baseline';
const plan = makePlan('login', PROFILE);
export const options = plan.options;

export default function () {
  const tags = { phase: plan.phase() };
  if (PROFILE === 'invalid') {
    loginInvalid(`nouser${__VU}`, 'Wrong-Pass-1!', tags);
  } else {
    const u = userForVu();
    login(u.u, u.p, tags);
  }
  think(1, PROFILE === 'endurance' ? 3 : 1);
}

export const handleSummary = buildSummary(`login_${PROFILE}`);
