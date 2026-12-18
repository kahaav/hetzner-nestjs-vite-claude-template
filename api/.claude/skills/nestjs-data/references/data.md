# Data recipes

Run in this project with `@nestjs/typeorm` 12.0.3, `typeorm` 1.1.4, dbmate 2 and PostgreSQL 17. TypeORM docs: https://docs.nestjs.com/data/typeorm.md (skip its migration and `synchronize` parts). dbmate docs: https://github.com/amacneil/dbmate

## A table with an owner

```sql
-- db/migrations/20261218090100_create_notes.sql
-- migrate:up
CREATE TABLE notes (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notes_user_id_id_idx ON notes (user_id, id);

-- migrate:down
DROP TABLE notes;
```

```typescript
// src/notes/note.entity.ts
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Maps the notes table, which is created in db/migrations. */
@Entity('notes')
export class NoteEntity {
  @PrimaryGeneratedColumn('identity')
  id: number;

  @Column('integer', { name: 'user_id' })
  userId: number;

  @Column('text')
  title: string;

  /** Set by the column's default. */
  @Column({
    type: 'timestamptz',
    name: 'created_at',
    insert: false,
    update: false,
  })
  createdAt: Date;
}
```

`insert: false, update: false` leaves `created_at` to the column's default. Such options need the object form of `@Column()`: next to a type string, TypeORM's types reject them.

The foreign key is a plain column, so you can filter and write it without loading the user. Add `@ManyToOne(() => UserEntity)` with `@JoinColumn({ name: 'user_id' })` only when a query has to load the user along with the note.

## Its repository

Owner-scoped queries, cursor paging, updates that don't bring back deleted rows, and a transaction:

```typescript
// src/notes/notes.repository.ts
import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, MoreThan, Repository } from 'typeorm';
import { NoteEntity } from '@/notes/note.entity.js';

@Injectable()
export class NotesRepository {
  constructor(
    @InjectRepository(NoteEntity)
    private readonly notes: Repository<NoteEntity>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  findById(id: number): Promise<NoteEntity | null> {
    return this.notes.findOneBy({ id });
  }

  /** Reads one row more than the limit: if it exists, there is a next page. */
  findPage(
    userId: number,
    limit: number,
    after: number,
  ): Promise<NoteEntity[]> {
    return this.notes.find({
      where: { userId, id: MoreThan(after) },
      order: { id: 'ASC' },
      take: limit + 1,
    });
  }

  async create(userId: number, title: string): Promise<NoteEntity> {
    const { identifiers } = await this.notes.insert({ userId, title });
    return this.notes.findOneByOrFail(identifiers[0]);
  }

  /** Returns null if the user has no such note. */
  async update(
    userId: number,
    id: number,
    changes: Partial<Pick<NoteEntity, 'title'>>,
  ): Promise<NoteEntity | null> {
    if (Object.keys(changes).length) {
      await this.notes.update({ id, userId }, changes);
    }
    return this.notes.findOneBy({ id, userId });
  }

  async delete(id: number): Promise<boolean> {
    const { affected } = await this.notes.delete(id);
    return !!affected;
  }

  /** Both steps happen, or neither. */
  replaceAll(userId: number, title: string): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const notes = manager.getRepository(NoteEntity); // not this.notes
      await notes.delete({ userId });
      await notes.insert({ userId, title });
    });
  }
}
```

The service cuts the extra row off and returns its cursor:

```typescript
const rows = await this.notes.findPage(user.id, query.limit, query.after);
const items = rows.slice(0, query.limit).map(toNote);
const nextCursor = rows.length > query.limit ? items.at(-1)!.id : null;
```

Checked: when the second step in `replaceAll` fails, the deleted notes are back; `update` of a note that was just deleted returns `null` and doesn't insert it.

## A unique value: 409 without a race

The constraint is in the migration:

```sql
-- db/migrations/20261218090000_create_users.sql
-- migrate:up
CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- migrate:down
DROP TABLE users;
```

The entity hides the password hash from every query that doesn't ask for it:

```typescript
// src/users/user.entity.ts
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Maps the users table, which is created in db/migrations. */
@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('identity')
  id: number;

  @Column('text')
  email: string;

  /** Only loaded when a query asks for it. */
  @Column('text', { name: 'password_hash', select: false })
  passwordHash: string;

  @Column('text', { default: 'user' })
  role: 'user' | 'admin';
}
```

The repository translates the violation, and the service decides that it's a 409:

```typescript
// src/users/users.repository.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { UserEntity } from '@/users/user.entity.js';

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: string }).code === '23505';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  findById(id: number): Promise<UserEntity | null> {
    return this.users.findOneBy({ id });
  }

  findWithPasswordHash(email: string): Promise<UserEntity | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where({ email })
      .getOne();
  }

  /** Returns undefined if the email is taken. */
  async create(
    email: string,
    passwordHash: string,
  ): Promise<UserEntity | undefined> {
    try {
      return await this.users.save(this.users.create({ email, passwordHash }));
    } catch (error) {
      if (isUniqueViolation(error)) return undefined;
      throw error;
    }
  }
}
```

```typescript
const user = await this.users.create(email, hash);
if (!user) throw new ConflictException('Email already registered');
```

Other codes worth mapping: `23503` foreign key violation (the row referred to doesn't exist), `23514` check violation. Validate input so that they're rare. Emails that differ only in case are different values to `UNIQUE`: lower-case them in the DTO.

## Changing a table that has data

Adding a required column, with the old API still running on the new schema:

```sql
-- migrate:up
ALTER TABLE books ADD COLUMN language text NOT NULL DEFAULT 'en';

-- migrate:down
ALTER TABLE books DROP COLUMN language;
```

Without a sensible default: add it as nullable, deploy code that always writes it, then backfill and `SET NOT NULL` in a later migration.

Renaming `author` to `author_name` takes three releases:

1. Migration: add `author_name`, nullable. Code: write both columns, read `author_name` and fall back to `author`.
2. Migration: `UPDATE books SET author_name = author WHERE author_name IS NULL`. Code: read and write `author_name` only. If `author` is `NOT NULL`, drop that constraint in the same migration.
3. Migration: drop `author`. Its `down` can add the column back, but not the data; say so in a comment.

An index on a large table in use, alone in its file:

```sql
-- db/migrations/20261218090300_index_notes_title.sql
-- migrate:up transaction:false
CREATE INDEX CONCURRENTLY notes_title_idx ON notes (title);

-- migrate:down transaction:false
DROP INDEX CONCURRENTLY notes_title_idx;
```

## Testing

There are no repository unit tests. `npm run test:integration` applies the migrations to an empty PostgreSQL and the tests call the routes (`nestjs-testing`).
