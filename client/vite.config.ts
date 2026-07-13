import path from 'path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Loads .env.test (via --mode test) so the e2e client can run on its own
  // port and proxy to the e2e server, without touching normal `bun run dev`.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: env.VITE_DEV_PORT ? Number(env.VITE_DEV_PORT) : undefined,
      strictPort: !!env.VITE_DEV_PORT,
      proxy: {
        '/api': env.VITE_API_PROXY_TARGET ?? 'http://localhost:3001',
      },
    },
  }
})
