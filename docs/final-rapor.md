# PRACRM Final Raporu (Ödev 4)

**Ders:** BZ313 Yazılım Mühendisliği
**Grup:** 07
**Müşteri:** Prasoft Yazılım
**Tarih:** 20.12.2026

Bu belge, Ödev 4'te istenen bölümlerin depodaki yerlerini gösterir. Her bölüm ayrı bir dosyada tutulmaktadır; böylece proje ilerledikçe güncellenebilir ve değişiklik geçmişi izlenebilir.

| No | İstenen bölüm | Belge | İçerik |
|---|---|---|---|
| 1 | Çalışan ürün ve kurulum talimatı | [README.md](../README.md#hızlı-başlangıç) | macOS/Linux ve Windows kurulum adımları, geliştirme hesapları, sık karşılaşılan sorunlar |
| 2 | Test raporu (birim ve kabul) | [test/test-raporu.md](test/test-raporu.md) | Test düzeyleri, sınır durumu çözümlemesi, kapsam, mutasyon testi, bulunan hatalar, performans; Bölüm 11: kabul testi |
| 3 | Kullanıcı testi bulguları ve yapılan düzeltmeler | [test/kullanici-testi.md](test/kullanici-testi.md) | Yöntem, klavye ve yakınlaştırma denemesi, bulgular ve düzeltmeler, gerçek kullanıcı oturumu protokolü |
| 4 | Müşteri kabul formu | [test/musteri-kabul-formu.md](test/musteri-kabul-formu.md) | On kabul ölçütü, ön sürüm modülleri için karar tablosu, imza bölümü |
| 5 | Proje değerlendirmesi | [proje-degerlendirmesi.md](proje-degerlendirmesi.md) | İyi giden uygulamalar, güçlükler, yeniden başlasaydık değiştireceklerimiz |
| 6 | Bireysel katkı tablosu | [bireysel-katki.md](bireysel-katki.md) | Commit, PR ve inceleme özeti; depo dışı katkılar |
| 7 | Sunum slaytları | Canva | Final sunumu Canva'da hazırlanmıştır; PDF çıktısı sunumdan sonra eklenecektir |

## 1. Çalışan ürün

Ürün depodan kurulup çalıştırılır. Kurulum adımları depodan sıfırdan yapılan bir denemeyle doğrulanmıştır (20.12.2026). İndirmeler önbellekteyken bütün adımlar 1 dakikanın altında, ilk kurulumda indirmelerle birlikte yaklaşık 5–10 dakikada tamamlanır.

Ürünün içerdiği modüller:

- **İlk sürüm gereksinimleri:** müşteri kartı ve görüşme notları, teklifler, biletler, çağrı ve müşteri aktarımı, günlük analiz paneli, bildirimler, kullanıcı yönetimi
- **Ön sürüm modülleri:** müşteri yaşam döngüsü (MYD), müşteri anketleri, şirket içi talepler, hosting takibi, dekont ve fatura

## Ek belgeler

| Belge | İçerik |
|---|---|
| [ARCHITECTURE.md](../ARCHITECTURE.md) | Mimari, katmanlar, API listesi |
| [api/](api/) | Modül bazında API kullanım örnekleri |
| [guvenlik-inceleme.md](guvenlik-inceleme.md) | Güvenlik incelemesi ve bulgular |
| [test/performans.md](test/performans.md) | Yük testi ve sonuçları |
| [gorusmeler/](gorusmeler/) | Müşteri görüşme tutanakları |
