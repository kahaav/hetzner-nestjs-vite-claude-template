# AGENTS.md

- `api/` is NestJS with PostgreSQL, `web/` is React with Vite. They are separate npm projects that share no code, so run npm commands inside each one. Each has its own `AGENTS.md`: read it before working there.
- The request and response DTOs are declared twice, in `api/src/<feature>/dtos/` and `web/src/dtos/`. Nothing checks that they match, so change both together.
- Use arrow functions, not `function`. ESLint enforces this; class and object methods and generators are allowed.
- In both apps, `@/` is that app's own `src/`.
- Before finishing, run `npm run lint`, `npm run format` and `npm run typecheck` in each app you changed.

See `api/README.md` and `web/README.md` for local setup and deployment, and `api/README.md` for migration commands.
