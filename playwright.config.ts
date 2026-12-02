import { defineConfig, devices } from '@playwright/test'

const origin = 'http://127.0.0.1:4317'

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: origin + '/fjale/', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    command: 'pnpm preview --host 127.0.0.1 --port 4317 --strictPort --base /fjale/',
    url: origin + '/fjale/',
    reuseExistingServer: false,
  },
})
