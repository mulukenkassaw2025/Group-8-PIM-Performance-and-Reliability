import { makePlan } from '../../lib/profiles.js';
import { requireRunId, requireUsers } from '../../config/config.js';
import { buildSummary } from '../../lib/summary.js';
import {
  addEmployeeFlow,
  duplicateFlow,
  ensureSession,
  seedDuplicateTarget,
  think,
} from '../../lib/flows.js';

const PROFILE = __ENV.PROFILE || 'baseline';
const plan = makePlan('add_employee', PROFILE);
export const options = plan.options;

requireRunId();

requireUsers();

export function setup() {
  return PROFILE === 'duplicate' ? seedDuplicateTarget() : null;
}

export default function (target) {
  const tags = { phase: plan.phase() };
  if (!ensureSession(tags)) {
    think(1);
    return;
  }

  if (PROFILE === 'duplicate') duplicateFlow(target, tags);

  else addEmployeeFlow(tags);

  think(2, PROFILE === 'endurance' ? 5 : 2);
}

export const handleSummary = buildSummary(`add_employee_${PROFILE}_${__ENV.RUN_ID}`);