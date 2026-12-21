// Kritik akış 1: satış temsilcisi teklif hazırlar, müşteriye sunar; sunulan teklif değiştirilemez.
const { test, expect } = require('@playwright/test');
const { login, createCustomer, pickCustomer } = require('./helpers');

test('teklif hazırlanır, sunulur ve sunulduktan sonra kilitlenir', async ({ page, request }) => {
  const customer = await createCustomer(request, 'Teklif');
  await login(page, 'satis');

  await page.goto('/teklifler');
  await page.getByRole('button', { name: 'Yeni teklif' }).click();
  const form = page.getByRole('form', { name: 'Yeni teklif' });
  await pickCustomer(form, customer.name);
  await form.getByLabel('Başlık *').fill('Stok modülü kurulumu');
  await form.getByLabel('Tutar *').fill('45.250,50');
  await form.getByRole('button', { name: 'Teklifi kaydet' }).click();

  await expect(page).toHaveURL(/\/teklifler\/\d+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stok modülü kurulumu');
  await expect(page.getByText('₺45.250,50')).toBeVisible();
  await expect(page.locator('.page-header .chip')).toHaveText('Hazırlandı');
  await expect(page.getByRole('button', { name: 'Düzenle' })).toBeVisible();

  await page.getByRole('button', { name: 'Müşteriye sunuldu' }).click();
  await expect(page.locator('.page-header .chip')).toHaveText('Sunuldu');
  await expect(page.getByRole('button', { name: 'Düzenle' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Teklifi sil' })).toHaveCount(0);
  await expect(page.getByText('Müşteriye sunulmuş teklifin içeriği değiştirilemez')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Onaylandı' })).toBeVisible();
});

test('teknik rol teklif listesini görür ama yeni teklif hazırlayamaz', async ({ page }) => {
  await login(page, 'teknik');
  await page.goto('/teklifler');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Yeni teklif' })).toHaveCount(0);
});
