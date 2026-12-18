# Bearer JWT sign-in, complete

The files below ran in a copy of this project: Nest 12.7, `@nestjs/authentication` 1.0.0, PostgreSQL 17 with the migrations below, also built and started with `NODE_ENV=production`. Reference: https://docs.nestjs.com/security/authentication.md (about 200 KB: fetch it and read the section you need). Its storage examples use Drizzle; use the TypeORM repository below instead.

## Tables

The `users` migration, entity and repository are in `nestjs-data`'s `references/data.md`. Create each file with `npm run db:new -- <name>`.

```sql
-- db/migrations/20261218090200_create_refresh_tokens.sql
-- migrate:up
CREATE TABLE refresh_tokens (
  id                text PRIMARY KEY,
  family_id         text NOT NULL,
  user_id           text NOT NULL,
  created_at        timestamptz NOT NULL,
  expires_at        timestamptz NOT NULL,
  family_expires_at timestamptz NOT NULL,
  used_at           timestamptz,
  claims            jsonb
);
CREATE INDEX refresh_tokens_user_id_idx ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_family_expires_at_idx ON refresh_tokens (family_expires_at);

CREATE TABLE revoked_refresh_token_families (
  family_id  text PRIMARY KEY,
  revoked_at timestamptz NOT NULL DEFAULT now()
);

-- migrate:down
DROP TABLE revoked_refresh_token_families;
DROP TABLE refresh_tokens;
```

## Registration

```typescript
// src/app.module.ts, in imports, before the feature modules
AuthenticationModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    accessToken: { key: config.getOrThrow<string>('JWT_SECRET'), ttl: '15m' },
  }),
}),
AuthorizationModule.forRoot(), // if used, after AuthenticationModule
AuthModule,
```

Lifetimes are milliseconds or strings (`'15m'`, `'14d'`); `3600` is 3.6 seconds.

```typescript
// src/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from '@/auth/auth.controller.js';
import { AuthService } from '@/auth/auth.service.js';
import { JwtAuth } from '@/auth/jwt-auth.provider.js';
import {
  RefreshTokenEntity,
  RevokedRefreshTokenFamilyEntity,
} from '@/auth/refresh-token.entity.js';
import { RefreshTokensRepository } from '@/auth/refresh-tokens.repository.js';
import { UsersModule } from '@/users/users.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RefreshTokenEntity,
      RevokedRefreshTokenFamilyEntity,
    ]),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuth, RefreshTokensRepository],
})
export class AuthModule {}
```

Tell the package your user type once. `@CurrentUser()`, `AuthenticationContext` and the providers follow it:

```typescript
// src/auth/authentication-types.ts
import type { UserEntity } from '@/users/user.entity.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: UserEntity;
  }
}
```

## Who a token belongs to

```typescript
// src/auth/jwt-auth.provider.ts
import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UserEntity } from '@/users/user.entity.js';
import { UsersRepository } from '@/users/users.repository.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<UserEntity> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super(); // verifies with the module's accessToken options
    registry.registerProvider(this);
  }

  /** Runs on every request, so a deleted user or a changed role applies at once. */
  validate({ sub }: JwtClaims): Promise<UserEntity | null> | null {
    return sub ? this.users.findById(Number(sub)) : null;
  }
}
```

## Refresh tokens in PostgreSQL

```typescript
// src/auth/refresh-token.entity.ts
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Maps the refresh_tokens table, which is created in db/migrations. */
@Entity('refresh_tokens')
export class RefreshTokenEntity {
  @PrimaryColumn('text')
  id: string;

  @Column('text', { name: 'family_id' })
  familyId: string;

  @Column('text', { name: 'user_id' })
  userId: string;

  @Column('timestamptz', { name: 'created_at' })
  createdAt: Date;

  @Column('timestamptz', { name: 'expires_at' })
  expiresAt: Date;

  @Column('timestamptz', { name: 'family_expires_at' })
  familyExpiresAt: Date;

  @Column('timestamptz', { name: 'used_at', nullable: true })
  usedAt: Date | null;

  @Column('jsonb', { nullable: true })
  claims: Record<string, any> | null;
}

/** Maps the revoked_refresh_token_families table. */
@Entity('revoked_refresh_token_families')
export class RevokedRefreshTokenFamilyEntity {
  @PrimaryColumn('text', { name: 'family_id' })
  familyId: string;
}
```

```typescript
// src/auth/refresh-tokens.repository.ts
import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Repository } from 'typeorm';
import {
  RefreshTokenEntity,
  RevokedRefreshTokenFamilyEntity,
} from '@/auth/refresh-token.entity.js';

@Injectable()
export class RefreshTokensRepository implements RefreshTokenStore {
  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly tokens: Repository<RefreshTokenEntity>,
    @InjectRepository(RevokedRefreshTokenFamilyEntity)
    private readonly revoked: Repository<RevokedRefreshTokenFamilyEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const token = await this.tokens.findOneBy({ id });
    if (!token) return undefined;
    const { usedAt, claims, ...record } = token;
    // The contract wants absent fields, not null.
    return { ...record, ...(usedAt && { usedAt }), ...(claims && { claims }) };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.tokens.delete({ familyExpiresAt: LessThan(record.createdAt) });
    await this.tokens.insert(record as RefreshTokenEntity);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const { affected } = await this.tokens.update(
      { id, usedAt: IsNull() },
      { usedAt: at },
    );
    return affected === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.revoked.upsert({ familyId }, ['familyId']);
  }

  isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    return this.revoked.existsBy({ familyId });
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.revoked.query(
      `INSERT INTO revoked_refresh_token_families (family_id)
       SELECT DISTINCT family_id FROM refresh_tokens WHERE user_id = $1
       ON CONFLICT DO NOTHING`,
      [userId],
    );
  }
}
```

- `markRefreshTokenUsed` must stay one conditional `UPDATE`: that's what makes exactly one of several parallel refreshes win.
- Revocations are kept in their own table because a token can be saved after its family was revoked.
- Expired tokens are deleted when a new one is saved. `revoked_refresh_token_families` grows by one small row per revocation; if that ever matters, delete rows older than the refresh token's `absoluteTtl` (90 days by default).

## Routes

DTOs: `CredentialsRequestDto` (`@IsEmail() email`, `@IsString() @Length(12, 200) password`), `RefreshRequestDto` (`refreshToken`) and `TokenResponseDto` (`accessToken`, `refreshToken`, `expiresIn`), each also in `web/src/dtos/`.

```typescript
// src/auth/auth.service.ts
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import type { CredentialsRequestDto } from '@/auth/dtos/credentials-request.dto.js';
import type { TokenResponseDto } from '@/auth/dtos/token-response.dto.js';
import { UsersRepository } from '@/users/users.repository.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async signUp({ email, password }: CredentialsRequestDto): Promise<void> {
    const hash = await this.passwordHasher.hash(password);
    const user = await this.users.create(email, hash);
    if (!user) throw new ConflictException('Email already registered');
  }

  async signIn(input: CredentialsRequestDto): Promise<TokenResponseDto> {
    const user = await this.users.findWithPasswordHash(input.email);
    // With no user this checks a dummy hash, so the timing doesn't reveal
    // which emails exist. Don't return early before it.
    const valid = await this.passwordHasher.verify(
      input.password,
      user?.passwordHash,
    );
    if (!valid || !user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokens.issue(String(user.id), { method: 'password' });
  }

  /** An unknown, expired or reused token is a 401. */
  refresh(refreshToken: string): Promise<TokenResponseDto> {
    return this.tokens.refresh(refreshToken);
  }
}
```

```typescript
// src/auth/auth.controller.ts
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { AuthService } from '@/auth/auth.service.js';
import { CredentialsRequestDto } from '@/auth/dtos/credentials-request.dto.js';
import { RefreshRequestDto } from '@/auth/dtos/refresh-request.dto.js';
import { TokenResponseDto } from '@/auth/dtos/token-response.dto.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('sign-up')
  signUp(@Body() body: CredentialsRequestDto): Promise<void> {
    return this.auth.signUp(body);
  }

  @Post('sign-in')
  @HttpCode(200) // creates nothing, so not the default 201
  signIn(@Body() body: CredentialsRequestDto): Promise<TokenResponseDto> {
    return this.auth.signIn(body);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() body: RefreshRequestDto): Promise<TokenResponseDto> {
    return this.auth.refresh(body.refreshToken);
  }
}
```

- A wrong password and an unknown email get the same status and body. Sign-up can still reveal that an address exists (409); if that matters, answer it the same way too and email the owner.
- If you raise the minimum password length later, use a separate DTO without it for sign-in, or users with older passwords can't sign in.
- Sign out with `tokens.revoke(refreshToken)`, and everywhere with `tokens.revokeAll(String(user.id))`, after a password change too. Access tokens stay valid until they expire.

## Reading the user

- In services: inject `AuthenticationContext` and call `requireUser()`. `run({ user }, fn)` runs code as a user outside a request, such as a scheduled job.
- In controllers: `@CurrentUser()`, or `@CurrentUser('id')` for one property.
- `@Authenticate({ optional: true })` on a route lets anonymous callers in with `user === null`; bad credentials are still a 401.

A request without credentials gets 401 with `errorCode: 'missing_credentials'`; an expired or bad token gets 401 with `error="invalid_token"` in `WWW-Authenticate`, which tells the web app to refresh.

## Tests

The complete `test/auth.e2e-spec.ts`, and the helper that signs users in cheaply, are in `nestjs-testing`'s `references/testing.md`.

## Mistakes

- Returning early for an unknown email before checking the password.
- Putting roles or permissions in token claims, then trusting them after they change.
- Forgetting `@Public()` on sign-up and sign-in, or putting it on a controller that also has private routes.
- Storing refresh tokens or API keys in plaintext. The package hands the store a SHA-256 as `id`; keep it that way.
