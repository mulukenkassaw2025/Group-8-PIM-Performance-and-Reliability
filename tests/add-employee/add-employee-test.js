
import http from 'k6/http';
import { check, sleep, fail } from 'k6';
import { Counter } from 'k6/metrics';
import { BASE_URL } from '../../config/config.js';

const createdEmployees = new Counter('employees_created');

const CREATE_PATH = __ENV.EMPLOYEE_CREATE_PATH;

export const options = {
  scenarios: {
    employee_registration: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 5 },
        { duration: '1m', target: 5 },
        { duration: '30s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{module:add_employee}': [
      'p(95)<3000',
    ],
  },
};

export default function () {
  if (!CREATE_PATH) {
    fail('Set EMPLOYEE_CREATE_PATH after inspecting OrangeHRM.');
  }

  // TODO: Add the verified authentication/session handling.
  // TODO: Add the verified CSRF token handling.
  // TODO: Replace this placeholder with OrangeHRM's actual
  // employee creation request and payload.

  const employeeNumber =
    `PIM-${__VU}-${__ITER}-${Date.now()}`;

  console.log(`Prepared unique employee ID: ${employeeNumber}`);

  sleep(1);
}
