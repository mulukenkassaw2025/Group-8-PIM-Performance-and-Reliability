export function buildSummary(name) {
  return (data) => ({
    stdout: JSON.stringify(data.metrics, null, 2),
    [`results/${name}.json`]: JSON.stringify(data, null, 2),
  });
}
