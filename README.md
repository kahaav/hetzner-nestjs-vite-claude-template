# Hetzner + NestJS + Vite template

A starter for apps built with Claude Code.

| Part     | Tech             | Runs on                    |
| -------- | ---------------- | -------------------------- |
| API      | NestJS           | Hetzner server (Docker)    |
| Database | PostgreSQL 17    | Hetzner server (Docker)    |
| Frontend | Vite             | Cloudflare Pages           |

---

## Run it locally

You need **Node 22** (see `.nvmrc`) and **Docker**.

### 1. Create three env files

**`.env`** in the project root (copy `.env.example`):

```env
DATABASE_PASSWORD=postgres
```

**`api/.env`**:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app
JWT_SECRET=any-long-random-string
```

**`web/.env`**:

```env
VITE_API_URL=http://localhost:3000
```

The password in `DATABASE_URL` must match `DATABASE_PASSWORD`.

### 2. Start the database

```sh
docker compose -f docker-compose.development.yml up -d
```

Postgres is now on `localhost:5432`.

### 3. Start the API (in a new terminal)

```sh
cd api
npm ci
npm run db:migrate
npm run start:dev
```

The API is now on http://localhost:3000.

### Database migrations

Migrations are plain SQL files in `api/db/migrations/`, run by [dbmate](https://github.com/amacneil/dbmate).
Locally dbmate runs in Docker (the `dbmate` service in `docker-compose.development.yml`), so you only need Docker.
Run these from `api/`:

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
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- migrate:down
DROP TABLE users;
```

The API reads and writes tables through [TypeORM](https://typeorm.io) entities (see `api/src/books/book.entity.ts`).
TypeORM never changes the schema: when you add a column, add it in a migration and in the entity.

Once a migration is deployed, don't edit it: fix mistakes with a new migration.

### Run the API tests

Run these from `api/`:

```sh
npm run test:integration          # runs the tests, needs Docker; npm test does the same
npm run test:integration:report   # opens the HTML report of the last integration run
```

The API has integration tests only, no unit tests. They (`api/test/*.e2e-spec.ts`) get their own empty database from `docker-compose.test.yml`.
The command starts it on port 5433, applies the migrations, runs the tests and removes it again.
Your development database is not touched.

Each run also writes an HTML report, with test results and code coverage, to `api/test-report/`. Open it with the command above:
opening `index.html` directly shows an empty page, because browsers block its scripts on `file://`.

For `main`, the latest report is also published to GitHub Pages: `https://<owner>.github.io/<repository>/test-report/`.

### Linting, formatting and type checking

Run these from `api/` or `web/`:

```sh
npm run lint        # ESLint
npm run format      # Prettier
npm run typecheck   # TypeScript
```

`npm ci` in `api/` also installs a git pre-commit hook. It runs ESLint and Prettier on the staged API files only,
fixes what it can, and stops the commit if lint errors remain.

On every push, GitHub Actions runs all three for each app whose code changed (`.github/workflows/api.yml` and `web.yml`).
If ESLint or Prettier changes any files, it commits them to the branch, so pull before you continue.

### 4. Start the frontend (in another terminal)

```sh
cd web
npm ci
npm run dev
```

Open http://localhost:5173.

### Request and response models

The API and the web app each define their own request and response DTOs, and share no code:

- **API**: classes in the feature's `dtos/` folder (see `api/src/books/dtos/`), validated with
  [class-validator](https://github.com/typestack/class-validator).
- **Web**: plain types in `web/src/dtos/`.

Nothing checks that the two match, so when you change one, change the other.

React components live in `web/src/components/` and are imported with `@/components`.

In both apps, `@/` is the app's own `src/` folder (`@/app.module.js` in the API is `api/src/app.module.ts`).

---

## Deploy to production

### How deploys work

- **API**: every push to `main` that changes the API's source, tests, migrations, dependencies or build config
  is deployed automatically by `.github/workflows/api.yml` (its `paths` list has the exact files). Other changes,
  such as docs, start nothing. Each step runs only if the one before it succeeded:
  1. **Code quality**: fixes the code with ESLint and Prettier, and fails if lint or type errors remain.
  2. **Integration tests**: if they fail, the report is published right away and nothing is deployed.
  3. **Build and deploy**: builds a Docker image, pushes it to GHCR and restarts it on the Hetzner server,
     then waits until the API responds.
  4. **Publish test report**: publishes the report to GitHub Pages, so it always matches the running version.
     If the deploy fails, no report is published.

  Other branches run only steps 1 and 2, without publishing the report.
  With the report, the workflow comments the main numbers and links to the report, the API documentation and the frontend on the commit,
  which GitHub emails to whoever pushed. GitHub also emails them when a run fails (see your GitHub **Settings → Notifications → Actions**).
- **Migrations**: before the API starts, the `migrate` service in `docker-compose.production.yml`
  applies any new migrations from the image. If a migration fails, the new API does not start.
- **Frontend**: Cloudflare Pages deploys it on its own. `.github/workflows/web.yml` checks the code quality
  in the same way as for the API, but a failed check does not stop the deploy.

### One-time setup

**1. On the Hetzner server**

- Create the folder `/opt/app` and put these three files in it:
  - `docker-compose.production.yml`
  - `Caddyfile`
  - `.env` (copy `.env.example` and fill in every value)
- Point your API domain's DNS (the `API_DOMAIN` value) at the server's IP.
- If the GHCR image is private, log in once: `docker login ghcr.io`

**2. In GitHub** (Settings → Secrets and variables → Actions), add:

| Secret            | Value                                 |
| ----------------- | ------------------------------------- |
| `HETZNER_HOST`    | Server IP or hostname                 |
| `HETZNER_USER`    | SSH user                              |
| `HETZNER_SSH_KEY` | Private SSH key for that user         |

**3. In GitHub** (Settings → Pages), set **Source** to **GitHub Actions**, for the test report.

**4. In Cloudflare Pages** (project settings), set:

- `VITE_API_URL` = `https://<your API_DOMAIN>`

**5. In `.github/workflows/api.yml`**, set `API_DOCS_URL` and `WEB_URL` to your own domains.

### Roll back the API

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
