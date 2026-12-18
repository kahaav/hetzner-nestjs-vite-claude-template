import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    // The @/ aliases come from tsconfig.app.json. Files in ../shared have
    // no node_modules, so dedupe makes them use this app's zod.
    resolve: { tsconfigPaths: true, dedupe: ['zod'] },
    server: {
      fs: { allow: ['.', '../shared'] },
      host: '0.0.0.0',
      port: Number(env.VITE_PORT) || 5173,
      strictPort: true,
    },
  }
});
