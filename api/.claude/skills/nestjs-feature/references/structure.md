# Conventions: where logic goes, how to organize modules, what to avoid

The folder map is in `nestjs-feature`'s `SKILL.md`. These are the conventions behind it: those an experienced Nest team follows, adapted to this project, and the ones coding agents most often get wrong.

## Where logic goes

1. **Controllers do HTTP only**: read params, call one service method, set status codes and headers. No business rules, no queries.
2. **Services hold the use cases and rules** ("an archived note can't be edited"). They don't know about HTTP: no `Request`, `Response` or `@Res()` in them, so a scheduled job can call them too.
3. **Data access lives in the feature's repository class** (`books.repository.ts`, around TypeORM's `Repository`), never in controllers, and never as raw SQL scattered across services. It takes and returns entities.
4. **Shape at the edge, rules in the service.** Types, lengths and formats go in the DTO; checks that need the database ("email taken", "over quota") go in the service, with a constraint in the migration behind them.
5. **Permissions:** route-level checks with `@Can()`, record-level checks in the service after loading the record (`nestjs-auth`).
6. **Response shapes in one place per resource**: a mapper function in the service file (`toBook`), not ad hoc spreads in each handler. Never return entities directly: they leak password hashes, internal columns and lazy relations.
7. **Cross-cutting concerns go in the building block made for them:** authentication and access in guards; logging, timing and response mapping in interceptors; the error body in one exception filter; parsing and transformation in pipes; raw request work before routing in middleware. Business rules go in none of them.
8. **Services throw Nest exceptions** (`NotFoundException`, `ConflictException`, ...) instead of returning `null` or error codes that every controller has to translate.

## Modules and features

9. **One module per feature or business capability** (`notes`, `billing`, `identity`), never per technical layer: no top-level `controllers/`, `services/` or `repositories/` folders.
10. **A feature folder holds everything about it:** module, controller, service, repository, entity, policy, and its DTOs in `dtos/`. Its tests are in `test/<feature>.e2e-spec.ts`, and its tables in `db/migrations/`.
11. **Export as little as possible.** A module's `exports` are its public API: only what other modules actually inject.
12. **Reading another feature's table:** register its entity in your own module (`TypeOrmModule.forFeature([BookEntity])` in the module that needs it) rather than importing the other feature's module. Feature modules importing each other is how circular module dependencies start. Go through the owning feature's service only when the operation has to run that feature's rules or side effects.
13. **Shared infrastructure gets its own modules** (database, config, mail, logging), imported where needed. Avoid `@Global()` in general, and always for feature modules: a global module hides who depends on what, and makes modules hard to move. Packages that register themselves globally (`ConfigModule` with `isGlobal`, the database module) are the usual exception.
14. **No catch-all `SharedModule` or `CommonModule`** that everything imports. Pure helpers go in plain files in `src/common/`; anything with dependencies goes in a small, focused module.
15. **The root `AppModule` composes**: feature modules, infrastructure modules and app-wide providers (`APP_GUARD`, `APP_FILTER`, ...). No feature controllers or services of its own.
16. **A cycle between feature modules means a boundary is wrong.** Extract what both need into a third module, register the repository you need (item 12), or communicate through events. `forwardRef()` is the last resort.
17. **Side effects across features** ("when a user is deleted, cancel their reminders"): a direct service call or `ON DELETE CASCADE` when it must happen with the change; a domain event (`@nestjs/event-emitter`) or a row for a scheduled job when it needn't.

## Configuration

18. All configuration through `@nestjs/config`, validated at startup; no `process.env` reads scattered through services.
19. Typed namespaces (`registerAs('database', () => ({...}))`, injected with `@Inject(databaseConfig.KEY)`) instead of string keys everywhere.
20. Module options from configuration: `forRootAsync({ inject: [ConfigService], useFactory })`, not `forRoot({ secret: process.env.X })`.
21. Secrets never in code or committed files; a separate key per environment.

## Code style

22. **Constructor injection only.** `new SomeService()` inside a provider bypasses the container: its dependencies and lifecycle hooks stop applying, and a test can't replace it if it calls a third party.
23. **A class of its own for every third party** (a payment provider, a mailer): it's the one thing integration tests replace. An interface plus a token only where there's a second implementation, not for every class.
24. **Providers are stateless singletons.** Per-request data comes from arguments or a context service (`AuthenticationContext`), never from fields.
25. **Small, single-purpose services.** Split one that injects many unrelated collaborators, or whose methods share nothing.
26. **Naming:** `notes.module.ts`/`NotesModule`, `notes.controller.ts`, `notes.service.ts`, `notes.repository.ts`; `note.entity.ts`/`NoteEntity`; `dtos/note-request.dto.ts`/`NoteRequestDto`, `NoteResponseDto`, `NoteParamsDto`. Files with DTOs must end in `.dto.ts`, or the OpenAPI plugin skips them.
27. **Entities and DTOs stay apart**: request, response and entity are separate classes, and none extends another. Create and replace can share one request DTO, as books do; a partial update gets its own. Blurring them is how a read-then-`save()` update resurrects deleted rows and how password hashes reach responses.

## Performance

28. **Stay on the Express adapter.** A route that waits on the database gains little from a faster one. Nest's docs describe the others (`/http/performance`) if a measured problem ever calls for it.
29. **Never block the event loop.** One Node process serves every request on one thread: a CPU-heavy loop (image or PDF processing, big JSON transforms, compression, synchronous crypto such as `bcrypt.hashSync`/`scryptSync`, regexes on untrusted input) stalls every other request on the instance. Move such work to a `worker_threads` pool, use the async APIs, and stream large payloads instead of building them in memory.

## Errors and logs

30. One global exception filter for the error body; log unexpected errors there, once.
31. Don't catch just to log and rethrow. Catch to handle (retry, fall back, map to a domain error) or to add context.
32. A `Logger` per class (`new Logger(NotesService.name)`) with structured params; never `console.log`.

## What to avoid

33. Request-scoped providers for convenience: the scope spreads to every dependent and costs an instance chain per request.
34. `@Res()` without `passthrough: true`.
35. Business rules in guards, interceptors, middleware or custom decorators: hidden and hard to find. A decorator carries metadata or extracts a parameter; it doesn't query the database.
36. "God" services (`UsersService` doing sign-in, profile, billing and email).
37. Copy-pasted helpers across features; extract them once.
38. Deep inheritance between services or controllers; compose instead.
39. Architecture beyond the problem: CQRS, ports-and-adapters layers, or base repositories. Module, controller, service and repository are enough; add structure when a feature needs it.
40. Microservices before they're needed. A modular monolith with clean module boundaries (items 9-17) splits later.
41. `synchronize: true` or TypeORM migrations anywhere (dbmate owns the schema, `nestjs-data`), `any`-typed bodies, "temporarily" disabled validation, TypeScript `strict` off.
42. Barrel files (`index.ts` re-exporting a feature) inside an app: they make circular imports easy, which show up as `undefined` providers at startup.

## Testing and change

43. Integration tests only, through HTTP against a real PostgreSQL (`nestjs-testing`). Never split a class or export a function just to unit test it.
44. Put app-wide pipes, filters and guards in modules, not in `main.ts`, so that the tests run with them.
45. One change carries its whole feature: migration, entity, DTOs in `api/` and `web/`, module wiring and integration tests together.

## Growing

46. Dozens of modules: group them by domain (`src/catalog/products`, `src/catalog/categories`); module boundaries become ownership lines between teams.
47. External clients: version the API (`app.enableVersioning()`), and never change a released response shape silently.
