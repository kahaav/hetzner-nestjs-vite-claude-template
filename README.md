# Hetzner + NestJS + Vite template

A starter for apps built with Claude Code.

| Part     | Tech          | Runs on                 | Details                        |
| -------- | ------------- | ----------------------- | ------------------------------ |
| API      | NestJS        | Hetzner server (Docker) | [api/README.md](api/README.md) |
| Database | PostgreSQL 17 | Hetzner server (Docker) | [api/README.md](api/README.md) |
| Frontend | React, Vite   | Cloudflare Pages        | [web/README.md](web/README.md) |

You need **Node 22** (see `.nvmrc`) and **Docker**.

## Run it locally

1. [Start the API](api/README.md#run-it-locally), which also starts the database: http://localhost:3000
2. [Start the frontend](web/README.md#run-it-locally) in another terminal: http://localhost:5173

## Deploy to production

Every push to `main` deploys what changed. Set it up once:

1. [The API and database](api/README.md#one-time-setup) on Hetzner
2. [The frontend](web/README.md#deploy-to-production) on Cloudflare Pages

## Working on both apps

The apps are separate npm projects that share no code. The request and response models are declared in both,
in `api/src/<feature>/dtos/` and `web/src/dtos/`. Nothing checks that they match, so change both together.
