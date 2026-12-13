import { defineConfig } from '@playwright/test'
import moderation from './playwright.moderation.config.js'
export default defineConfig({
  ...moderation,
  testDir: './tests/e2e-production',
  outputDir: './test-results/production',
  use: { baseURL: 'http://127.0.0.1:4181' },
  webServer: {
    command:
      'npm run build -- --outDir .preview-dist && npm run preview -- --outDir .preview-dist --host 127.0.0.1 --port 4181 --strictPort',
    url: 'http://127.0.0.1:4181',
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54329',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'production-smoke-public-key',
    },
  },
})
