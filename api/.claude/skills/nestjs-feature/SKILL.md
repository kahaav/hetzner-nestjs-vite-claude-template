---
name: nestjs-feature
description: The folder structure of this project's NestJS API and where every kind of file goes, and how to add or change HTTP endpoints - the module, controller, service, repository, entity and DTOs of a feature, request validation with class-validator, status codes, error response bodies, request IDs, versioning and Server-Sent Events. Use when creating, moving or naming any file in api/src, or adding or changing endpoints.
license: MIT
---

# Structure and features

## Project structure

`src/books/` and `test/books.e2e-spec.ts` are the reference: read them first and copy their shape.

```
api/
  db/migrations/
    <timestamp>_create_books.sql   the only place the schema changes
  src/
    main.ts                        bootstrap only
    app.module.ts                  imports the modules, registers app-wide providers
    books/                         one folder per feature, named in the plural
      books.module.ts
      books.controller.ts          HTTP
      books.service.ts             rules, and the mappers toEntity and toBook
      books.repository.ts          queries
      book.entity.ts               maps the table (singular)
      dtos/
        book-request.dto.ts        body
        book-params.dto.ts         path parameters
        book-response.dto.ts       what the route returns
  test/
    books.e2e-spec.ts              one file per feature; never beside the code
web/src/dtos/
  book.dto.ts                      the same request and response types, for the web app
```

`src/app.controller.ts` and `src/app.service.ts` are samples: don't add to them.

Where the rest goes. None of it exists until a feature needs it:

| What | Where |
| --- | --- |
| Query string DTO, partial update DTO | `src/books/dtos/book-list-query.dto.ts`, `book-patch-request.dto.ts` |
| Permission policy | `src/books/book.policy.ts` |
| Scheduled job of a feature | `src/books/books.job.ts`, which calls the service |
| A second table of the same feature | Its entity and repository in the same folder |
| Sign-in | `src/auth/`, with the users table in `src/users/` |
| A third party (mail, payments) | A module of its own, `src/mail/mail.module.ts` with `mail.client.ts` |
| Health checks, rate limiting | `src/health/`, `src/rate-limit/` |
| Environment validation | `src/config/env.ts` |
| App-wide filter, interceptor or pipe | `src/common/<name>.filter.ts`, registered in `AppModule` |
| A pure helper used by several features | `src/common/<name>.ts`. Used by one feature: keep it in that folder |
| Shared test helper | `test/<name>.ts`, without `.e2e-spec` in the name |

Don't create top-level `controllers/`, `services/`, `entities/` or `dtos/` folders, a `SharedModule`, or `index.ts` files that re-export. If something fits none of these places, say where you put it and why.

## Adding a feature, in order

1. **Migration**: `npm run db:new -- create_notes` and the SQL (`nestjs-data`).
2. **`note.entity.ts`**, mapping the table.
3. **`dtos/`**: `note-request.dto.ts`, `note-response.dto.ts`, `note-params.dto.ts`, and the same request and response types in `web/src/dtos/note.dto.ts`.
4. **`notes.repository.ts`**, **`notes.service.ts`**, **`notes.controller.ts`**, **`notes.module.ts`**, and the module in `AppModule`'s `imports`.
5. **`test/notes.e2e-spec.ts`** (`nestjs-testing`). No unit tests.

## What each layer does

| Layer | Does | Doesn't |
| --- | --- | --- |
| Controller | Parameters, one service call, status codes | Rules, queries, mapping |
| Service | Rules, mapping between DTOs and entities, throws Nest exceptions | `Request`, `Response`, SQL |
| Repository | Queries; takes and returns entities | DTOs, HTTP exceptions |
| Entity | Maps the table | Extends or implements a DTO |

- One module per feature, never per layer. Export only what others inject.
- To read another feature's table, register its entity in your own module (`TypeOrmModule.forFeature([BookEntity])`) instead of importing the other feature's module: that's how circular module dependencies start.
- Avoid `@Global()`, always for feature modules; no catch-all `SharedModule`.
- Never return an entity: map it, as `toBook` in `books.service.ts` does.
- Never block the event loop: CPU-heavy work goes to `worker_threads`.

More conventions, with the reasons: [references/structure.md](references/structure.md).

## When it doesn't start

- `Nest can't resolve dependencies of the NotesService (?)`, with `?` at index N: the Nth constructor parameter isn't provided in this module's scope. Add the provider to `providers`, or `exports` it from its module and import that module. The parameter shows as `Function` or `Object` when it was imported with `import type`.
- The same error naming `NoteEntityRepository`: `TypeOrmModule.forFeature([NoteEntity])` is missing from the module.
- Two modules importing each other: break the cycle by moving the shared provider to a third module; `forwardRef()` is the last resort.

**Modules and providers that start but misbehave** (details: [references/modules.md](references/modules.md)):

- A class listed in the `providers` of two modules is two instances with separate state. List it once, `export` it, import that module.
- `Scope.REQUEST` spreads: everything that injects a request-scoped provider becomes request-scoped too, lifecycle hooks never run on them, and a `@Cron()` in such a class is never scheduled. For per-request data use `AuthenticationContext` or `AsyncLocalStorage` instead.

**Where code runs**, per request: middleware → guards → interceptors (before) → pipes → handler → interceptors (after) → exception filters. So a guard sees the raw, unvalidated body, validation errors come after authentication (a bad body from an anonymous caller is a 401, not a 400), and an interceptor's response mapping doesn't apply to thrown errors.

## Validation

The global `ValidationPipe` checks every parameter typed with a DTO class, strips undeclared properties and converts types. The three that go wrong most:

- A DTO imported with `import type` isn't validated at all.
- `@IsOptional()` lets `null` through every other rule. For a PATCH body: `PartialType(NoteRequestDto, { skipNullProperties: false })`, from `@nestjs/swagger`.
- Nested objects need `@ValidateNested()` plus `@Type(() => AddressDto)`; without `@Type()` any value passes.

Details: [references/validation.md](references/validation.md).

## Status codes and errors

- `@Post()` answers 201 and every other method 200. A POST that creates nothing needs `@HttpCode(200)`; a DELETE, `@HttpCode(204)`.
- Throw Nest's exceptions (`NotFoundException`, `ConflictException`, `ForbiddenException`, ...) from services; anything else becomes a 500.
- Path and query parameters are strings. Convert them in a params or query DTO, as `BookParamsDto` does.
- Nest's error body is `{ statusCode, message, error }`. If the contract fixes another shape, add one global exception filter: [references/http.md](references/http.md).

## Routes and responses that surprise

- Route order matters on Express: `@Get(':id')` declared before `@Get('search')` answers `/search` with `id = 'search'`. Declare static paths first.
- Wildcards are named: `files/{*path}` matches `/files/` and `/files/a/b`, `files/*path` needs at least one segment; neither matches bare `/files`.
- Query strings are flat: `?filter[status]=done` gives the key `filter[status]`.
- A global interceptor that wraps responses also wraps every SSE event: skip those routes in it.
- `@Catch()` with no argument catches `HttpException` too. Handle that first, or every 400, 401 and 404 becomes a 500.
- In a guard, use `reflector.getAllAndOverride(KEY, [context.getHandler(), context.getClass()])`; `reflector.get(KEY, context.getHandler())` misses metadata on the controller class.
- `CacheInterceptor` keys responses by URL: on a route that answers per user, the next user gets the first user's response.
- `app.useGlobalFilters(new X())` and its siblings in `main.ts` have no dependency injection, and the integration tests don't see them. Register `APP_FILTER`, `APP_PIPE`, `APP_GUARD` or `APP_INTERCEPTOR` providers in a module instead.

## Server-Sent Events

`@Sse('events')` on a handler that returns an `Observable<MessageEvent>`; release per-client resources in `finalize()`, which runs when the client disconnects. Guards run once, when the stream opens, so a stream keeps its user after the token is revoked or the user is deleted: complete it then with `takeUntil()`. Example in [references/http.md](references/http.md).

Request IDs, a global prefix, API versioning, body size limits, raw bodies for webhook signatures and response headers are in [references/http.md](references/http.md) too.

## Before you finish

`npm run lint`, `npm run format`, `npm run typecheck` and `npm test`, in `api/`; the first three in `web/` if you changed its DTOs.
