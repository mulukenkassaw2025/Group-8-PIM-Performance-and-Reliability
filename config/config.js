
// Application configuration
export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080')
  .replace(/\/+$/, '');

// Login credentials
// Pass these through environment variables when running k6.
export const USERNAME = __ENV.USERNAME || '';
export const PASSWORD = __ENV.PASSWORD || '';

// Performance thresholds
export const THRESHOLDS = {
  http_req_failed: ['rate<0.01'],
};

// Proposed response-time targets from the test plan
export const RESPONSE_TIME_TARGETS = {
  login: 2500,
  addEmployee: 3000,
  employeeList: 2500,
};
