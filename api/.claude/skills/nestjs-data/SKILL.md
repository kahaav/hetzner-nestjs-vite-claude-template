---
name: nestjs-data
description: Persistence in this project's NestJS API - plain SQL migrations in db/migrations run by dbmate, TypeORM entities that map them, a repository class per feature, transactions, and writes that stay correct under concurrent requests on PostgreSQL. Use when adding or changing a table, column, index, query or anything else that touches the database.
license: MIT
---

# Persistence

PostgreSQL 17. **dbmate owns the schema, TypeORM only reads and writes rows.** The files in `db/migrations/` are the single definition of the schema; there is no `schema.sql` and no TypeORM migration.

## Changing the schema

From `api/` (dbmate runs in Docker, through `docker-compose.development.yml`):

```bash
npm run db:new -- create_notes   # creates db/migrations/<timestamp>_create_notes.sql
npm run db:migrate               # applies pending migrations to the development database
npm run db:status                # lists applied and pending ones
npm run db:rollback              # undoes the last one
```

1. Create the file with `npm run db:new -- <verb>_<what>`. Don't invent the timestamp yourself: it decides the order.
2. Write both sections, as in `db/migrations/20261217232525_create_books.sql`:

```sql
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

3. Change the entity in the same commit, and then the DTOs, here and in `web/src/dtos/`.
4. Try it both ways: `npm run db:migrate`, `npm run db:rollback`, `npm run db:migrate`. Roll back only a migration you just wrote: rolling back drops data.
5. Run `npm run test:integration`. It applies every migration to an empty database first, so it tests the migration too.

Rules:

- **Never edit a migration that has been deployed.** dbmate records only the version, so it won't run the file again, and databases drift apart. Fix it with a new migration. One that exists only on your branch can be changed: roll it back first.
- **Never** `synchronize: true`, `migrationsRun`, `typeorm migration:generate`, `queryRunner.createTable()`, or DDL in application code or tests.
- **Keep migrations backward compatible.** They run before the new API starts, and rolling the API back doesn't undo them, so the previous version must work on the new schema. Add a column as nullable or with a default. Rename in steps: add the new column and write both, then backfill, then drop the old one in a later release.
- **Rules about data go in the schema**: `NOT NULL`, `UNIQUE`, `CHECK`, foreign keys with their `ON DELETE`. Validation gives the client a good message; the constraint is what holds when two requests race.
- **Index every foreign key and what you filter and sort by together.** PostgreSQL doesn't index foreign keys by itself.
- Each migration runs in a transaction, so a failed one leaves nothing behind. `CREATE INDEX CONCURRENTLY`, for a large table in use, can't run in one: put it alone in a file with `-- migrate:up transaction:false`.
- Data changes every environment needs (a backfill, a lookup table) are migrations too. Sample data isn't.

Deployment needs nothing from you: the `migrate` service in `docker-compose.production.yml` applies new files from the image, and the API starts only if that succeeds.

## Conventions

- Tables and columns are `snake_case`, tables plural. Entities are `BookEntity` in `book.entity.ts`, with `camelCase` properties and the column's name spelled out: `@Column('date', { name: 'published_date' })`.
- Types: `integer GENERATED ALWAYS AS IDENTITY` ids (`@PrimaryGeneratedColumn('identity')`), `text` rather than `varchar(n)`, `timestamptz` for moments, `date` for days. State the type in `@Column()` as well. `bigint` and `numeric` arrive as strings through `pg`: keep money as integer cents.
- The entity only describes what a query needs. `unique`, `@Index`, `@Check` and `onDelete` in an entity do nothing here, because TypeORM doesn't create the schema: put them in the migration.
- Every feature has a repository class (`books.repository.ts`) around TypeORM's `Repository`. It takes and returns entities, never DTOs, and knows no HTTP. The service maps and throws `NotFoundException` or `ConflictException`.

## Queries that stay correct

- **Don't read, then `save()` to update.** `save()` inserts the row again if it was deleted in between. Use `update({ id, userId }, changes)` or `delete(...)` and check `affected`.
- **Scope by owner in the query**: `where: { id, userId }`. Someone else's row is then simply not found.
- **Don't look up before inserting.** Two requests can both pass "is this email taken?". Insert, catch PostgreSQL's `23505` and answer 409.
- **Check-then-write goes in one statement or a transaction.** Inside `dataSource.transaction(async (manager) => ...)` use `manager`, never the injected repositories: those run on another connection, outside the transaction. "Count the admins, then demote one" also needs a lock or `SERIALIZABLE`.
- **Never await an HTTP call or a queue in a transaction.** It holds a connection and its locks the whole time.
- **Page with a cursor** (`id > :after ORDER BY id LIMIT :limit + 1`), not `OFFSET`.
- **No query per row in a loop.** Load relations in the same query (`relations`) or with one `In([...])`.
- Raw SQL is fine in a repository when TypeORM makes it awkward. Always pass values as parameters (`$1`).

Full code for all of this: [references/data.md](references/data.md).
