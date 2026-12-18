---
name: nestjs-testing
description: Integration tests for this project's NestJS API - the real app driven with Supertest against a real PostgreSQL that docker-compose.test.yml provides, with every dbmate migration applied, run by npm run test:integration, which also writes the HTML report. This project has no unit tests. Use when writing, running or fixing tests, or when a change to the API needs test coverage.
license: MIT
---

# Testing the API

**Only integration tests.** Every test is a `test/<feature>.e2e-spec.ts` that boots `AppModule` and sends HTTP requests to it. Never write a unit test: no `*.spec.ts`, no test that constructs a service, policy or repository with fake dependencies, also when the Nest docs, a generator or another skill suggests one. If a rule seems to need a unit test, reach it through the route that uses it.

Recipes: [references/testing.md](references/testing.md). The existing example: `test/books.e2e-spec.ts`.

## How a run works

```bash
npm run test:integration                                    # everything; npm test does the same
npm run test:integration -- test/books.e2e-spec.ts          # one file
npm run test:integration -- test/books.e2e-spec.ts -t trims # one test, by name
npm run test:integration:report                             # opens the HTML report of the last run
```

1. `test/global-setup.ts` starts an empty PostgreSQL from `docker-compose.test.yml` (port 5433, in memory) and applies every file in `db/migrations/` with dbmate. Docker must be running. Nothing else needs starting, and the development database isn't touched.
2. Vitest runs the test files one after another (`vitest.config.e2e.ts`), because they share that database.
3. The run writes `test-report/`: the HTML report with code coverage, and `results.json`. Then the database is removed, also when tests fail.

CI runs the same command. A failure blocks the deploy, and for `main` the report is published to GitHub Pages. So:

- **Finish with a full run.** A filtered run overwrites the report, with coverage of that part only.
- **Write test names for someone reading the report**: what the API does (`rejects invalid input`), not which method is called.
- Don't add a second test database, runner, config or reporter, and don't start containers from a test.

## What to test

For each route you add or change: the successful request, invalid input (400), a missing record (404), and, where they apply, no user (401), the wrong user (403 or 404) and a conflict (409). Assert the exact status and the body: `expect(201)` on a create and `expect(200)` on an action also catch `@Post()`'s default 201. Drive one resource through its life in one test, as the books test does, rather than writing one test per method.

The report's coverage shows which branches no request reached. Cover them with another request. If no request can reach a branch, question the branch.

## Rules

- **Real everything, except third parties.** The database, services, guards, pipes and hashing are the real ones. Replace a provider only when it calls a system outside this repository (email, payments, another company's API), with `.overrideProvider()` in that test file. Never mock a repository, a service or TypeORM.
- **Tests share one database, and nothing cleans it between tests.** Create the rows a test needs, with unique values where a column is unique (`randomUUID()` in an email). Don't assert on a whole table: use `toContainEqual`, or look only at the rows of a user the test created. Never depend on another test's rows or on order, and never truncate tables.
- **The schema comes from the migrations.** A failing migration fails the whole run before the first test. Never use `synchronize`, and never create tables in a test.
- **Set up through the API** where a route exists. Use `app.get(DataSource).query(...)` only for state no route can produce: an admin role, an expired row.
- **Time:** don't sleep and don't fake timers. Write the timestamp into the row (`now() - interval '2 days'`) and call the route.
- **The tests don't run `main.ts`.** Pipes, filters and guards belong in `AppModule` as `APP_PIPE`, `APP_FILTER` and `APP_GUARD` providers, where the tests get them too.
- **Environment variables** for tests go in `test.env` in `vitest.config.e2e.ts`. CI has no `api/.env`, so a required variable that's missing there passes locally and fails in CI.
- **No ports, no leftovers.** `await app.init()` is enough for Supertest; `afterAll(() => app.close())` closes the database connections.

## When a run fails to start

- `Cannot connect to the Docker daemon`: Docker isn't running. Ask the user to start it. Don't work around it with mocks or another database.
- `port is already allocated` on 5433: another run is active. Wait for it, or remove what an interrupted one left behind: `docker compose -f ../docker-compose.test.yml down --volumes`.
- dbmate prints an SQL error: fix the migration, not the test (`nestjs-data`).
- `Nest can't resolve dependencies of ...`: the app is broken too. Fix the module, not the test.
