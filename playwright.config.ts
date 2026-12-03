import { defineConfig } from '@playwright/test';
import { getE2EEnvironment } from './tests/utils/e2e-environment';

const e2eEnvironment = getE2EEnvironment();

// Try Chromium with all sandbox/Gpu disabling flags including --single-process
const commonBrowserConfig = {
  browserName: 'chromium' as const,
  // Use bundled Chromium
  headless: true,
  launchOptions: {
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--single-process',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-crash-reporter',
    ],
  },
};

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : 2,
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list'],
    ['json', { outputFile: 'test-results.json' }],
  ],
  use: {
    baseURL: e2eEnvironment.baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 30000,
    navigationTimeout: 60000,
    ...commonBrowserConfig,
  },
  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
      use: {
        ...commonBrowserConfig,
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'chromium',
      use: { 
        ...commonBrowserConfig,
        viewport: { width: 1280, height: 720 },
      },
      dependencies: ['setup'],
    },
  ],
  webServer: {
    command: 'npm run dev -- --hostname 127.0.0.1',
    url: e2eEnvironment.baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180000,
    env: {
      NODE_ENV: 'development',
      NEXT_PUBLIC_SUPABASE_URL: e2eEnvironment.supabaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: e2eEnvironment.anonKey,
      SUPABASE_SERVICE_ROLE_KEY: e2eEnvironment.serviceRoleKey,
    },
  },
  timeout: 120000,
  expect: {
    timeout: 15000,
  },
  globalSetup: './tests/global-setup.ts',
  globalTeardown: './tests/global-teardown.ts',
});
