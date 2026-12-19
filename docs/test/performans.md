# PRACRM Performans Yük Testi Raporu

**Tarih:** 19.12.2026  
**Issue:** #24 – Performans Yük Testi

## 1. Test Ortamı

| Özellik | Değer |
|---|---|
| İşletim sistemi | macOS |
| İşlemci | Apple M5 |
| CPU çekirdeği | 10 |
| RAM | 16 GB |
| Backend | Node.js / Express |
| Veritabanı | PostgreSQL 16 |
| Test veritabanı | pracrm_perf |
| Yük testi aracı | Autocannon 9.0.0 |

Testler, ana veritabanından ayrı olan `pracrm_perf` veritabanında gerçekleştirilmiştir.

## 2. Test Verileri

| Veri | Kayıt sayısı |
|---|---:|
| Müşteri | 16.000 |
| Çağrı | 50.000 |

## 3. Test Metodolojisi

- Her API uç noktası ayrı ayrı test edilmiştir.
- Her test 60 saniye sürmüştür.
- Her testte 10 eşzamanlı bağlantı kullanılmıştır.
- İsteklerde JWT kimlik doğrulaması kullanılmıştır.
- Ortalama yanıt süresi, p95 gecikmesi ve hata oranı ölçülmüştür.

## 4. Test Sonuçları

| İstek türü | İstek sayısı | Ortalama (ms) | p95 (ms) | Hata oranı |
|---|---:|---:|---:|---:|
| Müşteri arama | 6.889 | 86,56 | 106 | %0 |
| Müşteri zaman çizelgesi | 198.033 | 2,51 | 4 | %0 |
| Bilet listesi | 92.174 | 6,01 | 8 | %0 |
| Günlük analiz | 40.107 | 14,46 | 20 | %0 |

### Test edilen API uç noktaları

1. Müşteri arama: `GET /api/customers?q=musteri&page=1&pageSize=25`
2. Müşteri zaman çizelgesi: `GET /api/customers/1/timeline`
3. Bilet listesi: `GET /api/tickets?page=1&pageSize=25`
4. Günlük analiz: `GET /api/dashboard/daily?date=2026-12-19`

## 5. Kabul Kriterlerinin Değerlendirilmesi

| Kabul kriteri | Sonuç |
|---|---|
| 16.000 müşteri ve 50.000 çağrı içeren test verisi | Başarılı |
| 10 eşzamanlı bağlantıyla en az 1 dakika test | Başarılı |
| Ortalama ve p95 yanıt sürelerinin ölçülmesi | Başarılı |
| Hata oranlarının raporlanması | Başarılı |
| Müşteri arama p95 değerinin 3 saniyenin altında olması | Başarılı |
| Müşteri zaman çizelgesi p95 değerinin 3 saniyenin altında olması | Başarılı |
| Yük testi betiğinin projeye eklenmesi | Başarılı |

## 6. Değerlendirme

Gerçekleştirilen yük testlerinde dört API uç noktası da başarılı yanıt vermiş ve hata oranı %0 olarak ölçülmüştür.

Müşteri arama işleminin p95 yanıt süresi 106 ms, müşteri zaman çizelgesinin p95 yanıt süresi ise 4 ms olarak ölçülmüştür. Her iki değer de 3 saniyelik performans hedefinin oldukça altındadır.

Bilet listesi 8 ms, günlük analiz ise 20 ms p95 yanıt süresine ulaşmıştır.

Sonuçlar, kullanılan test ortamında PRACRM uygulamasının 16.000 müşteri ve 50.000 çağrı verisiyle, 10 eşzamanlı bağlantı altında başarılı performans gösterdiğini ortaya koymaktadır.

## 7. Sonuç

Issue #24 kapsamında belirlenen yük testi çalışması tamamlanmıştır. Dört API uç noktası için 60 saniyelik testler gerçekleştirilmiş, ortalama ve p95 yanıt süreleri ile hata oranları kaydedilmiştir.

Tüm uç noktalar belirlenen performans hedeflerini karşılamıştır.
