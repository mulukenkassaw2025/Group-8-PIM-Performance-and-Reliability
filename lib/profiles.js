import exec from 'k6/execution';

// Load table copied from your "Performance Test Cases" sheet. Edit numbers here, not in the tests.
const std = (vus, ramp, total, p95) => ({ kind: 'std', vus, ramp, total, p95 });
const stress = (steps, p95) => ({ kind: 'stress', steps, p95 });
const recovery = (base, peak, p95) => ({ kind: 'recovery', base, peak, p95 });

export const LOAD = {
  login: {
    baseline: std(1, '0s', '2m', 1500), concurrent: std(5, '30s', '3m', 1500), invalid: std(5, '30s', '3m', 1500),
    endurance: std(10, '2m', '30m', 2000), stress: stress([10, 20, 40, 60, 80], 5000), recovery: recovery(5, 20, 1500),
  },
  add_employee: {
    baseline: std(1, '0s', '2m', 2000), concurrent: std(5, '30s', '3m', 2500), duplicate: std(5, '30s', '3m', 2000),
    integrity: std(10, '1m', '5m', 3000), endurance: std(5, '2m', '30m', 3000),
    stress: stress([5, 10, 20, 40, 60], 6000), recovery: recovery(5, 20, 3000),
  },
  employee_list: {
    baseline: std(1, '0s', '2m', 800), search: std(10, '1m', '5m', 1200), filter: std(10, '1m', '5m', 1200),
    pagination: std(20, '3m', '10m', 1500), endurance: std(10, '2m', '30m', 1200),
    stress: stress([10, 20, 40, 60, 80], 5000), recovery: recovery(5, 20, 1500),
  },
  integrated: {
    read80: std(15, '2m', '10m', 1500), write70: std(15, '2m', '10m', 2000),
  },
};

const sec = (s) => { const m = /^(\d+)(s|m)$/.exec(s); return m[2] === 'm' ? +m[1] * 60 : +m[1]; };
const stage = (d, t) => ({ duration: d, target: t });

function stagesFor(spec) {
  if (spec.kind === 'stress') {
    return spec.steps.reduce((a, v) => a.concat([stage('2m', v), stage('3m', v)]), []);
  }
  if (spec.kind === 'recovery') {
    // 2 min baseline, 2 min ramp, 5 min peak, drop, 5 min recovery (=14 min)
    return [stage('2m', spec.base), stage('2m', spec.peak), stage('5m', spec.peak), stage('1s', spec.base), stage('5m', spec.base)];
  }
  const hold = sec(spec.total) - sec(spec.ramp);
  const st = [];
  if (sec(spec.ramp) > 0) st.push(stage(spec.ramp, spec.vus));
  st.push(stage(`${hold}s`, spec.vus));
  return st;
}

function startVus(spec) {
  if (spec.kind === 'stress') return spec.steps[0];
  if (spec.kind === 'recovery') return spec.base;
  return sec(spec.ramp) > 0 ? 1 : spec.vus;
}

// Tag every request with the test phase so Grafana can compare baseline vs peak vs recovery, first vs last 10 min.
function phaseOf(spec) {
  const t = exec.instance.currentTestRunDuration / 1000;
  if (spec.kind === 'stress') return `step${Math.min(Math.floor(t / 300), spec.steps.length - 1) + 1}`;
  if (spec.kind === 'recovery') return t < 120 ? 'baseline' : t < 240 ? 'ramp' : t < 540 ? 'peak' : 'recovery';
  if (sec(spec.total) >= 1800) return t < 600 ? 'first10' : t >= sec(spec.total) - 600 ? 'last10' : 'middle';
  return 'steady';
}

export function makePlan(component, profile, extra) {
  const spec = (LOAD[component] || {})[profile];
  if (!spec) throw new Error(`Unknown PROFILE "${profile}" for ${component}. Options: ${Object.keys(LOAD[component] || {}).join(', ')}`);
  const x = extra || {};
  const thresholds = {
    // Abort conditions from the test plan: error rate > 5% for 1 min, or p95 > 8 s for 1 min
    http_req_failed: [{ threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '1m' }],
    http_req_duration: [{ threshold: 'p(95)<8000', abortOnFail: true, delayAbortEval: '1m' }],
    checks: ['rate>0.99'],
  };
  (x.modules || [component]).forEach((m) => {
    thresholds[`http_req_duration{module:${m}}`] = [`p(95)<${spec.p95}`];
  });
  if (spec.kind === 'recovery') thresholds['http_req_duration{phase:recovery}'] = [`p(95)<${spec.p95}`];
  Object.assign(thresholds, x.thresholds || {});
  return {
    spec,
    phase: () => phaseOf(spec),
    options: {
      scenarios: {
        main: {
          executor: 'ramping-vus', startVUs: startVus(spec), stages: stagesFor(spec),
          gracefulRampDown: '30s', gracefulStop: '30s',
        },
      },
      thresholds,
      tags: { component, profile },
    },
  };
}
