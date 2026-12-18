import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true, dedupe: ['zod'] },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: './test/global-setup.ts',
    // The database in docker-compose.test.yml. Takes precedence over api/.env.
    env: {
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5433/app_test',
    },
    reporters: ['default', 'html', 'json'],
    outputFile: {
      html: './test-report/index.html',
      json: './test-report/results.json', // for the summary in .github/workflows/api.yml
    },
    coverage: {
      enabled: true,
      include: ['src/**/*.ts'],
      exclude: ['**/*.spec.ts'],
      reporter: ['text', 'html', 'json-summary'],
      // Inside the HTML report, which shows it under its coverage button.
      reportsDirectory: './test-report/coverage',
      reportOnFailure: true,
    },
    fileParallelism: false, // all test files share that database
  },
});
