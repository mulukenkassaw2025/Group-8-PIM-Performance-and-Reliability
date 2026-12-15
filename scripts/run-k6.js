
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function loadEnvFile() {
  const file = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(file)) return;

  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line) => {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || process.env[match[1]] !== undefined) return;

    let value = match[2];

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '');
    }

    process.env[match[1]] = value;
  });
}

function main() {
  const [script, ...runnerArgs] = process.argv.slice(2);

  if (!script) {
    console.error('Usage: node scripts/run-k6.js <script.js> [--cloud] [k6 options]');
    process.exitCode = 2;
    return;
  }

  const cloud = runnerArgs.includes('--cloud');
  const k6Args = runnerArgs.filter((argument) => argument !== '--cloud');

  loadEnvFile();

  const childEnv = {};

  [
    'PATH',
    'PATHEXT',
    'SystemRoot',
    'WINDIR',
    'TEMP',
    'TMP',
    'APPDATA',
    'LOCALAPPDATA',
    'USERPROFILE',
    'HOME',
  ].forEach((key) => {
    if (process.env[key] !== undefined) childEnv[key] = process.env[key];
  });

  [
    'BASE_URL',
    'APP_PATH',
    'OHRM_USER',
    'OHRM_PASS',
    'OHRM_USERS',
    'RUN_ID',
    'PROFILE',
  ].forEach((key) => {
    if (process.env[key] !== undefined) childEnv[key] = process.env[key];
  });

  const commandArgs = cloud
    ? ['cloud', 'run', '--local-execution', '--include-system-env-vars', script, ...k6Args]
    : ['run', '--include-system-env-vars', script, ...k6Args];

  const result = spawnSync(process.env.K6_BIN || 'k6', commandArgs, {
    stdio: 'inherit',
    env: childEnv,
  });

  if (result.error) {
    console.error(`Could not start k6: ${result.error.message}`);
    process.exitCode = 1;
    return;
  }

  process.exitCode = result.status === null ? 1 : result.status;
}

main();
