import { defineConfig } from '@playwright/test'
const host = 'http://127.0.0.1:4173'
const live = 'http://127.0.0.1:4174'
export default defineConfig({
  testDir: 'tests',
  timeout: 60000,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: host,
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    headless: true,
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      url: host,
      env: { VITE_USE_MOCK: 'true' },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4174 --strictPort',
      url: live,
      env: { VITE_USE_MOCK: 'false', VITE_API_BASE_URL: live + '/api' },
    },
  ],
})
