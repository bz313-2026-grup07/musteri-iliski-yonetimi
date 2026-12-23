// Sunum ve kullanım alıştırması için elle yazılmış müşteriler. Rastgele üretilen demo verisinden farklı olarak
// her birinin geçmişi kendi içinde tutarlıdır: önce teklif, sonra fatura, görüşme ve destek kaydı gelir.
// Günler bugüne göre verilir: "gun" kaç gün önce, "kalan" bitişe kaç gün kaldığıdır (eksi değer: süresi dolmuş).
const SATIS = 2;
const TEKNIK = 4;

const HIZMET = {
  alan_adi: { etiket: 'alan adı', saglayici: 'Turhost', ucret: 350 },
  hosting: { etiket: 'hosting', saglayici: 'Natro', ucret: 2400 },
  ssl: { etiket: 'SSL', saglayici: 'Güzel Hosting', ucret: 900 },
  eposta: { etiket: 'e-posta', saglayici: 'İsimtescil', ucret: 1800 },
};

const MUSTERILER = [
  {
    ad: 'Deniz Aksoy', firma: 'Papatya Çiçekçilik', sehir: 'İzmir', alan: 'papatyacicekcilik.com.tr',
    teklif: { baslik: 'Çiçek sipariş sitesi', kapsam: 'Site kurulumu, teslimat günü seçimi ve ödeme altyapısı.', tutar: 38500, gun: 95 },
    fatura: { durum: 'odendi' },
    hizmetler: { alan_adi: 210, ssl: -5 },
    gorusme: { gun: 9, sonuc: 'Bilgi verildi', not: 'Sevgililer Günü için ana sayfaya kampanya alanı eklenmesini konuştuk.' },
    bilet: { konu: 'Kupon kodu sepette çalışmıyor', kategori: 'teknik_destek', durum: 'tamamlandi', gun: 6, mesajlar: [[SATIS, 'Müşteri aradı, HOSGELDIN kuponu sepette hata veriyormuş.'], [TEKNIK, 'Kuponun bitiş tarihi geçmiş. Tarihi uzattım, denedim, çalışıyor.']] },
  },
  {
    ad: 'Okan Tunç', firma: 'Tunç Bisiklet', sehir: 'Eskişehir', alan: 'tuncbisiklet.com.tr',
    teklif: { baslik: 'Trendyol entegrasyonu', kapsam: 'Ürün, stok ve sipariş aktarımı.', tutar: 22000, gun: 70 },
    fatura: { durum: 'odendi' },
    hizmetler: { alan_adi: 160, hosting: 12 },
    gorusme: { gun: 5, sonuc: 'Bilgi verildi', not: 'Hosting süresinin yakında dolacağını hatırlattık, düşünüp dönecek.' },
    bilet: { konu: 'Ürün fotoğrafları geç açılıyor', kategori: 'teknik_destek', durum: 'acik', gun: 2, mesajlar: [[SATIS, 'Telefonda bisiklet fotoğraflarının geç yüklendiğini söyledi.'], [TEKNIK, 'Fotoğraflar çok büyük yüklenmiş, küçültmeye başladım.']] },
  },
  {
    ad: 'Esra Güneş', firma: 'Güneş Butik', sehir: 'İstanbul', alan: 'gunesbutik.com.tr',
    teklif: { baslik: 'Butik sitesi yenileme', kapsam: 'Yeni tasarım, beden tablosu ve favori listesi.', tutar: 41000, gun: 120 },
    fatura: { durum: 'odendi' },
    hizmetler: { alan_adi: 8, ssl: 190 },
    gorusme: { gun: 14, sonuc: 'Bilgi verildi', not: 'Yeni sezon ürünlerini kendisi ekleyecek, nasıl yapılacağını anlattık.' },
    bilet: { konu: 'Kargo ücreti yanlış hesaplanıyor', kategori: 'teknik_destek', durum: 'tamamlandi', gun: 11, mesajlar: [[SATIS, 'Ücretsiz kargo sınırını geçen siparişe de kargo ücreti ekleniyormuş.'], [TEKNIK, 'Sınır indirimsiz tutara göre hesaplanıyormuş, düzelttim.']] },
  },
  {
    ad: 'Serkan Polat', firma: 'Polat Hırdavat', sehir: 'Kayseri', alan: 'polathirdavat.com.tr',
    teklif: { baslik: 'Bayi fiyat listesi modülü', kapsam: 'Bayi girişi ve bayiye özel fiyat gösterimi.', tutar: 27500, gun: 52 },
    fatura: { durum: 'bekliyor' },
    hizmetler: { alan_adi: 300, hosting: 145 },
    gorusme: { gun: 20, sonuc: 'Bilgi verildi', not: 'Bayi girişini kendi ekibine gösterdi, memnun kaldıklarını söyledi.' },
    bilet: { konu: 'Yeni bayi hesabı açılması', kategori: 'talep', durum: 'tamamlandi', gun: 16, mesajlar: [[SATIS, 'Üç yeni bayi için hesap açılmasını istiyor.'], [TEKNIK, 'Hesaplar açıldı, giriş bilgileri müşteriye iletildi.']] },
  },
  {
    ad: 'Gizem Acar', firma: 'Acar Pastanesi', sehir: 'Bursa', alan: 'acarpastanesi.com.tr',
    teklif: { baslik: 'Online pasta siparişi', kapsam: 'Sipariş formu, teslim saati seçimi ve ödeme.', tutar: 19800, gun: 64 },
    fatura: { durum: 'odendi' },
    hizmetler: { alan_adi: 240, hosting: 240 },
    gorusme: { gun: 7, sonuc: 'Bilgi verildi', not: 'Yılbaşı siparişleri için teslim saatlerini sınırlamak istediğini söyledi.' },
    bilet: { konu: 'Sipariş e-postası gelmiyor', kategori: 'teknik_destek', durum: 'cevap_bekleniyor', gun: 4, mesajlar: [[SATIS, 'Yeni sipariş gelince pastaneye e-posta düşmüyormuş.'], [TEKNIK, 'Ayarı düzelttim. Müşteriden bir deneme siparişi vermesini bekliyoruz.']] },
  },
  {
    ad: 'Tolga Ersoy', firma: 'Ersoy Kamp Malzemeleri', sehir: 'Antalya', alan: 'ersoykamp.com.tr',
    teklif: { baslik: 'E-ticaret sitesi kurulumu', kapsam: 'Site kurulumu, ürün aktarımı ve eğitim.', tutar: 46000, gun: 140 },
    fatura: { durum: 'odendi' },
    bekleyenTeklif: { baslik: 'Hepsiburada entegrasyonu', kapsam: 'Ürün, stok ve sipariş aktarımı.', tutar: 21000, gun: 9 },
    hizmetler: { alan_adi: 95, hosting: 220 },
    gorusme: { gun: 10, sonuc: 'Teklif istendi', not: 'Hepsiburada\'da da satışa başlamak istiyor, fiyat bekliyor.' },
    bilet: { konu: 'Stok sayısı eksiye düşüyor', kategori: 'teknik_destek', durum: 'tamamlandi', gun: 25, mesajlar: [[SATIS, 'Aynı anda iki sipariş gelince stok eksiye düşmüş.'], [TEKNIK, 'Stok kontrolü sipariş onayına alındı, tekrar etmiyor.']] },
  },
  {
    ad: 'Pınar Keskin', firma: 'Keskin Optik', sehir: 'Ankara', alan: 'keskinoptik.com.tr',
    teklif: { baslik: 'Randevu ve ürün sitesi', kapsam: 'Mağaza randevusu ve gözlük kataloğu.', tutar: 33000, gun: 88 },
    fatura: { durum: 'odendi' },
    hizmetler: { alan_adi: 130, eposta: -2 },
    gorusme: { gun: 3, sonuc: 'Bilgi verildi', not: 'Kurumsal e-posta süresinin dolmak üzere olduğunu haber verdik.' },
    bilet: { konu: 'Randevu saati çakışıyor', kategori: 'teknik_destek', durum: 'tamamlandi', gun: 18, mesajlar: [[SATIS, 'Aynı saate iki kişi randevu alabilmiş.'], [TEKNIK, 'Dolu saatler artık listede görünmüyor.']] },
  },
  {
    ad: 'Volkan Bulut', firma: 'Bulut Müzik Market', sehir: 'Adana', alan: 'bulutmuzik.com.tr',
    teklif: { baslik: 'N11 entegrasyonu', kapsam: 'Ürün ve sipariş aktarımı.', tutar: 18000, gun: 76 },
    fatura: { durum: 'odendi' },
    hizmetler: { alan_adi: 175, hosting: -10 },
    gorusme: { gun: 12, sonuc: 'Tekrar aranacak', not: 'Hosting yenilemesi için aradık, toplantıdaydı.' },
    bilet: { konu: 'N11 siparişleri iki kez düşüyor', kategori: 'teknik_destek', durum: 'acik', gun: 1, mesajlar: [[SATIS, 'Dünden beri her N11 siparişi listede iki kez görünüyormuş.'], [TEKNIK, 'Sorunu gördüm, tekrar eden kayıtları ayıklıyorum.']] },
  },
  {
    ad: 'Nazlı Toprak', firma: 'Toprak Seramik', sehir: 'Kütahya', alan: 'toprakseramik.com.tr',
    teklif: { baslik: 'Yurt dışı satış paketi', kapsam: 'İngilizce site ve döviz ile ödeme.', tutar: 52000, gun: 18 },
    fatura: { durum: 'bekliyor' },
    hizmetler: { alan_adi: 280, ssl: 280 },
    gorusme: { gun: 8, sonuc: 'Bilgi verildi', not: 'İngilizce ürün açıklamalarını bu hafta gönderecek.' },
    bilet: { konu: 'İngilizce sayfada Türkçe metin kalmış', kategori: 'proje', durum: 'acik', gun: 3, mesajlar: [[SATIS, 'İngilizce sepet sayfasında birkaç yazı Türkçe görünüyor.'], [TEKNIK, 'Eksik çevirileri listeledim, tamamlıyorum.']] },
  },
  {
    ad: 'Cem Uysal', firma: 'Uysal Petshop', sehir: 'Konya', alan: 'uysalpetshop.com.tr',
    teklif: { baslik: 'Abonelikli mama siparişi', kapsam: 'Aylık tekrar eden sipariş ve hatırlatma.', tutar: 29500, gun: 60 },
    fatura: { durum: 'odendi' },
    hizmetler: { alan_adi: 22, ssl: 115 },
    gorusme: { gun: 6, sonuc: 'Tekrar aranacak', not: 'Geç dönüş yaptığımız için kırgındı, yeniden arayıp gönlünü alacağız.', takipBugun: true },
    bilet: { konu: 'Aylık sipariş oluşmadı', kategori: 'teknik_destek', durum: 'tamamlandi', gun: 13, puan: 2, yorum: 'Geç dönüş yapıldı', mesajlar: [[SATIS, 'Bu ay üç müşterisinin mama siparişi kendiliğinden oluşmamış.'], [TEKNIK, 'Eksik siparişler oluşturuldu, zamanlama hatası giderildi.']] },
  },
];

exports.seed = async function seed(knex) {
  if (process.env.NODE_ENV === 'test') return;

  const bugun = `(now() AT TIME ZONE 'Europe/Istanbul')::date`;
  const tarih = (gunOnce) => knex.raw(`${bugun} - ?::int`, [gunOnce]);
  const an = (gunOnce, saat) => knex.raw(`(${bugun} - ?::int + ?::time) AT TIME ZONE 'Europe/Istanbul'`, [gunOnce, saat]);

  for (const [i, m] of MUSTERILER.entries()) {
    const sira = String(i + 1).padStart(2, '0');
    const [{ id: customerId }] = await knex('customers').insert({
      source_id: `DEMO-${sira}`, name: m.ad, company: m.firma, city: m.sehir,
      email: `demo${sira}@ornek.test`, phone: `050000001${sira}`, owner_id: SATIS,
      created_at: an(m.teklif.gun + 10, '10:00'), updated_at: an(m.teklif.gun + 10, '10:00'),
    }).returning('id');

    const teklifEkle = async (t, durum) => (await knex('offers').insert({
      customer_id: customerId, user_id: SATIS, title: t.baslik, scope: t.kapsam, amount: t.tutar,
      offer_date: tarih(t.gun), status: durum, created_at: an(t.gun, '11:00'), updated_at: an(t.gun, '11:00'),
    }).returning('id'))[0].id;

    const offerId = await teklifEkle(m.teklif, 'onaylandi');
    if (m.bekleyenTeklif) await teklifEkle(m.bekleyenTeklif, 'sunuldu');

    // Fatura teklif onayından 3 gün sonra kesilir, vadesi 30 gündür.
    const kesim = m.teklif.gun - 3;
    const odendi = m.fatura.durum === 'odendi';
    await knex('invoices').insert({
      invoice_no: `PRA20260000002${sira}`, customer_id: customerId, offer_id: offerId, amount: m.teklif.tutar,
      issue_date: tarih(kesim), due_date: tarih(kesim - 30), status: m.fatura.durum,
      paid_at: odendi ? tarih(kesim - 15) : null, payment_ref: odendi ? `DK-602${sira}` : null,
    });

    for (const [kind, kalan] of Object.entries(m.hizmetler)) {
      const h = HIZMET[kind];
      await knex('hosting_services').insert({
        customer_id: customerId, kind, name: `${m.alan} ${h.etiket}`, provider: h.saglayici,
        start_date: tarih(365 - kalan), end_date: tarih(-kalan), price: h.ucret,
      });
    }

    await knex('interactions').insert({
      customer_id: customerId, user_id: SATIS, channel: 'telefon', direction: 'giden', duration_sec: 240,
      occurred_at: an(m.gorusme.gun, '14:20'), outcome: m.gorusme.sonuc, note: m.gorusme.not,
      follow_up_at: m.gorusme.takipBugun ? an(0, '16:00') : null,
    });

    const b = m.bilet;
    const kapandi = b.durum === 'tamamlandi';
    const [{ id: ticketId }] = await knex('tickets').insert({
      customer_id: customerId, created_by: SATIS, assigned_to: TEKNIK, subject: b.konu, category: b.kategori, status: b.durum,
      created_at: an(b.gun, '09:40'), updated_at: an(b.gun, '11:15'), closed_at: kapandi ? an(b.gun, '11:15') : null,
    }).returning('id');
    await knex('ticket_messages').insert(b.mesajlar.map(([userId, body], n) => ({
      ticket_id: ticketId, user_id: userId, body, created_at: an(b.gun, n === 0 ? '09:40' : '11:10'),
    })));
    if (kapandi) {
      await knex('surveys').insert({
        customer_id: customerId, ticket_id: ticketId, score: b.puan ?? 5, comment: b.yorum ?? 'Teşekkürler, sorun çözüldü',
        channel: 'telefon', collected_by: TEKNIK, collected_at: an(b.gun - 1, '10:30'),
      });
    }
  }
};
