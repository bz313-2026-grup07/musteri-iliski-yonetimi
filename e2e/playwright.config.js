// Uçtan uca testler API'yi (4000) ve arayüzü (5173) kendisi başlatır; çalışıyorlarsa yeniden kullanır.
// Ön koşul: veritabanı çalışıyor ve "npm run db:reset" ile demo kullanıcılar oluşturulmuş olmalı.
const { defineConfig, devices } = require('@playwright/test');

const API_URL = process.env.E2E_API_URL || 'http://localhost:4000';
const APP_URL = process.env.E2E_APP_URL || 'http://localhost:5173';

module.exports = defineConfig({
  testDir: './tests',
  // Testler aynı veritabanını kullanır; her test kendi müşterisini oluşturduğu için sıra önemli değildir.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: APP_URL,
    timezoneId: 'Europe/Istanbul',
    locale: 'tr-TR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm --prefix ../server start',
      url: `${API_URL}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npm --prefix ../client run dev -- --port 5173 --strictPort',
      url: APP_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
