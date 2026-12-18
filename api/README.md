# API

NestJS with PostgreSQL. Local setup, environment files, migrations and deployment are described in the [main README](../README.md).

Run these from `api/`, with the development database running:

```sh
npm ci
npm run db:migrate                # applies pending migrations
npm run start:dev                 # http://localhost:3000, restarts on changes
```

The API documentation is at http://localhost:3000/api/docs.

## Tests

Integration tests only. They need Docker and start their own database:

```sh
npm test                          # runs the tests and writes the report
npm run test:integration:report   # opens the HTML report of the last run
```

## Structure

```
db/migrations/    SQL migrations, the only thing that changes the schema
src/<feature>/    module, controller, service, repository, entity and dtos/
test/             integration tests, one file per feature
```

`src/books/` is the example to copy. The conventions are in `.claude/skills/`, and [AGENTS.md](AGENTS.md) lists which skill covers what.
