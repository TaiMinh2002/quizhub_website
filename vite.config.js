import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import {
  securityHeaders,
  cloudflareHeaders,
} from './scripts/security-headers.mjs'
import { isSecretKey } from './src/lib/publicConfig.js'
export default defineConfig(({ mode }) => {
  const config = loadEnv(mode, process.cwd(), 'VITE_')
  const publicConfig = {
    ...config,
    ...Object.fromEntries(
      Object.entries(process.env).filter(([name]) => name.startsWith('VITE_')),
    ),
  }
  if (
    Object.entries(publicConfig).some(
      ([name, value]) =>
        value &&
        (isSecretKey(value) ||
          /SECRET|SERVICE_ROLE|PASSWORD|DATABASE_URL/i.test(name)),
    )
  )
    throw new Error(
      'Unsafe frontend key/configuration: use only public URL and publishable/anon key.',
    )
  const headers = securityHeaders(
    process.env.VITE_SUPABASE_URL ?? config.VITE_SUPABASE_URL,
  )
  let outputDir
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'quizhub-security-headers',
        apply: 'build',
        configResolved(config) {
          outputDir = resolve(config.root, config.build.outDir)
        },
        closeBundle() {
          writeFileSync(
            resolve(outputDir, '_headers'),
            cloudflareHeaders(headers),
          )
        },
      },
    ],
    resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
    preview: { headers },
    build: {
      manifest: true,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-runtime',
                test: /node_modules\/(react|react-dom|scheduler)\//,
                priority: 30,
              },
              {
                name: 'supabase-sdk',
                test: /node_modules\/@supabase\//,
                priority: 20,
              },
              {
                name: 'router',
                test: /node_modules\/(react-router|react-router-dom)\//,
                priority: 10,
              },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      include: ['tests/unit/**/*.test.{js,jsx}'],
      setupFiles: ['./tests/setup.js'],
    },
  }
})
