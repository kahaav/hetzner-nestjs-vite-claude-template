# Production recipes

The environment, rate limit, health and OpenAPI parts ran in a copy of this project on Nest 12.7 with `@nestjs/config` 12.1.1, `@nestjs/throttler` 6.8.0, `@nestjs/terminus` 12.2.1 and `@nestjs/swagger` 12.1.3, built and started with `NODE_ENV=production`. The other parts come from Nest's own skills, adapted to this project.

Docs: https://docs.nestjs.com/application/configuration.md, https://docs.nestjs.com/application/logger.md, https://docs.nestjs.com/reliability/terminus.md, https://docs.nestjs.com/security/rate-limiting.md, https://docs.nestjs.com/openapi/introduction.md, https://docs.nestjs.com/fundamentals/lifecycle-events.md

## main.ts

What to add to the existing `bootstrap`, when the task calls for it:

```typescript
import { ConsoleLogger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: new ConsoleLogger({
    json: true,
    logLevels: ['log', 'warn', 'error', 'fatal'],
    redact: ['password', 'authorization'],
  }),
});
app.set('trust proxy', 1); // Caddy: req.ip is the client's address
app.enableShutdownHooks();

const server = app.getHttpServer();
server.keepAliveTimeout = 125_000; // longer than Caddy keeps idle connections (2 minutes)
server.headersTimeout = 126_000; // must stay above keepAliveTimeout
```

The integration tests don't run `main.ts`, so check these by starting the built app.

## The environment, validated at startup

```typescript
// src/config/env.ts
import { plainToInstance, Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  Matches,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

/** The environment variables the API reads. Checked once, at startup. */
export class Env {
  @Matches(/^postgres(ql)?:\/\//)
  DATABASE_URL: string;

  @IsString()
  @MinLength(32)
  JWT_SECRET: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  THROTTLE_LIMIT: number = 100;
}

export const validateEnv = (values: Record<string, unknown>): Env => {
  const env = plainToInstance(Env, values, { exposeDefaultValues: true });
  const errors = validateSync(env, { whitelist: true });
  if (errors.length) {
    throw new Error(
      errors.flatMap((e) => Object.values(e.constraints ?? {})).join('; '),
    );
  }
  return env;
};
```

```typescript
// src/app.module.ts
ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
```

Checked: with a short `JWT_SECRET` the app stops with `JWT_SECRET must be longer than or equal to 32 characters`, and `config.getOrThrow<number>('THROTTLE_LIMIT')` is a number. `ConfigService` serves what `validateEnv` returns, so declare every variable the API reads, and require only those it uses.

## Rate limiting, per user

```typescript
// src/rate-limit/rate-limit.module.ts
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

/** Imported after AuthenticationModule, so that request.user is set here. */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          { ttl: 60_000, limit: config.getOrThrow<number>('THROTTLE_LIMIT') },
        ],
        getTracker: (req) =>
          req.user ? `user:${req.user.id}` : `ip:${req.ip}`,
      }),
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class RateLimitModule {}
```

```typescript
// src/app.module.ts, in imports
AuthenticationModule.forRootAsync({ ... }),
RateLimitModule, // after it
```

- Checked: with a limit of 3, the fourth request is a 429 with `Retry-After: 60`.
- Tighten a route with `@Throttle({ default: { limit: 5, ttl: 60_000 } })`: sign-in, sign-up, refresh, anything that sends email.
- `@Public()` routes have no user, so they count per IP. Without sign-in in the app, leave `getTracker` out.
- A *named* throttler sends `Retry-After-<name>` instead of `Retry-After`.
- For one budget across all routes: `` generateKey: (context, tracker, name) => `${name}:${tracker}` ``.

## Health and readiness

```typescript
// src/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  HealthCheck,
  HealthCheckService,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';

@Public()
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: TypeOrmHealthIndicator,
  ) {}

  /** The process is up. Checks no dependency: a restart doesn't fix a database. */
  @Get('health')
  live() {
    return { status: 'ok' };
  }

  /** It can serve requests. 503 when a check fails. */
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.database.pingCheck('database', { timeout: 1000 }),
    ]);
  }
}
```

```typescript
// src/health/health.module.ts
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from '@/health/health.controller.js';

@Module({ imports: [TerminusModule], controllers: [HealthController] })
export class HealthModule {}
```

`@nestjs/terminus` finds the TypeORM connection by itself. Leave out `@Public()` or `@SkipThrottle()` when the app doesn't have that package. Checked: `/ready` answers `{"status":"ok","info":{"database":{"responseTime":4,"status":"up"}},...}`.

To make Compose restart order and the deploy depend on it, add a `healthcheck` to the `api` service: `["CMD", "wget", "-qO-", "http://127.0.0.1:3000/ready"]`. Ask first: it changes how production starts.

## Shutdown with open streams

```typescript
@Injectable()
export class EventsService implements BeforeApplicationShutdown {
  private readonly bus = new Subject<AppEvent>();
  beforeApplicationShutdown() {
    this.bus.complete(); // ends open SSE responses, so the HTTP server can close
  }
}
```

Timers and intervals stop in `onModuleDestroy()`. `@nestjs/typeorm` closes its connections itself.

## Work that survives a restart

A table from a migration (`id`, `payload jsonb`, `due_at timestamptz`, `status text CHECK (...)`, an index on `(status, due_at)`) and a job that claims what's due in one statement, so that nothing is sent twice:

```sql
UPDATE emails SET status = 'sending'
WHERE id IN (
  SELECT id FROM emails
  WHERE status = 'pending' AND due_at <= now()
  ORDER BY due_at LIMIT 20
  FOR UPDATE SKIP LOCKED
)
RETURNING *;
```

Send after the statement has committed, not inside a transaction, then mark the row `sent`. Decide what happens to rows left in `sending` by a crash: retry them if sending twice is harmless.

Test it through the database: insert a row that is due, call the job's method with `app.get(...)`, and assert on the fake mail client and the row.
