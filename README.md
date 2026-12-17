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
npm run start:dev
```

The API is now on http://localhost:3000.

### 4. Start the frontend (in another terminal)

```sh
cd web
npm ci
npm run dev
```

Open http://localhost:5173.

---

## Deploy to production

### How deploys work

- **API**: every push to `main` that changes `api/` is deployed automatically.
  GitHub Actions builds a Docker image, pushes it to GHCR and restarts it on the Hetzner server.
  See `.github/workflows/api-image.yml`.
- **Frontend**: Cloudflare Pages deploys it on its own.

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

**3. In Cloudflare Pages** (project settings), set:

- `VITE_API_URL` = `https://<your API_DOMAIN>`

### Roll back the API

1. On the server, open `/opt/app/.env` and set `API_TAG` to the commit SHA you want to go back to.
2. Run:

```sh
cd /opt/app
docker compose -f docker-compose.production.yml pull
docker compose -f docker-compose.production.yml up -d
```

While `API_TAG` is set, automatic deploys keep running that old version.
To return to the newest version, clear `API_TAG` (it defaults to `latest`) and run the same two commands.
