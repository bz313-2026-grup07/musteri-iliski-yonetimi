// Rol bazlı erişim ve mobil görünüm. Sunucu tarafındaki yetki kontrolü API testlerinde ayrıca sınanır.
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

const menuLinks = (page) => page.locator('.sidebar').getByRole('link');

test('satış menüsünde Veri Aktarımı ve Kullanıcılar yoktur, adres yazılsa da sayfa açılmaz', async ({ page }) => {
  await login(page, 'satis');
  await expect(menuLinks(page).filter({ hasText: 'Teklif Listesi' })).toHaveCount(1);
  await expect(menuLinks(page).filter({ hasText: 'Veri Aktarımı' })).toHaveCount(0);
  await expect(menuLinks(page).filter({ hasText: 'Kullanıcılar' })).toHaveCount(0);
  await page.goto('/kullanicilar');
  await expect(page.getByRole('alert')).toHaveText('Bu sayfayı görüntüleme yetkiniz yok.');
});

test('teknik rol MYD ve fatura sayfalarını açamaz', async ({ page }) => {
  await login(page, 'teknik');
  for (const path of ['/myd', '/faturalar']) {
    await page.goto(path);
    await expect(page.getByRole('alert')).toHaveText('Bu sayfayı görüntüleme yetkiniz yok.');
  }
});

// Regresyon H-3: tablolardaki ekran okuyucu metinleri .table-responsive dışına taşıp sayfayı genişletiyordu.
// Regresyon H-4: dar ekranda üst bardaki kullanıcı menüsü ve müşteri arama kutusu ekranın dışına taşıyordu.
for (const width of [320, 390]) {
  test(`telefon genişliğinde (${width} px) sayfalar yatay kaydırma oluşturmaz`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await login(page, 'yonetim');
    for (const path of ['/', '/musteriler', '/teklifler', '/biletler', '/aktarim', '/faturalar', '/hosting', '/myd']) {
      await page.goto(path);
      await page.locator('main h1').first().waitFor();
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} sayfası ${overflow} px taşıyor`).toBeLessThanOrEqual(0);
    }
  });
}
