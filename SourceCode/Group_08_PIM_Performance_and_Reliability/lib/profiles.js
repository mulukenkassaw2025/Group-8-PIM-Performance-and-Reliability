import exec from 'k6/execution';

const standard = (vus, ramp, total, p95) => ({ kind: 'standard', vus, ramp, total, p95 });
const stress = (steps, p95, ramp = '2m', hold = '3m') => ({ kind: 'stress', steps, p95, ramp, hold });
const recovery = (base, peak, p95) => ({ kind: 'recovery', base, peak, p95 });

export const LOAD = {
  login: {
    baseline: standard(1, '0s', '2m', 3000),
    concurrent: standard(5, '30s', '3m', 1500),
    invalid: standard(5, '30s', '3m', 1500),
    endurance: standard(10, '2m', '15m', 2000),
    stress: stress([2, 4, 8, 16], 5000, '1m', '2m'),
    recovery: recovery(5, 20, 1500),
  },
  add_employee: {
    baseline: standard(1, '0s', '2m', 4000),
    concurrent: standard(5, '30s', '3m', 2500),
    duplicate: standard(5, '30s', '3m', 2000),
    integrity: standard(10, '1m', '5m', 3000),
    endurance: standard(5, '2m', '15m', 3000),
    stress: stress([2, 4, 8, 16], 6000, '1m', '2m'),
    recovery: recovery(2, 8, 3000),
  },
  employee_list: {
    baseline: standard(1, '0s', '2m', 6000),
    search: standard(10, '1m', '5m', 1200),
    filter: standard(10, '1m', '5m', 1200),
    pagination: standard(20, '3m', '10m', 1500),
    endurance: standard(10, '2m', '15m', 1200),
    stress: stress([10, 20, 40, 60, 80], 5000),
    recovery: recovery(2, 8, 1500),
  },
  integrated: {
    read_intensive: standard(15, '2m', '10m', 3500),
    write_intensive: standard(15, '2m', '10m', 4000),
  },
};

function seconds(duration) {
  const match = /^(\d+)(s|m)$/.exec(duration);
  if (!match) throw new Error(`Unsupported duration "${duration}"`);
  return Number(match[1]) * (match[2] === 'm' ? 60 : 1);
}

function stagesFor(spec) {
  if (spec.kind === 'stress') {
    return spec.steps.flatMap((target) => [
      { duration: spec.ramp, target },
      { duration: spec.hold, target },
    ]);
  }
  if (spec.kind === 'recovery') {
    return [
      { duration: '2m', target: spec.base },
      { duration: '2m', target: spec.peak },
      { duration: '5m', target: spec.peak },
      { duration: '1s', target: spec.base },
      { duration: '5m', target: spec.base },
    ];
  }

  const hold = seconds(spec.total) - seconds(spec.ramp);
  const stages = [];
  if (seconds(spec.ramp) > 0) stages.push({ duration: spec.ramp, target: spec.vus });
  stages.push({ duration: `${hold}s`, target: spec.vus });
  return stages;
}

function phaseFor(spec) {
  const elapsed = exec.instance.currentTestRunDuration / 1000;
  if (spec.kind === 'stress') {
    const stepDuration = seconds(spec.ramp) + seconds(spec.hold);
    return `step${Math.min(Math.floor(elapsed / stepDuration), spec.steps.length - 1) + 1}`;
  }
  if (spec.kind === 'recovery') {
    if (elapsed < 120) return 'baseline';
    if (elapsed < 240) return 'ramp';
    if (elapsed < 540) return 'peak';
    return 'recovery';
  }
  if (seconds(spec.total) >= 1800) {
    if (elapsed < 600) return 'first10';
    if (elapsed >= seconds(spec.total) - 600) return 'last10';
    return 'middle';
  }
  return 'steady';
}

export function makePlan(component, profile, modules) {
  const spec = (LOAD[component] || {})[profile];
  if (!spec) {
    throw new Error(`Unknown PROFILE "${profile}" for ${component}. Available: ${Object.keys(LOAD[component] || {}).join(', ')}`);
  }

  const thresholds = {
    http_req_failed: [{ threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '1m' }],
    http_req_duration: [{ threshold: 'p(95)<8000', abortOnFail: true, delayAbortEval: '1m' }],
    checks: ['rate>0.99'],
  };
  const measuredModules = modules ||
    (component === 'employee_list' && profile === 'endurance'
      ? ['employee_list', 'employee_search', 'employee_filter', 'employee_pagination']
      : [component]);
  measuredModules.forEach((module) => {
    thresholds[`http_req_duration{module:${module}}`] = [`p(95)<${spec.p95}`];
  });
  if (spec.kind === 'recovery') {
    thresholds[`http_req_duration{module:${component},phase:recovery}`] = [`p(95)<${spec.p95}`];
  }
  if (component === 'add_employee') {
    thresholds.integrity_failures = [{ threshold: 'count==0', abortOnFail: true }];
    thresholds.employees_missing = [{ threshold: 'count==0', abortOnFail: true }];
  }

  const startVUs = spec.kind === 'stress' ? spec.steps[0] :
    spec.kind === 'recovery' ? spec.base :
      seconds(spec.ramp) > 0 ? 1 : spec.vus;

  return {
    phase: () => phaseFor(spec),
    options: {
      scenarios: {
        main: {
          executor: 'ramping-vus',
          startVUs,
          stages: stagesFor(spec),
          gracefulRampDown: '30s',
          gracefulStop: '30s',
        },
      },
      thresholds,
      tags: { component, profile },
    },
  };
}
