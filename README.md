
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

The independent test scripts can be executed using:

```bash
npm run test:login
npm run test:add-employee
npm run test:employee-list
```

## 7. Test Environment

The OrangeHRM application will run locally using Docker.

The application URL and authentication credentials will be provided through environment variables.

## 8. Performance Monitoring

Grafana Cloud k6 will be used to visualize:

- Response time
- Request throughput
- HTTP request failures
- Virtual users
- Threshold violations

## 9. Project Deliverables

- Performance Test Plan
- Excel Performance Test Cases
- Three independent k6 test scripts
- Four workload scenario results
- Grafana Cloud dashboards
- Employee data integrity verification
- Final Performance Test Report
