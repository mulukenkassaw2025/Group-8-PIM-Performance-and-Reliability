import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.2/index.js';

// Writes results/<name>.json (use it as evidence for Excel + report) and prints the normal summary.
export function buildSummary(name) {
  return (data) => ({
    stdout: textSummary(data, { indent: ' ', enableColors: false }),
    [`results/${name}.json`]: JSON.stringify(data, null, 2),
  });
}
