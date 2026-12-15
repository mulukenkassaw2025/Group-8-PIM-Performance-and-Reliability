// TC-LIST-01..06   run: k6 run -e PROFILE=search tests/employee-list/employee-list-test.js
import { makePlan } from '../../lib/profiles.js';
import { buildSummary } from '../../lib/summary.js';
import { ensureSession, loadSeeds, listFlow, searchFlow, filterFlow, paginationFlow, think } from '../../lib/flows.js';

const PROFILE = __ENV.PROFILE || 'baseline';
const modules = { search: ['employee_search'], filter: ['employee_filter'], pagination: ['employee_pagination'] };
const plan = makePlan('employee_list', PROFILE, { modules: modules[PROFILE] || ['employee_list'] });
export const options = plan.options;

export function setup() { return loadSeeds(); }

export default function (data) {
  const tags = { phase: plan.phase() };
  if (!ensureSession(tags)) { think(1); return; }
  switch (PROFILE) {
    case 'search': searchFlow(data, tags); break;
    case 'filter': filterFlow(data, tags); break;
    case 'pagination': paginationFlow(data, tags); break;
    case 'endurance': { // mix 40% list, 20% search, 20% filter, 20% pagination
      const r = Math.random();
      if (r < 0.4) listFlow(tags); else if (r < 0.6) searchFlow(data, tags);
      else if (r < 0.8) filterFlow(data, tags); else paginationFlow(data, tags);
      break;
    }
    default: listFlow(tags);
  }
  think(1);
}

export const handleSummary = buildSummary(`employee_list_${PROFILE}`);
