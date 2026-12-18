// Runs the API in watch mode together with its development database: starts the database first
// (no-op if it's already running) and takes it down when the API stops, also on Ctrl+C.
// The data is kept in a Docker volume. Arguments are passed on to `nest start`.
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import process from 'node:process';

const apiDir = resolve(import.meta.dirname, '..');
const composeFile = resolve(apiDir, '../docker-compose.development.yml');

const compose = (...args) =>
  spawnSync('docker', ['compose', '-f', composeFile, ...args], {
    stdio: 'inherit',
  }).status ?? 1; // null when Docker is missing or was interrupted

// --wait returns once the healthcheck passes.
if (compose('up', '-d', '--wait', 'postgres') !== 0) {
  console.error('Could not start the database. Is Docker running?');
  process.exit(1);
}

const nest = spawn(
  process.execPath,
  [
    resolve(apiDir, 'node_modules/@nestjs/cli/bin/nest.js'),
    'start',
    '--watch',
    ...process.argv.slice(2),
  ],
  { cwd: apiDir, stdio: 'inherit' },
);

// Stay alive to take the database down. Ctrl+C reaches nest by itself, the others don't.
process.on('SIGINT', () => {});
process.on('SIGTERM', () => nest.kill('SIGTERM'));
process.on('SIGHUP', () => nest.kill('SIGTERM')); // the terminal was closed

nest.on('exit', (code) => {
  const status = compose('down');
  process.exit(code || status);
});
