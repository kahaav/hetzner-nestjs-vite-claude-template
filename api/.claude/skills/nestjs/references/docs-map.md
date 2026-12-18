# Where each topic is documented, and its first-party package

Check this list before adding another library or writing your own. Only the packages in `package.json` are installed.

Every chapter is plain markdown at `https://docs.nestjs.com/<path>.md`. The full index, with each chapter's first sentence, is https://docs.nestjs.com/llms.txt. Some chapters are long (authentication is ~200 KB): fetch one and read the section you need.

The docs cover more than this project uses. Skip their unit tests, TypeORM migrations, `synchronize`, Zod and other databases, and follow the decisions in `nestjs`'s `SKILL.md`.

| Topic | Chapter | Package |
| --- | --- | --- |
| A first app, project files | `/first-steps` | `@nestjs/cli` |
| CLI commands and options (`new`, `generate`, `--minimal`) | `/cli/usages` | `@nestjs/cli` |
| Controllers, routes, status codes, `@HttpCode()` | `/controllers` | `@nestjs/common` |
| Providers and dependency injection | `/providers`, `/fundamentals/custom-providers` | |
| Modules, `exports`, global and dynamic modules | `/modules`, `/fundamentals/dynamic-modules` | |
| Pipes (`ParseIntPipe`, custom pipes) | `/pipes` | |
| Validation: `ValidationPipe` (class-validator) | `/application/validation` | |
| Guards, interceptors, exception filters | `/guards`, `/interceptors`, `/exception-filters` | |
| Lifecycle hooks, `enableShutdownHooks()` | `/fundamentals/lifecycle-events` | |
| Request lifecycle (order of middleware, guards, interceptors, pipes, filters) | `/faq/request-lifecycle` | |
| Common errors ("Nest can't resolve dependencies", circular imports) | `/faq/common-errors`, `/fundamentals/circular-dependency` | |
| Logger, JSON logs, redaction | `/application/logger` | `@nestjs/common` |
| Integration tests (Vitest, Supertest): the end-to-end section only | `/fundamentals/testing` | `@nestjs/testing` |
| Configuration and `.env` | `/application/configuration` | `@nestjs/config` |
| Sign-in, sessions, tokens, API keys | `/security/authentication` | `@nestjs/authentication` |
| Permissions (policies, `@Can()`) | `/security/authorization` | `@nestjs/authorization` |
| Rate limiting | `/security/rate-limiting` | `@nestjs/throttler` |
| Password hashing and encryption | `/security/encryption-and-hashing` | |
| TypeORM: entities, repositories, transactions | `/data/typeorm` | `@nestjs/typeorm` |
| Migrations (dbmate, not Nest) | https://github.com/amacneil/dbmate | `dbmate` |
| Server-Sent Events | `/http/server-sent-events` | `@nestjs/common` |
| Streaming responses (web `Response`, async generators) | `/http/streaming-responses` | |
| Events inside the app | `/application/events` | `@nestjs/event-emitter` |
| Scheduled jobs | `/application/task-scheduling` | `@nestjs/schedule` |
| Queues and background jobs (needs Redis, not deployed) | `/application/queues` | `@nestjs/bullmq` |
| Health checks | `/reliability/terminus` | `@nestjs/terminus` |
| OpenAPI | `/openapi/introduction` | `@nestjs/swagger` |
| Webhooks | `/http/webhooks` | `@nestjs/webhooks` |
| Idempotency keys, outbox, locks, retries | `/reliability/idempotency`, `/reliability/outbox`, `/reliability/locks`, `/reliability/resilience` | `@nestjs/idempotency`, `@nestjs/outbox`, `@nestjs/locks`, `@nestjs/resilience` |
| Global prefix, versioning, CORS, Helmet, CSRF | `/faq/global-prefix`, `/http/versioning`, `/security/cors`, `/security/helmet`, `/security/csrf` | |
| Raw request body (webhook signatures), keep-alive connections at shutdown | `/faq/raw-body`, `/faq/keep-alive-connections` | |
| Deployment (build, `NODE_ENV`, Docker, scaling) | `/deployment` | |
| Caching | `/data/caching` | `@nestjs/cache-manager` |
| Email | `/application/mail` | `@nestjs/mail` |
| File storage, S3 included | `/application/file-storage` | `@nestjs/storage` |
| Translations | `/application/i18n` | `@nestjs/i18n` |
| Processes that take days | `/reliability/workflows` | `@nestjs/workflows` |
| WebSockets | `/websockets/gateways` | `@nestjs/websockets` |
| GraphQL | `/graphql/quick-start` | `@nestjs/graphql` |
| Microservices | `/microservices/basics` | `@nestjs/microservices` |
| Language models, tools and agents | `/ai/overview` | `@nestjs/ai` |
| MCP servers | `/mcp/overview` | `@nestjs/mcp` |
| Upgrading from older versions | `/migration-guide` | |
