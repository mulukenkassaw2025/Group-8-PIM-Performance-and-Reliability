# PIM Performance and Reliability Test Execution Report

## 1. Test Scope

The testing validates the performance and reliability of the OrangeHRM PIM module:

- Login and authentication
- Employee creation and persistence
- Employee-list retrieval
- Search, filtering, and pagination behavior
- Baseline, concurrent, stress, endurance, and recovery workloads

The test suite is implemented with k6 JavaScript. Workloads and thresholds are defined in
`lib/profiles.js`. Shared request behavior is implemented in `lib/auth.js` and `lib/flows.js`.

## 2. Workload Profiles

| Profile | Purpose | Load behavior |
|---|---|---|
| Baseline | Establish expected response-time and reliability behavior | One VU for approximately two minutes |
| Concurrent | Exercise multiple authenticated users | Five VUs with ramping |
| Search | Measure employee search under load | Ten VUs with ramping |
| Filter | Measure employee filtering under load | Ten VUs with ramping |
| Pagination | Measure retrieval of paged employee records | Twenty VUs with ramping |
| Endurance | Detect degradation over a longer period | Ten or fewer VUs for approximately thirty minutes |
| Stress | Identify the saturation point | 10, 20, 40, 60, and 80 VUs |
| Recovery | Observe return to normal after a peak | Base load, peak load, then reduced load |

The current stress profile uses five-minute hold periods for each VU step. However, `abortOnFail`
can stop the test before later steps are reached when HTTP failures or checks cross their thresholds.

## 3. Measured Results

The stored JSON summaries in `results/` are not a complete baseline for every scenario. They contain
the runs available at the time of documentation.

### 3.1 Login

Stored run: `results/login_baseline.json`

- Duration: approximately 123 seconds
- Maximum VUs: 1
- Completed iterations: 33
- HTTP requests: 99
- HTTP failure rate: 0%
- Check success: 100%
- Business login success: 100%
- Average request duration: 904.86 ms
- Median request duration: 774.48 ms
- p95 request duration: 1822.34 ms
- Maximum request duration: 3483.72 ms

The overall HTTP p95 threshold of 8000 ms passed. The login-module threshold of 1500 ms failed
because the measured p95 was 1822.34 ms.

An earlier login run reported 53 completed iterations, 159 requests, 0% HTTP failures, and 617.54 ms
login p95. This demonstrates run-to-run variation and confirms the stored result should not be
presented as a universally stable baseline.

### 3.2 Employee Creation

Two stored baseline runs were produced.

| Run | Duration | Iterations | Created | Persisted | HTTP failure | Check success | Add p95 |
|---|---:|---:|---:|---:|---:|---:|---:|
| R01 | 62 s | 17 | 9 | 9 | 15.09% | 72.41% | 587.51 ms |
| a01 | 62 s | 12 | 7 | 6 | 15.00% | 72.73% | 1523.96 ms |

Both runs passed the 2000 ms add-employee p95 threshold and passed the overall 8000 ms threshold.
Both also failed the 5% HTTP-failure threshold and the 99% check-success threshold.

There were zero `integrity_failures` and zero `employees_missing` in both runs. This means no created
employee that was checked was reported missing. However, the employee-check pass counts differ
from the creation counter, so failed creation responses must not be interpreted as persisted records.

### 3.3 Employee List Baseline

Stored run: `results/employee_list_baseline.json`

- Duration: approximately 62 seconds
- Maximum VUs: 1
- Completed iterations: 10
- HTTP requests: 32
- HTTP failure rate: 15.63%
- Check success: 62.26%
- Overall p95: 2671.54 ms
- Employee-list p95: 1824.42 ms
- The employee-list threshold of 800 ms failed

The employee-list setup loaded 343 seed employees, but the stored seed data exposed
`employeeId: null` for the listed records. This may limit search checks and indicates that the
test environment or API response shape must be verified before employee-search conclusions are
made.

### 3.4 Employee List Stress

An observed stress run reached the first reported load stage with 10 VUs, then aborted after
approximately 62 seconds instead of completing the 25-minute ramp.

At abort:

- HTTP failure rate: 15.56%
- Check success: 61.78%
- Employee-list p95: 4586.21 ms
- Overall p95: 6436.32 ms
- Completed iterations: 42
- Interrupted iterations: 10

The employee-list p95 and overall p95 thresholds passed, while the 5% HTTP-failure threshold and
99% check threshold failed. The run reached only the first 10-VU stage because
`abortOnFail` stopped execution.

A separate stored `employee_list_stress.json` summary shows a shorter 11-second setup/run with
25 requests and passing thresholds. It must not be combined with the aborted 62-second run:
they have different durations and load evidence.

## 4. Threshold Assessment

The thresholds correctly detect failures, but they represent acceptance limits rather than complete
stress-test design:

- `http_req_failed rate<0.05` is a reasonable reliability limit for normal-load profiles.
- `checks rate>0.99` is a reasonable functional-success limit for normal-load profiles.
- `p(95)<8000` is a general safety limit and should not replace module-specific limits.
- `p(95)<1500` for login, `p(95)<2000` for employee creation, and `p(95)<5000` for employee-list
  stress are module acceptance thresholds.
- The baseline employee-list threshold of `p(95)<800` may be too strict unless an 800 ms baseline
  requirement was agreed in advance.

Thresholds should not be raised merely to obtain a pass. They should be derived from a requirements
document or repeated baseline observations.

## 5. Observed Bottlenecks and Limitations

### 5.1 Observed Evidence

- Employee HTTP failure rates were consistently around 15% in baseline runs.
- Employee-list check success was around 62% in a baseline run.
- Employee-list stress failure rose to approximately 15.56% before abort.
- Login p95 exceeded the 1500 ms module threshold in one stored run.
- Employee creation p95 remained below 2000 ms in both stored runs.
- Zero integrity and missing-employee counters were recorded in the employee baseline results.

### 5.2 Limitations


- The employee-list baseline seed employee IDs are null in some API responses.
- The employee creation results contain mixed creation success and HTTP-failure values.
- Grafana Cloud configuration was not confirmed as producing exported metrics.
- Recovery and endurance scenarios lack enough usable stored evidence.
- The available JSON summaries do not capture HTTP status-code distributions.

### 5.3 Likely Investigation Areas

The available evidence is insufficient to name a confirmed bottleneck. The next investigation
should determine whether failures originate from:

- Application authentication/session handling
- CSRF or cookie behavior under concurrent requests
- OrangeHRM PIM API validation
- Database pool or connection saturation
- PHP-FPM or container resource limits
- Reverse-proxy or network limits
- Test data or API response-shape problems

## 6. Optimization Recommendations

1. Collect Docker logs and application logs during every baseline and stress run.
2. Record CPU, memory, database connections, and PHP-FPM worker usage at each VU stage.
3. Add HTTP status-code and failed-response metrics to the test report.
4. Verify that all employee seed records return usable IDs and required filter fields.
5. Use separate authenticated accounts for each VU in concurrency profiles.
6. Keep strict thresholds for login, employee creation, and employee-list baseline profiles.
7. For stress tests, record all stages without `abortOnFail` and determine the first VU level where
   failures or p95 degradation occur.
8. Re-enable `abortOnFail` for recovery and endurance tests if the environment is too unstable to
   run safely.
9. Repeat each profile at least three times and report median/p95 behavior across runs.
10. Establish formal SLO values with stakeholders before changing the 800, 1500, 2000, 5000,
    or 8000 ms limits.

## 7. Conclusion

The login, employee-creation, and employee-list modules require further repeated validation.
Login can meet the overall threshold but failed the module p95 in the latest stored baseline.
Employee creation had acceptable response latency and zero custom integrity counters, but HTTP and
check-failure thresholds failed. Employee-list testing showed response latency and reliability
problems, but the test setup and API response shape must be verified before identifying an
application bottleneck.

The stress-test infrastructure is working because it measures and fails the configured thresholds,
but the current abort behavior prevents a full saturation analysis. The immediate next step is to
complete stress-stage evidence and correlate k6 failures with server-side resource and application logs.