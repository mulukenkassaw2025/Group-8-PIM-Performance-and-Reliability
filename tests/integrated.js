// TC-INT-01 (PROFILE=read80)  /  TC-INT-02 (PROFILE=write70)
// run: k6 run -e RUN_ID=b01 -e PROFILE=read80 tests/integrated.js
import { makePlan } from '../lib/profiles.js';
import { requireRunId } from '../lib/config.js';
import { buildSummary } from '../lib/summary.js';
import { ensureSession, loadSeeds, listFlow, searchFlow, filterFlow, paginationFlow, addEmployeeFlow, think, INTEGRITY_THRESHOLDS } from '../lib/flows.js';

requireRunId();
const PROFILE = __ENV.PROFILE || 'read80';
const writeRatio = PROFILE === 'write70' ? 0.7 : 0.2;
const readP95 = PROFILE === 'write70' ? 2000 : 1500;
const writeP95 = PROFILE === 'write70' ? 4000 : 3500;

const plan = makePlan('integrated', PROFILE, {
  modules: [],
  thresholds: Object.assign({
    'http_req_duration{kind:read}': [`p(95)<${readP95}`],
    'http_req_duration{kind:write}': [`p(95)<${writeP95}`],
    'http_req_duration{module:login}': ['p(95)<2500'],
  }, INTEGRITY_THRESHOLDS),
});
export const options = plan.options;

export function setup() { return loadSeeds(); }

export default function (data) {
  const tags = { phase: plan.phase() };
  if (!ensureSession(tags)) { think(1); return; } // login once per VU
  if (Math.random() < writeRatio) {
    addEmployeeFlow(tags);
  } else {
    const r = Math.random();
    if (r < 0.25) listFlow(tags); else if (r < 0.5) searchFlow(data, tags);
    else if (r < 0.75) filterFlow(data, tags); else paginationFlow(data, tags);
  }
  think(1);
}

export const handleSummary = buildSummary(`integrated_${PROFILE}_${__ENV.RUN_ID}`);
