# AGENTS.md

The API: NestJS 12 on Express, PostgreSQL through TypeORM, deployed as one Docker container. Rules for both apps are in `../AGENTS.md`.

Always:

- **`src/books/` is the reference feature.** Copy its structure and naming.
- **Only SQL migrations in `db/migrations/` change the schema.** TypeORM never does.
- **Write integration tests only** (`test/*.e2e-spec.ts`, run with `npm test`, needs Docker). Never unit tests.

The details are in skills. Load the ones that match the task before you write code:

| Task | Skill |
| --- | --- |
| Anything in the API: the stack, project rules, common mistakes, Nest docs and packages | [`nestjs`](.claude/skills/nestjs/SKILL.md) |
| Where files go; endpoints, modules, services, DTOs, validation, errors | [`nestjs-feature`](.claude/skills/nestjs-feature/SKILL.md) |
| Tables, migrations, entities, queries, transactions | [`nestjs-data`](.claude/skills/nestjs-data/SKILL.md) |
| Writing, running or fixing tests | [`nestjs-testing`](.claude/skills/nestjs-testing/SKILL.md) |
| Sign-in, tokens, permissions | [`nestjs-auth`](.claude/skills/nestjs-auth/SKILL.md) |
| Environment variables, logs, health checks, rate limits, OpenAPI, deployment | [`nestjs-production`](.claude/skills/nestjs-production/SKILL.md) |
