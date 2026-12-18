# AGENTS.md

Rules for both apps are in `../AGENTS.md`.

- Components live in `src/components/`, one per file, as named exports. Import them by file: `@/components/BookForm`.
- All API requests go through `src/api.ts`: add a function there instead of calling `fetch` in a component. It reads the API's address from `VITE_API_URL` and throws an `Error` with the API's message when a request fails.
- DTOs in `src/dtos/` are plain types, not classes. Import them with `import type`.
- There is no test setup. Don't add one unless the task asks for it.
