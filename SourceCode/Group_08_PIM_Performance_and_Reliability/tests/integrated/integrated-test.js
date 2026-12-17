import { makePlan } from '../../lib/profiles.js';
import { requireRunId, requireUsers } from '../../config/config.js';
import { buildSummary } from '../../lib/summary.js';
import {
  addEmployeeFlow,
  ensureSession,
  listFlow,
  loadSeeds,
  think,
} from '../../lib/flows.js';

const PROFILE = __ENV.PROFILE || 'write_intensive';
const plan = makePlan('integrated', PROFILE, ['employee_list', 'add_employee']);

const isReadIntensive = PROFILE === 'read_intensive';
if (PROFILE !== 'read_intensive' && PROFILE !== 'write_intensive') {
  throw new Error('PROFILE must be read_intensive or write_intensive');
}

const thresholds = Object.assign({}, plan.options.thresholds, {
  http_req_failed: [
    { threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '1m' },
    'rate<0.01',
  ],
  'http_req_duration{module:employee_list}': [
    `p(95)<${isReadIntensive ? 1500 : 2000}`,
  ],
  'http_req_duration{module:add_employee}': [
    `p(95)<${isReadIntensive ? 3500 : 4000}`,
  ],
  iterations: [`rate>${isReadIntensive ? 12 : 8}`],
  integrity_failures: [{ threshold: 'count==0', abortOnFail: true }],
  employees_missing: [{ threshold: 'count==0', abortOnFail: true }],
});

export const options = Object.assign({}, plan.options, {
  thresholds,
  tags: Object.assign({}, plan.options.tags, { profile: PROFILE }),
});

requireRunId();
requireUsers();

export function setup() {
  return loadSeeds(false);
}

export default function (data) {
  const tags = { phase: plan.phase() };
  if (!ensureSession(tags)) {
    think(1);
    return;
  }

  const operation = __ITER % 10;
  if (isReadIntensive) {
    if (operation < 8) listFlow(tags);
    else addEmployeeFlow(tags);
  } else {
    if (operation < 7) addEmployeeFlow(tags);
    else listFlow(tags);
  }

  think(1);
}

export const handleSummary = buildSummary(`integrated_${PROFILE}_${__ENV.RUN_ID}`);
