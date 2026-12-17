# PIM Performance and Reliability Test Execution Report

## 1. Scope and Execution Status

This report covers the k6 cloud commands listed in [`explanation.md`](./explanation.md):

- Login: baseline, concurrent, invalid, recovery, endurance, and stress
- Add Employee: baseline, concurrent, duplicate, integrity, endurance, stress, and recovery
- Employee List: baseline, search, filter, pagination, recovery, endurance, and stress

All 20 listed command executions are recorded as completed. Detailed JSON summaries are available in
`results/login/` for the six Login profiles. Add Employee and Employee List metric summaries are not
present in the current workspace, so their execution is recorded but their measured outcomes cannot
be independently tabulated here.

The command list does not include a browser-based Login test.

## 2. Current Workload Profiles and Thresholds

The profile settings below reflect `lib/profiles.js`. Standard-profile durations include the ramp
period. Stress and recovery durations are the sum of their configured stages.

### 2.1 Login

| Profile | Workload | Duration | Module p95 target |
|---|---|---:|---:|
| Baseline | 1 VU | 2 min | < 3000 ms |
| Concurrent | 5 VUs; 30 s ramp | 3 min | < 1500 ms |
| Invalid | 5 VUs; 30 s ramp | 3 min | < 1500 ms |
| Endurance | 10 VUs; 2 min ramp | 15 min | < 2000 ms |
| Stress | 2, 4, 8, 16 VUs; 1 min ramp + 2 min hold per step | 12 min | < 5000 ms |
| Recovery | 5 → 20 → 5 VUs | 14 min, 1 s | < 1500 ms during recovery |

### 2.2 Add Employee

| Profile | Workload | Duration | Module p95 target |
|---|---|---:|---:|
| Baseline | 1 VU | 2 min | < 4000 ms |
| Concurrent | 5 VUs; 30 s ramp | 3 min | < 2500 ms |
| Duplicate | 5 VUs; 30 s ramp | 3 min | < 2000 ms |
| Integrity | 10 VUs; 1 min ramp | 5 min | < 3000 ms |
| Endurance | 5 VUs; 2 min ramp | 15 min | < 3000 ms |
| Stress | 2, 4, 8, 16 VUs; 1 min ramp + 2 min hold per step | 12 min | < 6000 ms |
| Recovery | 2 → 8 → 2 VUs | 14 min, 1 s | < 3000 ms during recovery |

Add Employee also has `integrity_failures == 0` and `employees_missing == 0` thresholds. These are
business-data integrity requirements and must be reviewed in the actual run summaries.

### 2.3 Employee List

| Profile | Workload | Duration | Module p95 target |
|---|---|---:|---:|
| Baseline | 1 VU | 2 min | < 6000 ms |
| Search | 10 VUs; 1 min ramp | 5 min | < 1200 ms |
| Filter | 10 VUs; 1 min ramp | 5 min | < 1200 ms |
| Pagination | 20 VUs; 3 min ramp | 10 min | < 1500 ms |
| Endurance | 10 VUs; 2 min ramp | 15 min | < 1200 ms |
| Stress | 10, 20, 40, 60, 80 VUs; 2 min ramp + 3 min hold per step | 25 min | < 5000 ms |
| Recovery | 5 → 20 → 5 VUs | 14 min, 1 s | < 1500 ms during recovery |

### 2.4 Global Thresholds

The same global thresholds apply across the profiles:

- `http_req_failed`: rate < 0.05
- `http_req_duration`: p95 < 8000 ms
- `checks`: rate > 0.99

## 3. Login Results

The following values are taken from the saved k6 summaries in `results/login/`. HTTP failure rate
and check rate passed their global thresholds in all six available Login summaries.

| Profile | Runtime | Max VUs | Iterations | HTTP requests | HTTP failure rate | Checks | Overall p95 | Module/recovery p95 | Profile threshold |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Baseline | 121.4 s | 1 | 51 | 153 | 0% | 100% | 601.67 ms | 601.67 ms | Pass: < 3000 ms |
| Concurrent | 180.7 s | 5 | 280 | 840 | 0% | 100% | 1839.59 ms | 1839.59 ms | **Fail: < 1500 ms** |
| Invalid | 181.8 s | 5 | 411 | 1233 | 0% | 100% | 514.08 ms | 514.08 ms | Pass: < 1500 ms |
| Endurance | 905.8 s | 10 | 1722 | 5166 | 0% | 100% | 2607.72 ms | 2607.72 ms | **Fail: < 2000 ms** |
| Recovery | 845.1 s | 20 | 1878 | 5634 | 0% | 100% | 2620.25 ms | 2509.25 ms in recovery phase | **Fail: < 1500 ms** |
| Stress | 732.2 s | 16 | 1273 | 3819 | 0% | 100% | 2691.30 ms | 2691.30 ms | Pass: < 5000 ms |

The Login baseline, invalid-login, and stress summaries passed their configured profile thresholds.
Concurrent, endurance, and recovery exceeded their profile-specific p95 targets, although their
global HTTP failure, check-rate, and 8000 ms p95 thresholds passed. The stress run reached 16 VUs
without exceeding its p95 target; no breaking point was observed within the tested range.

Available Login summaries:

- [`login_baseline.json`](../results/login/login_baseline.json)
- [`login_concurrent.json`](../results/login/login_concurrent.json)
- [`login_invalid.json`](../results/login/login_invalid.json)
- [`login_recovery.json`](../results/login/login_recovery.json)
- [`login_endurance.json`](../results/login/login_endurance.json)
- [`login_stress.json`](../results/login/login_stress.json)

## 4. Add Employee and Employee List Results

The profile commands are recorded as completed. No corresponding Add Employee or Employee List
JSON summaries are present in the current workspace, so this report does not assign pass/fail
outcomes or invent response-time, error-rate, check-rate, or integrity-counter values for them.

For Add Employee, review the run output for:

- `integrity_failures` equal to zero
- `employees_missing` equal to zero
- Successfully created employees verified as persisted
- Global and profile-specific threshold outcomes

For Employee List, review the run output for:

- Employee-list, search, filter, and pagination checks for the relevant profiles
- Global and profile-specific threshold outcomes
- Employee IDs validated using the employee record number

## 5. Assessment and Follow-up

- Login request reliability and functional checks passed in the saved summaries.
- Login p95 targets failed for concurrent, endurance, and recovery runs and should be investigated
  rather than treated as passing because the global 8000 ms threshold passed.
- The Login stress run remained within its configured p95 target through 16 VUs; this only describes
  the tested range and does not establish capacity above 16 VUs.
- The shortened 15-minute endurance profiles are tagged as a single `steady` phase by the current
  implementation. They do not provide distinct first-10-minute and last-10-minute measurements,
  so endurance drift comparisons cannot be substantiated from phase-tagged metrics.
- Add Employee and Employee List outcomes require their run summaries before their thresholds or
  integrity checks can be assessed in this report.
- Keep the global thresholds unchanged. Do not interpret execution completion alone as a performance
  pass; evaluate each run against its global, profile-specific, and business-integrity thresholds.
