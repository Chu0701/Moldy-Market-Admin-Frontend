import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url))
  const env = loadEnv(mode, root, 'API_')
  if (command === 'build') {
    const rawOrigin = loadEnv(mode, root, 'VITE_API_BASE_URL').VITE_API_BASE_URL?.trim()
    let origin
    try {
      origin = new URL(rawOrigin)
    } catch {
      throw new Error('Set VITE_API_BASE_URL to the HTTPS backend origin before building')
    }
    if (
      origin.protocol !== 'https:' ||
      origin.username ||
      origin.password ||
      origin.pathname !== '/' ||
      origin.search ||
      origin.hash
    ) {
      throw new Error('VITE_API_BASE_URL must be an HTTPS origin with no credentials or path')
    }
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'production-content-security-policy',
        apply: 'build',
        transformIndexHtml: {
          order: 'post',
          handler: () => [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content:
                  "script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
              },
              injectTo: 'head-prepend',
            },
            {
              tag: 'meta',
              attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' },
              injectTo: 'head-prepend',
            },
          ],
        },
      },
    ],
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      passWithNoTests: true,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: Number(env.API_DEV_PORT) || 5174,
      strictPort: true,
      proxy: {
        '/api': {
          target: env.API_PROXY_TARGET || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})
