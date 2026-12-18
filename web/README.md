# Web

React with Vite and TypeScript. Run all commands from `web/`.

## Run it locally

You need **Node 22**, and the [API](../api/README.md#run-it-locally) running.

**1. Create `web/.env`:**

```env
VITE_API_URL=http://localhost:3000
```

**2. Start it:**

```sh
npm ci
npm run dev
```

Open http://localhost:5173.

## Structure

```
src/components/    React components, one per file
src/dtos/          request and response types of the API
src/api.ts         all requests to the API
```

- `@/` is `src/`: import components with `@/components/BookForm`.
- The API declares the same request and response models in `api/src/<feature>/dtos/`: when you change one, change the other.

## Linting, formatting and type checking

```sh
npm run lint        # ESLint
npm run format      # Prettier
npm run typecheck   # TypeScript
```

On every push that changes `web/`, [`.github/workflows/web.yml`](../.github/workflows/web.yml) runs all three.
If ESLint or Prettier changes any files, it commits them to the branch, so pull before you continue.

## Deploy to production

Cloudflare Pages builds and deploys the app on its own. A failed check in GitHub Actions does not stop the deploy.

In the Cloudflare Pages project settings, set `VITE_API_URL` to `https://<your API_DOMAIN>`, the API's domain.
