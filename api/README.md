# API

NestJS with PostgreSQL. Run all commands from `api/`, unless stated otherwise.

## Run it locally

You need **Node 22** and **Docker**.

**1. Create two env files.** The password in `DATABASE_URL` must match `DATABASE_PASSWORD`.

`.env` in the project root, one level above `api/`:

```env
DATABASE_PASSWORD=postgres
```

`api/.env`:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app
JWT_SECRET=any-long-random-string
```

**2. Start it:**

```sh
npm ci
npm run db:migrate    # applies pending migrations
npm run start:dev     # restarts on changes
```

- API: http://localhost:3000
- API documentation: http://localhost:3000/api/docs
- PostgreSQL: `localhost:5432`

Both `db:migrate` and `start:dev` start the database in Docker if it isn't running. Stopping `start:dev` with Ctrl+C
also takes the database down, even if it was already running before. The data is kept in a Docker volume.

## Structure

```
db/migrations/    SQL migrations, the only thing that changes the schema
src/<feature>/    module, controller, service, repository, entity and dtos/
test/             integration tests, one file per feature
```

`src/books/` is the example to copy. The conventions are in `.claude/skills/`, and [AGENTS.md](AGENTS.md) lists which skill covers what.

- `@/` is `src/`: `@/app.module.js` is `src/app.module.ts`.
- Request and response models are classes in the feature's `dtos/` folder, validated with
  [class-validator](https://github.com/typestack/class-validator). The web app declares them again in `web/src/dtos/`:
  when you change one, change the other.

## Database migrations

Migrations are plain SQL files in `db/migrations/`, run by [dbmate](https://github.com/amacneil/dbmate).
Locally dbmate runs in Docker, so there is nothing to install.

```sh
npm run db:new -- create_users   # creates db/migrations/<timestamp>_create_users.sql
npm run db:migrate               # applies pending migrations
npm run db:status                # lists applied and pending migrations
npm run db:rollback              # undoes the last migration
```

Each file has an up and a down section:

```sql
-- migrate:up
CREATE TABLE users (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- migrate:down
DROP TABLE users;
```

The API reads and writes tables through [TypeORM](https://typeorm.io) entities (see `src/books/book.entity.ts`).
TypeORM never changes the schema: when you add a column, add it in a migration and in the entity.

Once a migration is deployed, don't edit it: fix mistakes with a new migration.

## Tests

Integration tests only, no unit tests. They need Docker.

```sh
npm test                          # runs the tests and writes the report
npm run test:integration:report   # opens the HTML report of the last run
```

The tests (`test/*.e2e-spec.ts`) get their own empty database from `docker-compose.test.yml`. The command starts it
on port 5433, applies the migrations, runs the tests and removes it again. Your development database is not touched.

The report, with test results and code coverage, is in `test-report/`. Open it with the command above:
opening `index.html` directly shows an empty page, because browsers block its scripts on `file://`.

For `main`, the latest report is also published to GitHub Pages: `https://<owner>.github.io/<repository>/test-report/`.

## Linting, formatting and type checking

```sh
npm run lint        # ESLint
npm run format      # Prettier
npm run typecheck   # TypeScript
```

`npm ci` also installs a git pre-commit hook. It runs ESLint and Prettier on the staged API files,
fixes what it can, and stops the commit if lint errors remain.

## Deploy to production

### How deploys work

Every push to `main` that changes the API's source, tests, migrations, dependencies or build config is deployed by
[`.github/workflows/api.yml`](../.github/workflows/api.yml) (its `paths` list has the exact files). Other changes,
such as docs, start nothing. Each step runs only if the one before it succeeded:

1. **Code quality**: fixes the code with ESLint and Prettier, and fails if lint or type errors remain.
   It commits the fixes to the branch, so pull before you continue.
2. **Integration tests**: if they fail, the report is published right away and nothing is deployed.
3. **Build and deploy**: builds a Docker image, pushes it to GHCR and restarts it on the Hetzner server,
   then waits until the API responds.
4. **Publish test report**: publishes the report to GitHub Pages, so it always matches the running version.
   If the deploy fails, no report is published.

Other branches run only steps 1 and 2, without publishing the report.

With the report, the workflow comments the main numbers and links on the commit, which GitHub emails to whoever pushed.
GitHub also emails them when a run fails (see your GitHub **Settings → Notifications → Actions**).

Before the API starts, the `migrate` service in `docker-compose.production.yml` applies any new migrations from the image.
If a migration fails, the new API does not start.

### One-time setup

**1. On the Hetzner server**

- Create the folder `/opt/app` and put these three files from the project root in it:
  - `docker-compose.production.yml`
  - `Caddyfile`
  - `.env` (copy `.env.example` and fill in every value)
- Point your API domain's DNS (the `API_DOMAIN` value) at the server's IP.
- If the GHCR image is private, log in once: `docker login ghcr.io`

**2. In GitHub** (Settings → Secrets and variables → Actions), add:

| Secret            | Value                         |
| ----------------- | ----------------------------- |
| `HETZNER_HOST`    | Server IP or hostname         |
| `HETZNER_USER`    | SSH user                      |
| `HETZNER_SSH_KEY` | Private SSH key for that user |

**3. In GitHub** (Settings → Pages), set **Source** to **GitHub Actions**, for the test report.

**4. In `.github/workflows/api.yml`**, set `API_DOCS_URL` and `WEB_URL` to your own domains.

### Roll back

1. On the server, open `/opt/app/.env` and set `API_TAG` to the commit SHA you want to go back to.
2. Run:

```sh
cd /opt/app
docker compose -f docker-compose.production.yml pull
docker compose -f docker-compose.production.yml up -d
```

Rolling back the API does not undo database migrations. The old API runs against the newer schema,
so keep migrations backward compatible (add columns and tables; drop them in a later release).

While `API_TAG` is set, automatic deploys keep running that old version.
To return to the newest version, clear `API_TAG` (it defaults to `latest`) and run the same two commands.
