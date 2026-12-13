import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e-authoring',
  use: { baseURL: 'http://127.0.0.1:4176' },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: 'mobile',
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
        viewport: { width: 360, height: 780 },
      },
    },
  ],
  webServer: {
    command:
      'npm run dev -- --host 127.0.0.1 --port 4176 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4176',
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54329',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'authoring-test-public-key',
    },
  },
})
