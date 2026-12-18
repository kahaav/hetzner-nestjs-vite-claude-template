import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const composeFile = resolve(
  import.meta.dirname,
  '../../docker-compose.test.yml',
);

const compose = (...args: string[]) => {
  execFileSync(
    'docker',
    ['compose', '--progress', 'quiet', '-f', composeFile, ...args],
    { stdio: 'inherit' },
  );
};

/** Runs once, before all test files: starts an empty database and migrates it. */
export const setup = () => {
  teardown(); // an interrupted run may have left its database behind
  try {
    // Also starts postgres and waits until it is healthy.
    compose('run', '--rm', '-T', 'migrate');
  } catch (error) {
    teardown(); // Vitest doesn't call it when setup fails
    throw error;
  }
};

/** Runs once, after all test files, also when tests fail. */
export const teardown = () => {
  compose('down', '--volumes');
};
