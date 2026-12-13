import { defineConfig } from '@playwright/test'
import authoring from './playwright.authoring.config.js'
export default defineConfig({
  ...authoring,
  testDir: './tests/e2e-moderation',
  outputDir: './test-results/moderation',
  projects: [
    ...authoring.projects,
    { name: 'tablet', use: { viewport: { width: 768, height: 1000 } } },
  ],
  use: { baseURL: 'http://127.0.0.1:4180', trace: 'retain-on-failure' },
  webServer: {
    ...authoring.webServer,
    command:
      'npm run dev -- --host 127.0.0.1 --port 4180 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4180',
  },
})
