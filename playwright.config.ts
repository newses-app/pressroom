import { defineConfig, devices } from '@playwright/test';

// The built docs site in browsers: `pnpm test:e2e` builds it first.

const PORT = 4180;
const url = `http://localhost:${String(PORT)}`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  reporter: process.env['CI'] ? [['list'], ['github']] : 'list',
  use: { baseURL: url, trace: 'retain-on-failure' },
  webServer: {
    command: `vite preview docs --port ${String(PORT)} --strictPort`,
    url,
    // Another would serve some other build.
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'], testIgnore: 'accessibility.spec.ts' },
    { name: 'webkit', use: devices['Desktop Safari'], testIgnore: 'accessibility.spec.ts' },
  ],
});
