// TC-EMP-01..07   run: k6 run -e RUN_ID=a01 -e PROFILE=concurrent tests/add-employee/add-employee-test.js
import { makePlan } from '../../lib/profiles.js';
import { requireRunId } from '../../lib/config.js';
import { buildSummary } from '../../lib/summary.js';
import { ensureSession, addEmployeeFlow, duplicateFlow, seedDuplicateTarget, think, INTEGRITY_THRESHOLDS } from '../../lib/flows.js';

requireRunId();
const PROFILE = __ENV.PROFILE || 'baseline';
const plan = makePlan('add_employee', PROFILE, { thresholds: INTEGRITY_THRESHOLDS });
export const options = plan.options;

export function setup() {
  return PROFILE === 'duplicate' ? seedDuplicateTarget() : null;
}

export default function (target) {
  const tags = { phase: plan.phase() };
  if (!ensureSession(tags)) { think(1); return; }
  if (PROFILE === 'duplicate') duplicateFlow(target, tags); else addEmployeeFlow(tags);
  think(2, PROFILE === 'endurance' ? 5 : 2);
}

export const handleSummary = buildSummary(`add_employee_${PROFILE}_${__ENV.RUN_ID}`);
