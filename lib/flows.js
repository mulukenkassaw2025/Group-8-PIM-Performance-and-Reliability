import http from 'k6/http';
import exec from 'k6/execution';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import { PREFIX, RUN_ID, userForVu } from './config.js';
import { login } from './auth.js';

export const employeesCreated = new Counter('employees_created');
export const employeesPersisted = new Counter('employees_persisted');
export const employeesMissing = new Counter('employees_missing');
export const integrityFailures = new Counter('integrity_failures');

export const INTEGRITY_THRESHOLDS = {
  integrity_failures: [{ threshold: 'count==0', abortOnFail: true }],
  employees_missing: [{ threshold: 'count==0', abortOnFail: true }],
};

const API = `${PREFIX}/api/v2`;
let ready = false; // per-VU: logged in once, session cookie lives in the VU cookie jar

const json = (r) => { try { return r.json(); } catch (e) { return null; } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const b36 = (n, w) => n.toString(36).padStart(w, '0');

export function think(min, max) { sleep(min + Math.random() * ((max || min) - min)); }

export function ensureSession(extra) {
  if (ready) return true;
  const u = userForVu();
  ready = login(u.u, u.p, extra);
  return ready;
}

function call(method, path, body, tags, okStatuses) {
  const params = {
    tags, headers: { Accept: 'application/json' },
    responseCallback: http.expectedStatuses.apply(null, okStatuses || [200]),
  };
  let res;
  if (method === 'POST') {
    params.headers['Content-Type'] = 'application/json';
    res = http.post(`${API}${path}`, JSON.stringify(body), params);
  } else {
    res = http.get(`${API}${path}`, params);
  }
  if (res.status === 401 || res.status === 403) ready = false; // session lost -> re-login next iteration
  return res;
}

const qs = (o) => Object.keys(o).map((k) => `${k}=${encodeURIComponent(o[k])}`).join('&');
const LIST_BASE = { model: 'detailed', includeEmployees: 'onlyCurrent', sortField: 'employee.employeeId', sortOrder: 'ASC' };
const listUrl = (p) => `/pim/employees?${qs(Object.assign({}, LIST_BASE, p))}`;

// ---------- seed data (runs in setup) ----------
export function loadSeeds() {
  const u = userForVu();
  if (!login(u.u, u.p)) exec.test.abort('setup: login failed - check BASE_URL / credentials');
  const res = call('GET', listUrl({ limit: 100, offset: 0 }), null, { module: 'setup', name: 'seed list' });
  const body = json(res);
  if (!body || !body.data || !body.data.length) exec.test.abort('setup: no employees found - create the 100 seed employees first');
  const seeds = body.data.map((e) => ({ empNumber: e.empNumber, employeeId: e.employeeId, firstName: e.firstName, lastName: e.lastName }));
  const filters = [];
  [['employmentStatusId', '/admin/employment-statuses', 'empStatus'],
   ['jobTitleId', '/admin/job-titles', 'jobTitle'],
   ['subunitId', '/admin/subunits', 'subunit']].forEach((f) => {
    const r = json(call('GET', f[1], null, { module: 'setup', name: 'seed filters' }));
    if (r && r.data) r.data.slice(0, 5).forEach((x) => filters.push({ param: f[0], id: x.id, field: f[2] }));
  });
  return { seeds, filters, total: body.meta ? body.meta.total : seeds.length };
}

// ---------- read flows ----------
export function listFlow(extra) {
  const t = Object.assign({ module: 'employee_list', kind: 'read', name: 'GET employees list' }, extra);
  const r = call('GET', listUrl({ limit: 50, offset: 0 }), null, t);
  const b = json(r);
  check(r, {
    'list: 200': (x) => x.status === 200,
    'list: has records': () => !!b && Array.isArray(b.data) && b.data.length > 0,
    'list: records valid': () => !!b && b.data.every((e) => e.empNumber && e.employeeId),
  }, t);
}

export function searchFlow(data, extra) {
  const t = Object.assign({ module: 'employee_search', kind: 'read', name: 'GET employees search' }, extra);
  const s = pick(data.seeds);
  const term = Math.random() < 0.5 ? `${s.firstName} ${s.lastName}` : s.employeeId;
  const r = call('GET', listUrl({ limit: 50, offset: 0, nameOrId: term }), null, t);
  const b = json(r);
  check(r, {
    'search: 200': (x) => x.status === 200,
    'search: expected employee returned': () => !!b && Array.isArray(b.data) && b.data.some((e) => e.empNumber === s.empNumber),
  }, t);
}

export function filterFlow(data, extra) {
  const t = Object.assign({ module: 'employee_filter', kind: 'read', name: 'GET employees filter' }, extra);
  if (!data.filters.length) return listFlow(extra);
  const f = pick(data.filters);
  const p = { limit: 50, offset: 0 }; p[f.param] = f.id;
  const r = call('GET', listUrl(p), null, t);
  const b = json(r);
  check(r, {
    'filter: 200': (x) => x.status === 200,
    'filter: all rows match criteria': () => !!b && Array.isArray(b.data) && b.data.every((e) => e[f.field] && String(e[f.field].id) === String(f.id)),
  }, t);
}

export function paginationFlow(data, extra) {
  const t = Object.assign({ module: 'employee_pagination', kind: 'read', name: 'GET employees page' }, extra);
  const limit = pick([10, 20, 50]);
  const pages = Math.max(1, Math.ceil(data.total / limit));
  const pg = Math.floor(Math.random() * Math.max(pages - 1, 1)); // pg and pg+1 both exist when pages > 1
  const r1 = call('GET', listUrl({ limit, offset: pg * limit }), null, t);
  const b1 = json(r1);
  const expected1 = Math.min(limit, data.total - pg * limit);
  check(r1, {
    'page: 200': (x) => x.status === 200,
    'page: expected row count': () => !!b1 && b1.data.length >= Math.min(expected1, 1),
  }, t);
  if (pages > 1 && b1 && b1.data) {
    const r2 = call('GET', listUrl({ limit, offset: (pg + 1) * limit }), null, t);
    const b2 = json(r2);
    check(r2, {
      'page: next page has no duplicate rows': () => {
        if (!b2 || !b2.data) return false;
        const ids = {}; b1.data.forEach((e) => { ids[e.empNumber] = 1; });
        return !b2.data.some((e) => ids[e.empNumber]);
      },
    }, t);
  }
}

// ---------- write flows ----------
export function newEmployeeId() { // OrangeHRM limits employee ID to 10 chars: 3 + 2 + 4 = 9
  return `${RUN_ID}${b36(__VU, 2)}${b36(__ITER, 4)}`.toUpperCase();
}

export function addEmployeeFlow(extra) {
  const id = newEmployeeId();
  const t = Object.assign({ module: 'add_employee', kind: 'write', name: 'POST employee' }, extra);
  const payload = { firstName: `U${__VU}I${__ITER}`, middleName: '', lastName: `Perf${RUN_ID}`, empPicture: null, employeeId: id };
  const r = call('POST', '/pim/employees', payload, t);
  const b = json(r);
  const created = check(r, {
    'add: 200': (x) => x.status === 200,
    'add: empNumber returned': () => !!b && !!b.data && !!b.data.empNumber,
    'add: employeeId echoed': () => !!b && !!b.data && b.data.employeeId === id,
  }, t);
  if (!created) return null;
  employeesCreated.add(1);
  // Read-after-write: the record must be retrievable immediately
  const vt = { module: 'add_employee', kind: 'verify', name: 'GET employee verify' };
  const v = call('GET', `/pim/employees/${b.data.empNumber}/personal-details`, null, vt);
  const vb = json(v);
  const ok = check(v, { 'verify: persisted with same ID': () => !!vb && !!vb.data && vb.data.employeeId === id }, vt);
  if (ok) employeesPersisted.add(1); else { employeesMissing.add(1); integrityFailures.add(1); }
  return id;
}

export function seedDuplicateTarget() { // runs in setup: one known employee for the duplicate-ID test
  const u = userForVu();
  if (!login(u.u, u.p)) exec.test.abort('setup: login failed');
  const id = `${RUN_ID}DUP00`.toUpperCase();
  const r = call('POST', '/pim/employees', { firstName: 'Dup', middleName: '', lastName: `Target${RUN_ID}`, empPicture: null, employeeId: id }, { module: 'setup', name: 'seed dup' });
  const b = json(r);
  if (!b || !b.data) exec.test.abort('setup: could not create duplicate-test employee');
  return { id, empNumber: b.data.empNumber };
}

export function duplicateFlow(target, extra) {
  const t = Object.assign({ module: 'add_employee', kind: 'write', name: 'POST employee (duplicate ID)' }, extra);
  const r = call('POST', '/pim/employees', { firstName: 'Copy', middleName: '', lastName: 'Cat', empPicture: null, employeeId: target.id }, t, [200, 400, 422]);
  check(r, { 'duplicate ID rejected (4xx, not created)': (x) => x.status === 400 || x.status === 422 }, t);
  const vt = { module: 'add_employee', kind: 'verify', name: 'GET employee verify' };
  const v = call('GET', `/pim/employees/${target.empNumber}/personal-details`, null, vt);
  const vb = json(v);
  const ok = check(v, { 'original record unchanged': () => !!vb && vb.data.employeeId === target.id && vb.data.firstName === 'Dup' }, vt);
  if (!ok) integrityFailures.add(1);
}
