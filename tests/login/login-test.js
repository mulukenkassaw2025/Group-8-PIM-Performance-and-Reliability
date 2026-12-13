
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, RESPONSE_TIME_TARGETS } from '../../config/config.js';

// Login page URL
const LOGIN_URL = `${BASE_URL}/web/index.php/auth/login`;

// Initial login page availability test
export const options = {
  vus: 5,
  duration: '1m',

  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{module:login}': [
      `p(95)<${RESPONSE_TIME_TARGETS.login}`,
    ],
  },
};

export default function () {
  const response = http.get(LOGIN_URL, {
    tags: {
      module: 'login',
      operation: 'login_page',
    },
  });

  check(response, {
    'Login page returns HTTP 200': (res) => res.status === 200,
    'Login page contains login content': (res) =>
      res.body && res.body.toLowerCase().includes('login'),
  });

  sleep(1);
}
