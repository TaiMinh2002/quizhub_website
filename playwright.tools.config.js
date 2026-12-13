import { defineConfig } from '@playwright/test'
import authoring from './playwright.authoring.config.js'
export default defineConfig({
  ...authoring,
  testDir: './tests/e2e-tools',
  use: { baseURL: 'http://127.0.0.1:4178' },
  webServer: {
    ...authoring.webServer,
    command:
      'npm run dev -- --host 127.0.0.1 --port 4178 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4178',
  },
})
