---
name: nestjs-production
description: Production concerns of this project's NestJS API, which runs as one Docker container behind Caddy on a Hetzner server - configuration and env validation, structured logs, health and readiness checks, rate limiting, OpenAPI, graceful shutdown, background work and deployment. Use when adding any of these, adding an environment variable, or preparing a change for production.
license: MIT
---

# Production

How it runs: a push to `main` goes through code quality, integration tests, the Docker build and the deploy (`.github/workflows/api.yml`). On the server, `docker-compose.production.yml` runs PostgreSQL, the `migrate` service (dbmate), the API and Caddy, which terminates HTTPS and proxies to `api:3000`. There's one API instance and no Redis.

Install only what the task needs. Code for each item: [references/production.md](references/production.md).

## Configuration

- `ConfigModule.forRoot({ isGlobal: true })` is registered. Read values with `ConfigService` (`getOrThrow`), never `process.env` in a service, and pass them to other modules with `forRootAsync({ inject: [ConfigService], useFactory })`. `process.env.X` in a plain `forRoot({...})` is read before `.env` is loaded.
- **A new environment variable goes in every place that needs it**: `api/.env` (local, in README), `docker-compose.production.yml`, `.env.example`, and `test.env` in `vitest.config.e2e.ts`. Tell the user to set it on the server before they deploy.
- Validate the environment at startup with a class-validator class and `validate`, so that a missing variable stops the app at boot and numbers are numbers. `config.get<number>('PORT')` alone only changes the type, not the string.
- Secrets never go in code or committed files.

## Migrations

The `migrate` service applies new files from `db/migrations/` before the API starts, and the API doesn't start if one fails. Never run migrations from the application. Rolling the API back (`API_TAG`) doesn't undo them, so keep them backward compatible (`nestjs-data`).

## Logs

- JSON to stdout, which Docker collects: `new ConsoleLogger({ json: true, logLevels: ['log', 'warn', 'error', 'fatal'], redact: ['password', 'authorization'] })` as `logger` in `NestFactory.create()`. No log files.
- `private readonly logger = new Logger(OrdersService.name)` per class, with structured params: `this.logger.log('Payment captured', { orderId, amount })`. `redact` masks params, not message strings: never interpolate a secret into the message.

## Health and readiness

`GET /health` says the process is up and never touches the database. `GET /ready` checks the database with `@nestjs/terminus`'s `TypeOrmHealthIndicator` and answers 503 when it's down. Both are `@Public()` once there is sign-in, and `@SkipThrottle()`.

## Rate limiting

- `@nestjs/throttler` with `ThrottlerGuard` as `APP_GUARD`: 429 with `Retry-After`. `ttl` is in milliseconds. Counts are per route unless you pass `generateKey`, and in memory, which is fine for one instance.
- **Behind Caddy, set `app.set('trust proxy', 1)`**, or every client has the proxy's IP and they share one limit.
- **Per-user limits need the guard after authentication.** Put the throttler in a module of its own, imported after `AuthenticationModule`. As an `APP_GUARD` in `AppModule` it runs first, when `request.user` is still empty.
- Make the limit an environment variable, and set it high in `vitest.config.e2e.ts`.

## OpenAPI

`src/main.ts` serves the document at `/api/docs` (JSON at `/api/docs-json`). The `@nestjs/swagger` plugin in `nest-cli.json` documents every DTO in a `.dto.ts` file, with its validation rules, so `@ApiProperty()` is only for what it can't infer. Declare the controller's return type (`Promise<BookResponseDto>`): the response is documented from it. Add `@ApiBearerAuth()` to controllers that need a token. The deploy waits for `/api/docs` to answer, so keep that route public.

## Shutdown and the proxy

- `app.enableShutdownHooks()` in `main.ts`, so that `SIGTERM` (every deploy) closes connections and timers cleanly. An open SSE stream holds the server open: complete streams in `beforeApplicationShutdown()`.
- Node closes idle keep-alive connections after 5 s, and Caddy keeps them for 2 minutes and may reuse a closed one, which gives an occasional 502. Set `server.keepAliveTimeout` above that.
- `app.enableCors()` allows every origin. That's acceptable with bearer tokens; list the origins if cookies are ever used.

## Background work

- `@nestjs/schedule` for timed jobs. `@Cron()` uses the container's time zone, which is UTC: `@Cron('0 9 * * *', { timeZone: 'Europe/Tallinn' })` for a job tied to a place.
- **Work that must survive a restart is a row in a table**, with its due time and status, picked up by a scheduled job. Never only a `setTimeout`: every deploy restarts the process.
- `@nestjs/bullmq` needs Redis, which isn't deployed. Ask the user before adding it.
- `@OnEvent()` listeners log and swallow their errors by default. Pass `{ suppressErrors: false }` where the emitter must know.
- CPU-heavy work blocks every request: use a `worker_threads` pool.
- A second API instance would break what's in memory (rate limit counts, SSE subscribers) and run every `@Cron()` twice. Say so if a task leads there; `@nestjs/locks` covers the jobs.

## Before calling it done

`npm test`, then `npm run build` and start `node dist/main.js` with `NODE_ENV=production` against the development database. Check what you changed (`/ready`, a 429, a log line, `/api/docs`), and stop the server by its PID.
