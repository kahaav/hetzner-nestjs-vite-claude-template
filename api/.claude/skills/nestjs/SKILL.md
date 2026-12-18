---
name: nestjs
description: Entry point for NestJS work in this project's api/ folder. The fixed stack (TypeORM, PostgreSQL, dbmate SQL migrations, class-validator DTOs, integration tests only), the layout and module system, where the current docs are, and the mistakes agents make in Nest apps that still pass their tests. Use when creating or extending anything in the API.
license: MIT
compatibility: Written for NestJS 12 (@nestjs/core 12.x) on Node.js 22.
---

# NestJS in this project

## Decisions already made

Don't replace these or add a second way of doing the same thing:

| Concern | This project uses | Skill |
| --- | --- | --- |
| Tests | Integration tests only: `test/*.e2e-spec.ts` against a real PostgreSQL. **Never write unit tests** (`*.spec.ts`) | `nestjs-testing` |
| Schema | Plain SQL migrations in `db/migrations/`, run by dbmate. TypeORM never changes the schema | `nestjs-data` |
| Data access | TypeORM entities behind a repository class per feature, on PostgreSQL | `nestjs-data` |
| Validation | class-validator DTO classes and the global `ValidationPipe` in `src/app.module.ts` | `nestjs-feature` |
| Sign-in | Bearer JWTs with `@nestjs/authentication`, signed with `JWT_SECRET` | `nestjs-auth` |
| HTTP | The Express adapter | `nestjs-feature` |
| Production | One Docker container behind Caddy on a Hetzner server | `nestjs-production` |

`src/books/` with `test/books.e2e-spec.ts` is the reference feature. When a skill and the code disagree, follow the code.

## Check before relying on memory

Nest's APIs move faster than model training data, so what you remember may be a major version behind.

- https://docs.nestjs.com/llms.txt indexes every chapter. Each chapter is plain markdown at its URL plus `.md`, e.g. https://docs.nestjs.com/controllers.md. Fetch the one chapter you need, not `llms-full.txt`. Find the page in the index rather than from memory: remembered paths (`/techniques/...`) are from older versions.
- The docs show unit tests, TypeORM's own migrations, `synchronize: true` and Zod schemas. Translate those examples to the decisions above instead of copying them.
- Nest has first-party packages for most backend needs (permissions, rate limiting, health checks, scheduling). Check them before writing your own or adding another library. [references/docs-map.md](references/docs-map.md) lists them.

## Structure and module system

Where every file goes is in `nestjs-feature`, "Project structure". Load it before you create a file.

- `src/main.ts` bootstraps; `src/app.module.ts` imports the feature modules and registers the global `ValidationPipe`.
- Import from `src/` with the `@/` alias, and end project imports in `.js`: `import { BooksService } from '@/books/books.service.js'`. The project is ESM, so there's no `__dirname` (use `import.meta.dirname`).
- Arrow functions, not `function`; ESLint enforces it. Class methods are fine.
- Write modules, controllers and services as files yourself and register each in its module. If you use `nest generate`, it creates no spec files (`nest-cli.json` turns them off); don't use `nest g resource`.
- Run through the Nest CLI, not `tsx`: `tsx` emits no decorator metadata, so providers injected by type arrive as `undefined`.
- **Never `import type` a class you inject, or a DTO class a controller uses.** Both are read from the parameter types at run time. A type-only import of an injected class stops the app at startup with `Nest can't resolve dependencies of the BooksService (?)`; a type-only import of a DTO silently turns its validation off. The opposite holds for plain types in decorated signatures (`Request` from express): with `isolatedModules`, TypeScript requires `import type` there (error TS1272).

## Mistakes that pass tests

- **Sign-in leaks which emails exist.** Returning early for an unknown email answers faster than checking a password. Use `PasswordHasher.verify(password, user?.passwordHash)`, which checks a dummy hash when there's no user (`nestjs-auth`).
- **`@Post()` answers 201.** A POST that creates nothing (sign-in, actions, searches) needs `@HttpCode(200)`.
- **`@IsOptional()` lets `null` through.** class-validator skips every rule for `null`, so `{"title": null}` reaches the database and fails with a 500. See `nestjs-feature`'s `references/validation.md`.
- **A short `JWT_SECRET`.** It needs at least 32 bytes, or the app stops at startup. Never hash or pad it to fit.
- **The web app still has the old DTO.** Request and response DTOs are declared again in `web/src/dtos/`, and nothing checks that they match. Change both together.
- **Stopping servers.** Start a server in the background, note its PID and stop that PID. Never kill by name (`pkill -f nest`): it matches other projects' processes on the machine.

## Before you finish

In `api/`: `npm run lint`, `npm run format`, `npm run typecheck` and `npm test` (needs Docker).

## Other skills

- `nestjs-feature`: the folder structure, modules, controllers, services, DTOs, status codes, error bodies, Server-Sent Events.
- `nestjs-data`: migrations, entities, repositories, transactions.
- `nestjs-testing`: integration tests, their database and their report.
- `nestjs-auth`: sign-in and permissions.
- `nestjs-production`: configuration, logs, health checks, rate limiting, OpenAPI, shutdown, deployment.

[references/docs-map.md](references/docs-map.md) lists the docs chapter and first-party package for each topic.

These skills started as Nest's official ones and are adapted to this project. Don't run `npx @nestjs/skills add`: it overwrites them with the originals, which teach unit tests, other ORMs and other migration tools.
