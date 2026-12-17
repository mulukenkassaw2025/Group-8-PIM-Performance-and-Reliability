import { makePlan } from '../../lib/profiles.js';
import { requireUsers } from '../../config/config.js';
import { buildSummary } from '../../lib/summary.js';
import {
  ensureSession,
  filterFlow,
  listFlow,
  loadSeeds,
  paginationFlow,
  searchFlow,
  think,
} from '../../lib/flows.js';

const PROFILE = __ENV.PROFILE || 'baseline';
const MODULES = {
  search: ['employee_search'],
  filter: ['employee_filter'],
  pagination: ['employee_pagination'],
};

const plan = makePlan('employee_list', PROFILE, MODULES[PROFILE]);

export const options = plan.options;

requireUsers();

export function setup() {
  return loadSeeds(PROFILE === 'filter' || PROFILE === 'endurance');
}

export default function (data) {
  const tags = { phase: plan.phase() };
  if (!ensureSession(tags)) {
    think(1);
    return;
  }
  switch (PROFILE) {
    case 'search':
      searchFlow(data, tags);
      break;

    case 'filter':
      filterFlow(data, tags);
      break;

    case 'pagination':
      paginationFlow(data, tags);
      break;

    case 'endurance': {
      const choice = Math.random();
      if (choice < 0.4) listFlow(tags);
      else if (choice < 0.6) searchFlow(data, tags);
      else if (choice < 0.8) filterFlow(data, tags);
      else paginationFlow(data, tags);
      break;
    }

    default:
      listFlow(tags);
  }

  think(1);
}

export const handleSummary = buildSummary(`employee_list_${PROFILE}`);