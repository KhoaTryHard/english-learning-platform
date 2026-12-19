import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/real-data',
  outputDir: './test-results/real-data',
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: [['list'], ['json', { outputFile: 'test-results/real-data/report.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:5174',
    browserName: 'chromium',
    serviceWorkers: 'block',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
});
