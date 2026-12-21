// Kritik akış 2: satış müşterinin sorununu bilete dönüştürür, teknik destek yanıtlar ve kapatır.
const { test, expect } = require('@playwright/test');
const { login, createCustomer, pickCustomer } = require('./helpers');

test('bilet açılır, teknik destek yanıtlar ve tamamlar', async ({ page, browser, request }) => {
  const customer = await createCustomer(request, 'Bilet');

  // Satış: bileti açar. Kısa konu hatası kutunun altında görünmeli (regresyon H-2).
  await login(page, 'satis');
  await page.goto('/biletler');
  await page.getByRole('button', { name: '+ Yeni Bilet' }).click();
  const form = page.locator('#new-ticket-form');
  await pickCustomer(form, customer.name);
  await form.getByLabel('Konu *').fill('ab');
  await form.getByRole('button', { name: 'Bilet Oluştur' }).click();
  await expect(form.locator('#ticket-subject + .invalid-feedback, #ticket-subject ~ .invalid-feedback'))
    .toHaveText('Konu en az 3 karakter olmalı');
  await expect(form.getByRole('alert')).toHaveCount(0);

  await form.getByLabel('Konu *').fill('Trendyol siparişleri aktarılmıyor');
  await form.getByRole('button', { name: 'Bilet Oluştur' }).click();
  await expect(page).toHaveURL(/\/biletler\/\d+$/);
  const ticketUrl = page.url();
  await expect(page.getByRole('form', { name: 'Bileti güncelle' })).toHaveCount(0);

  // Teknik destek: yanıt yazar, kendine atar ve bileti tamamlar.
  const context = await browser.newContext({ timezoneId: 'Europe/Istanbul', locale: 'tr-TR' });
  const support = await context.newPage();
  await login(support, 'teknik');
  await support.goto(ticketUrl);
  await support.getByLabel('Yanıtınız').fill('Mağaza anahtarı süresi dolmuş, yenileyip deneyelim.');
  await support.getByLabel('Gönderince durumu “Cevap bekleniyor” yap').check();
  await support.getByRole('button', { name: 'Gönder' }).click();
  await expect(support.getByRole('list', { name: 'Mesajlar, eskiden yeniye' })).toContainText('Mağaza anahtarı süresi dolmuş');
  await expect(support.locator('.page-header .chip')).toHaveText('Cevap bekleniyor');

  const manage = support.getByRole('form', { name: 'Bileti güncelle' });
  await manage.getByLabel('Durum').selectOption('tamamlandi');
  await manage.getByLabel('Atanan kişi').selectOption({ label: 'Teknik Demo' });
  await manage.getByRole('button', { name: 'Değişiklikleri kaydet' }).click();
  await expect(support.locator('.page-header .chip')).toHaveText('Tamamlandı');
  await context.close();

  // Satış: müşteri kartında biletin son durumunu görür.
  await page.goto(`/musteriler/${customer.id}`);
  await expect(page.getByText('Trendyol siparişleri aktarılmıyor')).toBeVisible();
});
