import { defineConfig } from '@playwright/test';

// Existing Docker Nginx -> Gateway -> real services/DB/Kafka. No Vite or API fixtures.
export default defineConfig({
  testDir: './tests/final',
  outputDir: process.env.FINAL_BROWSER_OUTPUT || './test-results/final',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 180000,
  expect: { timeout: 15000 },
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.FINAL_BROWSER_REPORT || 'test-results/final/report.json' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    serviceWorkers: 'block',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  // Viewport coverage, not a claim of real device/Safari acceptance. Firefox
  // does not support isMobile; use the same responsive viewport in all engines.
  projects: (['chromium', 'firefox', 'webkit'] as const).flatMap((browserName) => [
    {
      name: `final-${browserName}-desktop`,
      use: { browserName, viewport: { width: 1440, height: 1024 } },
    },
    {
      name: `final-${browserName}-mobile`,
      use: { browserName, viewport: { width: 390, height: 844 } },
    },
  ]),
});
