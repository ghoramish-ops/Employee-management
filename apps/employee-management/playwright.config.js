'use strict';

const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  testMatch: 'horalo.spec.js',
  timeout: 45000,
  expect: { timeout: 10000 },
  use: { baseURL: 'http://127.0.0.1:3457', browserName: 'chromium', headless: true },
  webServer: {
    command: 'node server.js',
    url: 'http://127.0.0.1:3457/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
    env: { ...process.env, NODE_ENV: 'test', HOST: '127.0.0.1', PORT: '3457',
      DB_PATH: './data/horalo-playwright.db', ACCESS_USERNAME: '', ACCESS_PASSWORD: '' }
  }
});
