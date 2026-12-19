# Veritabanı Performans Analizi

## 1. Amaç ve Kapsam

Bu çalışmanın amacı, PRACRM uygulamasında müşteri sayısı ve çağrı hacmi arttığında sık kullanılan veritabanı sorgularının performansını incelemek ve gerekli indeks iyileştirmelerini belirlemektir.

Analiz kapsamında PostgreSQL üzerinde `EXPLAIN (ANALYZE, BUFFERS)` komutu kullanılmıştır.

İncelenen sorgular:

- Müşteri arama
- Müşteri zaman çizelgesi
- Ticket listesi ve mesaj bilgileri
- Günlük çağrı istatistikleri
- Temsilci bazlı çağrı istatistikleri
- Takip tarihi filtreli etkileşimler

## 2. Test Ortamı

Performans testleri, geliştirme veritabanındaki mevcut verileri korumak amacıyla ayrı oluşturulan `pracrm_perf` veritabanında gerçekleştirilmiştir.

Test veritabanına uygulanan migration dosyaları:
- `20261122000001_initial_schema.js`
- `20261214000001_call_import.js`
- `20261219000001_performance_indexes.js`

Test verileri:

| Tablo | Kayıt sayısı |
|---|---:|
| customers | 16.000 |
| calls | 50.000 |
| interactions | 8.000 |
| tickets | 400 |

Test öncesinde ilgili tablolarda `ANALYZE` komutu çalıştırılarak PostgreSQL istatistikleri güncellenmiştir.

Takip tarihi sorgusunu gerçekçi biçimde test edebilmek için test veritabanındaki etkileşim kayıtlarının bir kısmına geçmiş ve gelecek tarihli `follow_up_at` değerleri atanmıştır. Bu işlem yalnızca performans test veritabanında yapılmıştır.

## 3. Sorgu Performans Analizleri

### 3.1. Müşteri Arama

Müşteri arama sorgusu; isim, şirket, e-posta ve telefon alanlarında `ILIKE` kullanarak arama yapmakta, ayrıca `source_id` üzerinden tam eşleşme kontrolü gerçekleştirmektedir.

Test edilen sorgu, bu alanları OR koşullarıyla birleştirmektedir.

**Sonuçlar:**
- Test edilen müşteri sayısı: 16.000
- Eşleşen kayıt: 88
- Execution Time: 2.712 ms
- Plan: Bitmap Heap Scan ve BitmapOr

PostgreSQL aşağıdaki indeksleri kullanmıştır:

- `customers_name_trgm`
- `customers_company_trgm`
- `customers_email_trgm`
- `customers_phone_trgm`
- `customers_source_id_unique`

BitmapOr sayesinde farklı alanlardaki indeks sonuçları birleştirilmiştir.

**Değerlendirme:**

Mevcut trigram GIN indeksleri ve source_id benzersiz indeksi müşteri arama işlemi için yeterlidir. Bu sorgu için yeni bir indeks eklenmesine gerek görülmemiştir.

### 3.2. Müşteri Zaman Çizelgesi

Müşteri zaman çizelgesi sorgusu üç farklı tablodan veri almaktadır:

- interactions
- offers
- tickets

Sorgu `UNION ALL` ile sonuçları birleştirmekte, tarihe göre sıralamakta ve en fazla 200 kayıt getirmektedir.

Test edilen müşteri: 176

**Sonuçlar:**
- Dönen kayıt: 3
- Execution Time: 0.412 ms
- Plan: Append, Bitmap Heap Scan, Index Scan

Kullanılan indeksler:

- `interactions_customer_id_occurred_at_index`
- `offers_customer_id_index`
- `tickets_customer_id_index`

**Değerlendirme:**

Üç tabloda da müşteri kimliği üzerinden indeks kullanılmıştır. Mevcut indeksler zaman çizelgesi sorgusu için yeterlidir. Ek indeks ihtiyacı tespit edilmemiştir.

### 3.3. Ticket Listesi

Ticket kayıtlarının tarih sırasına göre listelenmesi incelenmiştir.

**Sonuçlar:**
- Test verisi: 400 ticket
- Execution Time: 0.302 ms
- Plan: Index Scan Backward ve Incremental Sort

PostgreSQL mevcut `tickets_created_at_index` indeksini kullanmıştır.

**Değerlendirme:**

Ticket listeleme sorgusu mevcut indeks ile çalışmaktadır. Yeni bir `created_at` indeksi eklenmesine gerek yoktur.

### 3.4. Ticket Mesajları

Ticket mesaj sayısı ve son mesaj tarihi sorgusu incelenmiştir.

Sorgu:
- Ticket'a ait mesaj sayısını hesaplamaktadır.
- Son mesajın tarihini bulmaktadır.

**Sonuçlar:**
- Execution Time: 0.093 ms
- Plan: Aggregate ve Index Only Scan
- Kullanılan indeks: `ticket_messages_ticket_id_created_at_index`

**Değerlendirme:**

Mevcut bileşik indeks, `ticket_id` üzerinden aramayı desteklemektedir. Ayrı bir `ticket_id` indeksi eklenmesine gerek yoktur.

### 3.5. Günlük Çağrı İstatistikleri

Son bir gündeki gelen ve giden çağrı sayıları ile toplam konuşma süresi hesaplanmıştır.

**Sonuçlar:**
- Test verisi: 50.000 çağrı
- Sorgunun eşleştirdiği çağrı: 296
- Execution Time: 2.786 ms
- Plan: Bitmap Heap Scan ve Bitmap Index Scan
- Kullanılan indeks: `calls_call_at_index`

**Değerlendirme:**

Tarih aralığı filtresinde mevcut `calls_call_at_index` indeksi kullanılmaktadır. Yeni bir indeks eklenmesine gerek görülmemiştir.

### 3.6. Temsilci Bazlı Çağrı İstatistikleri

Çağrılar temsilciye göre gruplanarak gelen çağrı, giden çağrı ve toplam konuşma süresi hesaplanmıştır.

**Sonuçlar:**
- Eşleşen çağrı: 296
- Temsilci sayısı: 3
- Execution Time: 2.983 ms
- Plan: Bitmap Heap Scan, Nested Loop ve HashAggregate

Kullanılan indeksler:

- `calls_call_at_index`
- `users_pkey`

**Değerlendirme:**

Çağrı kayıtları tarih indeksi ile filtrelenmiş, temsilciler birincil anahtar üzerinden eşleştirilmiştir. Mevcut indeksler yeterlidir.

### 3.7. Takip Tarihi Filtreli Etkileşimler

Etkileşim kayıtlarında bekleyen takiplerin listelenmesi sırasında `follow_up_at` alanı filtreleme ve sıralama amacıyla kullanılmaktadır.

İlk testte mevcut indeks bulunmadığı için PostgreSQL Seq Scan ve Sort planını seçmiştir.

**İndeks öncesi:**
- Plan: Seq Scan ve top-N Sort
- Eşleşen kayıt: 2.000
- Taranan kayıt: 8.000
- Execution Time: 2.706 ms

Bu sorguda `follow_up_at` alanı için uygun bir bileşik indeks bulunmadığından tüm etkileşim kayıtları taranmıştır.

**Önerilen indeks:**

```sql
CREATE INDEX interactions_follow_up_at_id_idx
ON interactions (follow_up_at ASC, id DESC)
WHERE follow_up_at IS NOT NULL;