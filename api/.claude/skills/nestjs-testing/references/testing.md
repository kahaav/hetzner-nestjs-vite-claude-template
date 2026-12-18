# Integration test recipes

Run against this project's setup with Nest 12.7, Vitest 4 and PostgreSQL 17, except where a recipe says otherwise. `describe`, `it`, `expect` and `vi` are globals.

## A feature without sign-in

Copy `test/books.e2e-spec.ts`. It boots the app once per file, drives one book from creation to deletion, and loops over invalid inputs.

## Shared helpers

Once a second test file needs signed-in users, put this in `test/create-app.ts` (the name must not end in `.e2e-spec.ts`):

```typescript
// test/create-app.ts
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { AppModule } from '@/app.module.js';
import { UsersRepository } from '@/users/users.repository.js';

/** Boots the real app. Override only providers that call third parties. */
export const createApp = async (
  override: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
): Promise<INestApplication<App>> => {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  const module = await override(builder).compile();
  const app = module.createNestApplication<INestApplication<App>>();
  return app.init();
};

/** Creates a user and returns the Authorization header that signs them in. */
export const createUser = async (app: INestApplication<App>) => {
  const email = `${randomUUID()}@test.io`;
  const user = await app.get(UsersRepository).create(email, 'unused-hash');
  const { accessToken } = await app
    .get(TokenService)
    .issue(String(user!.id), { method: 'password' });
  return { id: user!.id, authorization: `Bearer ${accessToken}` };
};
```

`TokenService.issue()` signs a user in without hashing a password, which takes about 0.3 s each time. Keep one test that signs in through the real route (below).

## A feature with owners, paging and permissions

```typescript
// test/notes.e2e-spec.ts
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import type { NoteResponseDto } from '@/notes/dtos/note-response.dto.js';
import { NotesRepository } from '@/notes/notes.repository.js';
import { createApp, createUser } from './create-app.js';

describe('Notes (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(() => app.close());

  const createNote = async (authorization: string, title = 'Milk') => {
    const { body } = await request(app.getHttpServer())
      .post('/notes')
      .set({ authorization })
      .send({ title })
      .expect(201);
    return body as NoteResponseDto;
  };

  it('needs a signed-in user', async () => {
    await request(app.getHttpServer()).get('/notes').expect(401);
  });

  it('pages through the notes of the user only', async () => {
    const http = request(app.getHttpServer());
    const { authorization } = await createUser(app);
    const other = await createUser(app);
    const notes: NoteResponseDto[] = [];
    for (const title of ['a', 'b', 'c']) {
      notes.push(await createNote(authorization, title));
    }
    await createNote(other.authorization);

    await http
      .get('/notes?limit=2')
      .set({ authorization })
      .expect(200, { items: notes.slice(0, 2), nextCursor: notes[1].id });
    await http
      .get(`/notes?limit=2&after=${notes[1].id}`)
      .set({ authorization })
      .expect(200, { items: notes.slice(2), nextCursor: null });
    await http.get('/notes?limit=101').set({ authorization }).expect(400);
  });

  it('changes a note, but not to null and not for someone else', async () => {
    const http = request(app.getHttpServer());
    const { authorization } = await createUser(app);
    const other = await createUser(app);
    const note = await createNote(authorization);
    const url = `/notes/${note.id}`;
    const changed = { ...note, title: 'Bread' };

    await http
      .patch(url)
      .set({ authorization })
      .send({ title: 'Bread' })
      .expect(200, changed);
    await http.patch(url).set({ authorization }).send({}).expect(200, changed);
    await http
      .patch(url)
      .set({ authorization })
      .send({ title: null })
      .expect(400);
    await http
      .patch(url)
      .set({ authorization: other.authorization })
      .send({ title: 'x' })
      .expect(404);
  });

  it('lets only the owner and admins delete a note', async () => {
    const http = request(app.getHttpServer());
    const { authorization } = await createUser(app);
    const other = await createUser(app);
    const first = await createNote(authorization);
    const second = await createNote(authorization);
    const asOther = { authorization: other.authorization };

    await http.delete(`/notes/${first.id}`).set(asOther).expect(403);
    await http.delete(`/notes/${first.id}`).set({ authorization }).expect(204);

    await app
      .get(DataSource)
      .query(`UPDATE users SET role = 'admin' WHERE id = $1`, [other.id]);
    await http.delete(`/notes/${second.id}`).set(asOther).expect(204);
  });

  it('rolls back when a step of a transaction fails', async () => {
    const { id, authorization } = await createUser(app);
    await createNote(authorization);
    const notes = app.get(NotesRepository);
    await expect(
      notes.replaceAll(id, null as unknown as string),
    ).rejects.toThrow('not-null');
    expect(await notes.findPage(id, 10, 0)).toHaveLength(1);
  });

  it('does not bring back a deleted row on update', async () => {
    const { id, authorization } = await createUser(app);
    const note = await createNote(authorization);
    const notes = app.get(NotesRepository);
    await notes.delete(note.id);
    expect(await notes.update(id, note.id, { title: 'x' })).toBeNull();
  });
});
```

The last two tests call the repository directly because no route of this sample reaches those cases. It's still the real repository on the real database. Prefer a route when there is one.

## Sign-in

```typescript
// test/auth.e2e-spec.ts
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import type { TokenResponseDto } from '@/auth/dtos/token-response.dto.js';
import { createApp } from './create-app.js';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(() => app.close());

  it('signs up, signs in, calls a protected route and refreshes', async () => {
    const http = request(app.getHttpServer());
    const email = `${randomUUID()}@test.io`;
    const user = { email, password: 'correct horse battery' };
    await http.post('/auth/sign-up').send(user).expect(201);
    await http.post('/auth/sign-up').send(user).expect(409);

    const wrong = { ...user, password: 'wrong horse battery' };
    const unknown = { ...user, email: `${randomUUID()}@test.io` };
    const a = await http.post('/auth/sign-in').send(wrong).expect(401);
    const b = await http.post('/auth/sign-in').send(unknown).expect(401);
    expect(a.body).toEqual(b.body);

    const signIn = await http.post('/auth/sign-in').send(user).expect(200);
    const { accessToken, refreshToken } = signIn.body as TokenResponseDto;
    await http
      .get('/notes')
      .set({ authorization: `Bearer ${accessToken}` })
      .expect(200);

    const refreshed = await http
      .post('/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    const newer = (refreshed.body as TokenResponseDto).refreshToken;
    // Reusing a spent token is refused, and revokes the newer one too.
    await http.post('/auth/refresh').send({ refreshToken }).expect(401);
    await http.post('/auth/refresh').send({ refreshToken: newer }).expect(401);
  });

  // The package's own checks for a refresh token store, run on the real table.
  it.each(
    authenticationStoreContract(
      () => ({ refreshTokens: app.get(AuthenticationStorage).refreshTokens }),
      { contracts: ['refreshTokens'], concurrent: true },
    ),
  )('$name', (contractCase) => contractCase.run());
});
```

`authenticationStoreContract()` comes with `@nestjs/authentication` and checks a refresh token store, including parallel use of one token.

## A third party

Put the outside call behind a small injectable class of its own, and replace only that class. (Pattern, not run here: the project calls no third party yet.)

```typescript
const send = vi.fn().mockResolvedValue(undefined);

beforeAll(async () => {
  app = await createApp((builder) =>
    builder.overrideProvider(MailClient).useValue({ send }),
  );
});

beforeEach(() => send.mockClear());

it('emails a new user once', async () => {
  const email = `${randomUUID()}@test.io`;
  await request(app.getHttpServer())
    .post('/auth/sign-up')
    .send({ email, password: 'correct horse battery' })
    .expect(201);
  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ to: email }),
  );
});
```

Test the failure too: `send.mockRejectedValueOnce(new Error('down'))`, then assert what the client gets and what is in the database.

## Rate limits

Give the tests a limit they won't reach, in `test.env` in `vitest.config.e2e.ts` (`THROTTLE_LIMIT: '1000'`), instead of overriding the guard. Test the 429 itself on a route with its own low `@Throttle()` limit.

## Server-Sent Events

For a stream that completes:

```typescript
it('streams three ticks', async () => {
  const res = await request(app.getHttpServer())
    .get('/stream')
    .buffer(true)
    .parse((response, done) => {
      let text = '';
      response.on('data', (chunk: Buffer) => (text += chunk));
      response.on('end', () => done(null, text));
    });
  expect(res.status).toBe(200);
  expect((res.body as string).match(/event: tick/g)).toHaveLength(3);
});
```

For an endless one, listen on a free port (`await app.listen(0)`), read with `fetch()` and its body reader, and abort the request once the events you expect have arrived.
