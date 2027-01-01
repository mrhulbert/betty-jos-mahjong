import { defineConfig, devices } from '@playwright/test';

// Two production builds: one at the root of a site, one under a repository-style path.
const root = 'http://localhost:4173/';
const sub = 'http://localhost:4174/betty/';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { actionTimeout: 10_000, baseURL: root, viewport: { width: 1280, height: 800 } },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    { command: 'npm run build && npx vite preview --port 4173 --strictPort --bypass-lock', url: root, reuseExistingServer: false },
    {
      command: 'npx vite build --outDir dist-sub && npx vite preview --outDir dist-sub --port 4174 --strictPort --bypass-lock',
      url: sub,
      env: { BASE_PATH: '/betty/' },
      reuseExistingServer: false,
    },
  ],
});
