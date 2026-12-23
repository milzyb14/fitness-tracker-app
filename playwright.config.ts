import { defineConfig, devices } from '@playwright/test'

const phone = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  timeout: 20_000,
  workers: '75%',
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure', actionTimeout: 5_000 },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 13'], ...phone } },
    { name: 'android', use: { ...devices['Pixel 7'], ...phone } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  // Tests the production build, because the offline service worker only exists there.
  webServer: [
    { command: 'node tests/support/fake-supabase.ts', port: 54399, reuseExistingServer: false },
    {
      command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: false,
      // Set here so tests always use the stand-in, never the real account in .env.local.
      env: { VITE_SUPABASE_URL: 'http://localhost:54399', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' },
    },
  ],
})
