const { expect } = require('@playwright/test');

const API_URL = process.env.E2E_API_URL || 'http://localhost:4000';
const PASSWORD = 'Parola123!';
const USERS = {
  satis: 'satis1@pracrm.test',
  teknik: 'teknik@pracrm.test',
  yonetim: 'yonetim@pracrm.test',
};

/** Giriş formunu kullanarak oturum açar. Sayfada beklenmeyen JavaScript hatası olursa test başarısız olur. */
async function login(page, role) {
  page.on('pageerror', (error) => { throw error; });
  await page.goto('/giris');
  await page.fill('#email', USERS[role]);
  await page.fill('#password', PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL(/giris/);
}

/** Testin kendine ait müşterisini API üzerinden oluşturur; böylece testler demo veriye ve birbirine bağlı kalmaz. */
async function createCustomer(request, label) {
  const auth = await request.post(`${API_URL}/api/auth/login`, { data: { email: USERS.satis, password: PASSWORD } });
  const { token } = await auth.json();
  const name = `E2E ${label} ${Date.now()}`;
  const res = await request.post(`${API_URL}/api/customers`, { data: { name }, headers: { Authorization: `Bearer ${token}` } });
  expect(res.status()).toBe(201);
  return (await res.json()).data;
}

/** Müşteri seçme kutusunda arayıp sonucu seçer. */
async function pickCustomer(scope, name) {
  await scope.getByPlaceholder('Ad, firma veya telefonla arayın').fill(name);
  await scope.getByRole('button', { name: new RegExp(name) }).click();
}

module.exports = { login, createCustomer, pickCustomer, API_URL };
