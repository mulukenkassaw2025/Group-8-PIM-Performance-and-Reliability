
# Project 5: PIM Performance and Reliability

**Group 8 – Debre Berhan University**

## 1. Project Overview

This project evaluates the performance, reliability, scalability, and data integrity of the OrangeHRM Open Source application, focusing on its Personnel Information Management (PIM) module.

The testing focuses on three components:

- Login (Authentication)
- Add Employee (Concurrent Registration)
- Employee List (Retrieval, Search, Filtering, and Pagination)

## 2. Objectives

- Measure response time and throughput.
- Evaluate concurrent authentication.
- Test concurrent employee registration using unique IDs.
- Evaluate employee retrieval under different workloads.
- Identify missing and duplicate employee records.
- Evaluate system stability under excessive workloads.
- Measure recovery after workload reduction.
- Verify employee data persistence.

## 3. Technologies

- OrangeHRM Open Source
- Grafana k6
- JavaScript
- Docker
- Grafana Cloud k6
- Excel
- Git and GitHub

## 4. Project Structure

```text
Group-8-PIM-Performance-and-Reliability/
│
├── config/
│   └── config.js
│
├── lib/
│   ├── auth.js
│   ├── flows.js
│   ├── profiles.js
│   └── summary.js
│
├── data/
│
├── documentation/
│
├── results/
│
├── tests/
│   ├── login/
│   │   └── login-test.js
│   │
│   ├── add-employee/
│   │   └── add-employee-test.js
│   │
│   └── employee-list/
│       └── employee-list-test.js
│
├── scripts/
│   └── run-k6.js
│
├── package.json
├── README.md
└── .gitignore
```

## 5. Testing Scenarios

Four workload scenarios will be performed:

1. Baseline Testing
2. Stress Testing
3. Endurance Testing
4. Recovery Testing

## 6. Test Execution

Copy `.env.example` to `.env` and set your OrangeHRM URL and test credentials there. Set `APP_PATH` to the application mount prefix (for example, `/web/index.php`), not the full login URL; the tests append the login and API routes. The npm runner loads `.env` without placing credentials in the command line; `.env` is ignored by Git. Run a component test with:

```powershell
npm run test:login
npm run test:add-employee
npm run test:employee-list
```

Each test defaults to its baseline profile. Select another profile with k6 options:

```powershell
npm run test:login -- -e PROFILE=stress
npm run test:add-employee -- -e RUN_ID=a01 -e PROFILE=concurrent
npm run test:employee-list -- -e PROFILE=search
```

Available profiles follow the Excel cases: login (`baseline`, `concurrent`, `invalid`, `endurance`, `stress`, `recovery`); add employee (`baseline`, `concurrent`, `duplicate`, `integrity`, `endurance`, `stress`, `recovery`); employee list (`baseline`, `search`, `filter`, `pagination`, `endurance`, `stress`, `recovery`). Employee-write runs require a new, unique three-character `RUN_ID` each time. Use `OHRM_USERS=user1:pass1,user2:pass2` in `.env` to rotate among accounts; provide enough accounts for the intended concurrent-user profile.

The scripts use HTTP-level metrics and tag requests by `module`, `transaction`, `profile`, and workload `phase`. Employee registration IDs are generated from `RUN_ID`, VU number, and iteration; every successful creation is immediately retrieved and checked. Expected duplicate-ID rejections are treated as successful negative-test outcomes, while missing records abort the test.

## 7. Grafana Cloud k6

The Cloud commands execute k6 on this computer and stream metrics to the authenticated Grafana Cloud k6 project. They do not run load generators in Grafana Cloud. Authenticate once with `k6 cloud login` and confirm access with `k6 cloud project list`. The Cloud commands use the default project.

```powershell
npm run test:login:cloud -- -e PROFILE=baseline
npm run test:login:cloud -- -e PROFILE=stress
npm run test:add-employee:cloud -- -e PROFILE=concurrent -e RUN_ID=a02
npm run test:employee-list:cloud -- -e PROFILE=search
```

In Grafana Cloud k6, compare runs by component and profile. Review p95 response time, request rate, failed requests, checks, virtual users, and threshold results. Employee-write runs also report created, persisted, missing, and integrity-failure counts. Run recovery profiles separately and compare the recovery phase with the baseline phase. k6 reports request and virtual-user metrics; server CPU, memory, or database utilization requires separate host/container/database monitoring connected to Grafana.

Only run tests against systems you own or are authorized to test. Cloud streaming does not change the target: with `--local-execution`, requests still originate from this computer and reach the configured `BASE_URL`.

## 8. Test Environment

The OrangeHRM application will run locally using Docker.

The application URL and authentication credentials will be provided through environment variables.

## 9. Performance Monitoring

Grafana Cloud k6 will be used to visualize:

- Response time
- Request throughput
- HTTP request failures
- Virtual users
- Threshold violations

## 10. Project Deliverables

- Performance Test Plan
- Excel Performance Test Cases
- Three independent k6 test scripts
- Four workload scenario results
- Grafana Cloud dashboards
- Employee data integrity verification
- Final Performance Test Report
