import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 5206);

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${port}/`, trace: 'retain-on-failure' },
  webServer: {
    command: `npx vite preview --port ${port} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        // On a Mac the real scene is under test; machines without a GPU get the still frames, as visitors do.
        launchOptions: {
          args:
            process.platform === 'darwin'
              ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
              : [],
        },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'phone', use: { ...devices['iPhone 13'] } },
  ],
});
