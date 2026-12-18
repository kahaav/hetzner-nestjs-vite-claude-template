---
name: nestjs-auth
description: Sign-in and permissions in this project's NestJS API with the first-party @nestjs/authentication and @nestjs/authorization packages - bearer JWTs signed with JWT_SECRET, refresh tokens in PostgreSQL, timing-safe password checks, a global guard with @Public(), and policies with @Can(). Use when adding or changing authentication or authorization.
license: MIT
---

# Authentication and authorization

The project has no sign-in yet. When it's needed, use the first-party packages rather than assembling it from `@nestjs/jwt`, Passport and bcrypt:

```bash
npm i @nestjs/authentication @nestjs/authorization
```

**Default: bearer JWTs.** The web app is on another origin (Cloudflare Pages), `JWT_SECRET` is already in the environment files and the production compose file, and `src/main.ts` already declares bearer auth for OpenAPI. Use something else only when the task asks for it.

Complete code, run in this project: [references/authentication.md](references/authentication.md), [references/authorization.md](references/authorization.md). Full docs: https://docs.nestjs.com/security/authentication.md and https://docs.nestjs.com/security/authorization.md.

## Adding sign-in to this project

1. **Tables through migrations** (`nestjs-data`): `users`, and `refresh_tokens` with `revoked_refresh_token_families`.
2. **`AuthenticationModule.forRootAsync()`** in `AppModule`, with `JWT_SECRET` from `ConfigService`, then an `AuthModule` with the token provider, the refresh token store and the routes.
3. **Every existing route is now closed.** The module registers a global guard, so `/` and `/books` answer 401. Put `@Public()` on the routes that should stay open, ask the user if it isn't clear which, and update their tests.
4. **`JWT_SECRET` in `test.env`** in `vitest.config.e2e.ts`: CI has no `api/.env`.
5. **A long enough secret everywhere.** The README's example value for `api/.env` is under 32 bytes, and the app then refuses to start. Update the README (`openssl rand -base64 32`), and tell the user to check the value on the server before they deploy.
6. **Integration tests**: one that signs up, signs in and calls a protected route for real, and the store's contract tests (`nestjs-testing`).

## Rules that matter

- **Check passwords with `PasswordHasher.verify(password, user?.passwordHash)`**, and only then decide. With no user it checks a dummy hash, so an unknown email takes as long as a wrong password. Never `if (!user) throw` before it.
- **Sign-in is `@Post()` + `@HttpCode(200)`**: it creates nothing.
- **Never hash, pad or derive a longer key from a short secret.** Replace the secret.
- **Refresh tokens need a store in PostgreSQL.** Without one they live in memory, and with `NODE_ENV=production` (which the Dockerfile sets) the app refuses to start. Never set `allowInMemoryStorage`. If clients may simply sign in again, `refreshToken: false` needs no store.
- **Refresh tokens rotate and detect theft.** Each works once; a reused one is a 401 and revokes every token from that sign-in. Access tokens stay valid until they expire, so keep `ttl` short.
- **Load the user on every request** in the provider's `validate()`, and read roles from it, not from token claims: a role change or a deleted user then takes effect at once.
- **Services read the user from `AuthenticationContext`** (`requireUser()`), a singleton backed by `AsyncLocalStorage`. No request-scoped providers, and no user passed through every method.
- **Import order is guard order**: `AuthenticationModule`, then `AuthorizationModule` and the rate limiter.
- **`@nestjs/authorization` denies every route that declares nothing.** Once it's imported, a signed-in user gets 403 on any handler without `@Can()`, `@Can.Anyone()` or `@Public()`; the startup log lists them.
- **401 or 403**: no or bad credentials is 401, signed in but not allowed is 403. Where the existence of a record is itself private, scope the query by owner and answer 404.
- **Password hashes stay in the repository**: `select: false` on the column, and no DTO has the field.
- **Streams authenticate once.** An open SSE connection keeps its user after the token expires or the user is deleted. End it with `takeUntil()` on a revocation signal (`nestjs-feature`, `references/http.md`).
- **Throttle sign-in, sign-up and refresh** more tightly than other routes (`nestjs-production`). A hash takes about 0.3 s and 128 MiB.

## When the task asks for something else

| The app needs | Use |
| --- | --- |
| Keys for scripts and partners | `ApiKeyProvider`. Store only the hash, in a table of your own, and let only a signed-in user manage keys, never a key itself |
| Browser sessions | `SessionCookieProvider` + `SignInService`, a session store in PostgreSQL, the web app in `session.trustedOrigins`, CORS with `credentials: true` and an explicit origin |
| Google, Microsoft and other providers, magic links, TOTP, passkeys | The same package; each has a section in the docs |
| Roles or ownership checks | `@nestjs/authorization` policies |

Each store is a table from a dbmate migration behind a repository class, like the refresh tokens, and the package's `authenticationStoreContract()` tests it.
