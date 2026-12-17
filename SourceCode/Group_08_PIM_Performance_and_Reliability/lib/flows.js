import http from 'k6/http';
import exec from 'k6/execution';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import { API_URL, RUN_ID, userForVu } from '../config/config.js';
import { login } from './auth.js';

export const employeesCreated = new Counter('employees_created');
export const employeesPersisted = new Counter('employees_persisted');
export const employeesMissing = new Counter('employees_missing');
export const integrityFailures = new Counter('integrity_failures');

const LIST_BASE = {
  model: 'detailed',
  includeEmployees: 'onlyCurrent',
  sortField: 'employee.employeeId',
  sortOrder: 'ASC',
};
let sessionReady = false;

function jsonBody(response) {
  try {
    return response.json();
  } catch (error) {
    return null;
  }
}

function queryString(values) {
  return Object.keys(values)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(values[key])}`)
    .join('&');
}

function listPath(parameters) {
  return `/pim/employees?${queryString(Object.assign({}, LIST_BASE, parameters))}`;
}

function apiRequest(method, path, body, tags, acceptedStatuses) {
  const statuses = (acceptedStatuses || [200]).slice();
  [401, 403].forEach((status) => {
    if (!statuses.includes(status)) statuses.push(status);
  });
  const params = {
    tags,
    headers: { Accept: 'application/json' },
    responseCallback: http.expectedStatuses.apply(null, statuses),
  };

  function sendRequest() {
    if (method === 'POST') {
      params.headers['Content-Type'] = 'application/json';
      return http.post(`${API_URL}${path}`, JSON.stringify(body), params);
    }
    return http.get(`${API_URL}${path}`, params);
  }

  let response = sendRequest();
  if (response.status === 401 || response.status === 403) {
    sessionReady = false;
    if (ensureSession(tags)) {
      response = sendRequest();
    }
  }
  if (response.status === 401 || response.status === 403) sessionReady = false;
  return response;
}

export function think(minSeconds, maxSeconds) {
  sleep(minSeconds + Math.random() * ((maxSeconds || minSeconds) - minSeconds));
}

export function ensureSession(tags) {
  if (sessionReady) return true;
  const account = userForVu();
  sessionReady = login(account.username, account.password, tags);
  return sessionReady;
}

function abortIfUnauthenticated() {
  const account = userForVu(1);
  if (!login(account.username, account.password, { module: 'setup', transaction: 'setup_login' })) {
    exec.test.abort('Setup authentication failed; check the OrangeHRM URL and test account');
  }
}

function listResponse(parameters, tags) {
  return apiRequest('GET', listPath(parameters), null, tags);
}

export function loadSeeds(requireFilters) {
  abortIfUnauthenticated();
  const response = listResponse({ limit: 100, offset: 0 }, {
    module: 'setup',
    transaction: 'seed_employee_list',
  });
  const body = jsonBody(response);
  if (!check(response, {
    'setup employee list is available': (result) => result.status === 200,
    'setup employee list contains records': () => !!body && Array.isArray(body.data) && body.data.length > 0,
  }, { module: 'setup', transaction: 'seed_employee_list' })) {
    exec.test.abort('Setup could not load employees; create the seed dataset and verify PIM access');
  }

  const seeds = body.data.map((employee) => ({
    empNumber: employee.empNumber,
    employeeId: employee.employeeId,
    firstName: employee.firstName,
    lastName: employee.lastName,
  }));
  const filters = [];
  if (requireFilters) {
    [
      ['employmentStatusId', 'empStatus'],
      ['jobTitleId', 'jobTitle'],
      ['subunitId', 'subunit'],
    ].forEach((definition) => {
      const [parameter, field] = definition;
      const knownIds = {};
      body.data.forEach((employee) => {
        const option = employee[field];
        if (option && option.id && !knownIds[option.id]) {
          knownIds[option.id] = true;
          filters.push({ parameter, field, id: option.id });
        }
      });
    });
  }
  if (requireFilters && !filters.length) {
    exec.test.abort('Seed employees do not expose filter fields; add employment status, job title, or subunit data');
  }
  return {
    seeds,
    filters,
    total: body.meta && Number(body.meta.total) ? Number(body.meta.total) : seeds.length,
  };
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function listFlow(extraTags) {
  const tags = Object.assign({}, extraTags || {}, { module: 'employee_list', transaction: 'list' });
  const response = listResponse({ limit: 50, offset: 0 }, tags);
  const body = jsonBody(response);
  check(response, {
    'employee list request succeeds': (result) => result.status === 200,
    'employee list has records': () => !!body && Array.isArray(body.data) && body.data.length > 0,
    'employee list records have IDs': () =>
      !!body && Array.isArray(body.data) &&
      body.data.every((employee) => employee.empNumber !== null && employee.empNumber !== undefined),
  }, tags);
}

export function searchFlow(data, extraTags) {
  const seed = randomItem(data.seeds);
  const term = seed.employeeId && Math.random() < 0.5
    ? seed.employeeId
    : `${seed.firstName} ${seed.lastName}`;
  const tags = Object.assign({}, extraTags || {}, { module: 'employee_search', transaction: 'search' });
  const response = listResponse({ limit: 50, offset: 0, nameOrId: term }, tags);
  const body = jsonBody(response);
  check(response, {
    'employee search request succeeds': (result) => result.status === 200,
    'employee search returns the selected employee': () =>
      !!body && Array.isArray(body.data) && body.data.some((employee) => employee.empNumber === seed.empNumber),
  }, tags);
}

export function filterFlow(data, extraTags) {
  const filter = randomItem(data.filters);
  const tags = Object.assign({}, extraTags || {}, { module: 'employee_filter', transaction: 'filter' });
  const parameters = { limit: 50, offset: 0 };
  parameters[filter.parameter] = filter.id;
  const response = listResponse(parameters, tags);
  const body = jsonBody(response);
  check(response, {
    'employee filter request succeeds': (result) => result.status === 200,
    'filtered employees match the selected filter': () =>
      !!body && Array.isArray(body.data) &&
      body.data.length > 0 &&
      body.data.every((employee) => employee[filter.field] &&
        String(employee[filter.field].id) === String(filter.id)),
  }, tags);
}

export function paginationFlow(data, extraTags) {
  const tags = Object.assign({}, extraTags || {}, { module: 'employee_pagination', transaction: 'pagination' });
  const limit = randomItem([10, 20, 50]);
  const pageCount = Math.max(1, Math.ceil(data.total / limit));
  const page = Math.floor(Math.random() * pageCount);
  const firstResponse = listResponse({ limit, offset: page * limit }, tags);
  const firstBody = jsonBody(firstResponse);
  const firstOk = check(firstResponse, {
    'employee page request succeeds': (result) => result.status === 200,
    'employee page has expected records': () =>
      !!firstBody && Array.isArray(firstBody.data) && firstBody.data.length > 0,
  }, tags);
  if (!firstOk || page + 1 >= pageCount) return;

  const nextResponse = listResponse({ limit, offset: (page + 1) * limit }, tags);
  const nextBody = jsonBody(nextResponse);
  check(nextResponse, {
    'next employee page request succeeds': (result) => result.status === 200,
    'adjacent employee pages contain no duplicate records': () => {
      if (!nextBody || !Array.isArray(nextBody.data)) return false;
      const currentIds = {};
      firstBody.data.forEach((employee) => { currentIds[employee.empNumber] = true; });
      return nextBody.data.every((employee) => !currentIds[employee.empNumber]);
    },
  }, tags);
}

function paddedNumber(value, width) {
  return String(value).padStart(width, '0');
}

export function newEmployeeId() {
  return `${RUN_ID}${paddedNumber(__VU, 2)}${paddedNumber(__ITER, 4)}`.toUpperCase();
}

function employeePayload(employeeId) {
  return {
    firstName: `Perf${paddedNumber(__VU, 2)}${paddedNumber(__ITER, 3)}`,
    middleName: '',
    lastName: `Test${RUN_ID}`,
    empPicture: null,
    employeeId,
  };
}

export function addEmployeeFlow(extraTags) {
  const employeeId = newEmployeeId();
  const tags = Object.assign({}, extraTags || {}, { module: 'add_employee', transaction: 'create_employee' });
  const response = apiRequest('POST', '/pim/employees', employeePayload(employeeId), tags);
  const body = jsonBody(response);
  check(response, {
    'employee creation request succeeds': (result) => result.status === 200,
    'employee creation returns an employee number': () => !!body && !!body.data && !!body.data.empNumber,
    'employee creation returns the requested ID': () => !!body && !!body.data && body.data.employeeId === employeeId,
  }, tags);
  if (response.status !== 200) return;
  if (!body || !body.data || !body.data.empNumber || body.data.employeeId !== employeeId) {
    integrityFailures.add(1);
    exec.test.abort(`Employee creation response did not confirm the requested ID ${employeeId}`);
  }

  employeesCreated.add(1);
  const verifyTags = Object.assign({}, extraTags || {}, { module: 'add_employee', transaction: 'verify_employee' });
  const verifyResponse = apiRequest(
    'GET',
    `/pim/employees/${encodeURIComponent(body.data.empNumber)}/personal-details`,
    null,
    verifyTags,
  );
  const verifyBody = jsonBody(verifyResponse);
  const persisted = check(verifyResponse, {
    'created employee is persisted with the same ID': () =>
      !!verifyBody && !!verifyBody.data && verifyBody.data.employeeId === employeeId,
  }, verifyTags);
  if (persisted) {
    employeesPersisted.add(1);
    return;
  }

  employeesMissing.add(1);
  integrityFailures.add(1);
  exec.test.abort(`Employee ${employeeId} was created but could not be verified`);
}

export function seedDuplicateTarget() {
  abortIfUnauthenticated();
  const employeeId = `${RUN_ID}DUP00`.toUpperCase();
  const tags = { module: 'setup', transaction: 'seed_duplicate_employee' };
  const response = apiRequest('POST', '/pim/employees', {
    firstName: 'Duplicate',
    middleName: '',
    lastName: `Target${RUN_ID}`,
    empPicture: null,
    employeeId,
  }, tags);
  const body = jsonBody(response);
  if (!check(response, {
    'duplicate-test employee was created': (result) =>
      result.status === 200 && !!body && !!body.data && !!body.data.empNumber &&
      body.data.employeeId === employeeId,
  }, tags)) {
    exec.test.abort('Could not create the duplicate-test employee; use a new RUN_ID and verify PIM write access');
  }
  return { employeeId, empNumber: body.data.empNumber };
}

export function duplicateFlow(target, extraTags) {
  const tags = Object.assign({}, extraTags || {}, { module: 'add_employee', transaction: 'duplicate_employee_id' });
  const response = apiRequest('POST', '/pim/employees', employeePayload(target.employeeId), tags, [200, 400, 409, 422]);
  const rejected = check(response, {
    'duplicate employee ID is rejected': (result) => result.status === 400 || result.status === 409 || result.status === 422,
  }, tags);
  if (!rejected) {
    integrityFailures.add(1);
    exec.test.abort('The application accepted a duplicate employee ID');
  }

  const verifyTags = Object.assign({}, extraTags || {}, { module: 'add_employee', transaction: 'verify_duplicate_target' });
  const verifyResponse = apiRequest(
    'GET',
    `/pim/employees/${encodeURIComponent(target.empNumber)}/personal-details`,
    null,
    verifyTags,
  );
  const body = jsonBody(verifyResponse);
  const unchanged = check(verifyResponse, {
    'original duplicate-test employee remains unchanged': () =>
      !!body && !!body.data && body.data.employeeId === target.employeeId && body.data.firstName === 'Duplicate',
  }, verifyTags);
  if (!unchanged) {
    integrityFailures.add(1);
    exec.test.abort('Duplicate-ID validation changed or lost the original employee');
  }
}
