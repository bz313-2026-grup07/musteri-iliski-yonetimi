# Çağrı Aktarımı API'si (Issue #21)

Santral sisteminden alınan çağrı kayıtları CSV dosyası olarak yüklenir ve `calls` tablosuna aktarılır.
Aktarılan çağrılar Günün Analizi panelinde (`/api/dashboard/daily`) doğrudan görünür.

Tüm uç noktalar **teknik** ve **yönetim** rollerine açıktır; satış rolü 403 alır.

| Yöntem | Yol | Açıklama |
|---|---|---|
| POST | `/api/imports/calls` | CSV dosyası yükler (multipart, alan adı `file`) |
| GET | `/api/imports?type=calls&page=&pageSize=` | Aktarım geçmişi, en yeniden eskiye |
| GET | `/api/imports/:id` | Tek aktarımın sonucu |
| GET | `/api/imports/:id/errors?page=&pageSize=` | Hatalı satırlar, satır numarasına göre |

## Dosya biçimi

Prasoft'tan örnek dosya gelene kadar aşağıdaki varsayılan biçim kullanılmaktadır. Sütun adları
`server/src/modules/imports/callFormat.js` içindeki `COLUMN_ALIASES` listesinde tanımlıdır; gerçek
dosyadaki adlar farklıysa yalnızca bu listeye eklenmesi yeterlidir.

```
Tarih;Yön;Süre;Dahili;Numara
08.12.2026 09:15:00;gelen;185;101;0532 123 45 67
08.12.2026 09:42:10;giden;01:00;102;0555 111 22 33
```

| Alan | Zorunlu | Kabul edilen sütun adları | Kabul edilen değerler |
|---|---|---|---|
| Tarih | Evet | Tarih, Tarih Saat, Zaman, Çağrı Tarihi, Başlangıç | `GG.AA.YYYY SS:DD[:ss]`, `GG/AA/YYYY SS:DD[:ss]`, `YYYY-AA-GG SS:DD[:ss]`; İstanbul saati |
| Yön | Evet | Yön, Çağrı Yönü, Tip | gelen, giden (in/out, inbound/outbound, cevapsız = gelen) |
| Süre | Evet | Süre, Süre (sn), Konuşma Süresi | saniye (`185`), `dd:ss`, `ss:dd:ss`; en fazla 24 saat |
| Dahili | Hayır | Dahili, Dahili No, Temsilci Dahili | rakam, en fazla 10 hane |
| Numara | Hayır | Numara, Telefon, Karşı Numara, Harici, Arayan | en fazla 40 karakter |
| Çağrı ID | Hayır | Çağrı ID, Çağrı No, Kayıt No, ID, Unique ID | en fazla 60 karakter |

- Sütun adlarında büyük/küçük harf, Türkçe karakter, boşluk ve noktalama farkı önemsenmez (`SÜRE (sn)` = `sure`).
- Ayraç başlık satırından otomatik seçilir: noktalı virgül, virgül veya sekme.
- Dosya UTF-8 (BOM'lu veya BOM'suz) ya da Windows Türkçe (1254) kodlamasında olabilir.
- Sınırlar: tek dosya, en fazla 50 MB ve 200.000 satır; `.csv` veya `.txt` uzantısı.

## Aktarım kuralları

1. **Dosya bütünüyle hatalıysa** (boş, okunamıyor, zorunlu sütun eksik, yanlış uzantı) aktarım kaydı
   açılmadan **400** döner. Eksik sütunlar `details` içinde beklenen adlarla listelenir.
2. **Hatalı satırlar aktarımı durdurmaz.** Her biri satır numarası, gerekçe ve dosyadaki ham değerlerle
   `import_errors` tablosuna yazılır. Bir satırdaki birden fazla hata tek gerekçede `;` ile birleştirilir.
3. **Mükerrer kayıt oluşmaz.** Her çağrının benzersiz bir `external_id` değeri vardır:
   - dosyada Çağrı ID sütunu varsa `id:<değer>`,
   - yoksa tarih, yön, süre, dahili ve numaradan üretilen özet (`h:<sha1>`).

   Aynı dosya tekrar yüklendiğinde (veya dosyada aynı satır iki kez geçtiğinde) bu çağrılar atlanır ve
   sonuçta `summary.duplicates` olarak sayılır. Çağrı ID sütunu olmayan dosyalarda bütün alanları aynı olan
   iki farklı çağrı tek çağrı sayılır; santral çağrı numarası verebiliyorsa sütunun dosyaya eklenmesi önerilir.
4. **Beklenmeyen bir hata** olursa (ör. veritabanı bağlantısı koparsa) o dosyadaki hiçbir çağrı eklenmez,
   aktarım kaydı `failed` durumuna geçer ve istek 500 döner. Dosya düzeltmeden tekrar yüklenebilir.

## Eşleştirme ve eşleşmeyen satırlar

| Bilgi | Neyle eşleştirilir | Eşleşmezse |
|---|---|---|
| Dahili | Kullanıcının `extension` alanı (dahili numara) | Çağrı **kaydedilir**, temsilcisi boş kalır. `summary.unmatchedAgents` sayısı ve ilk 20 bilinmeyen numara (`summary.unknownExtensions`) döner. Panelin temsilci tablosunda bu çağrılar görünmez, toplamlarda sayılır. |
| Numara | Müşterinin `phone` alanı; yalnızca rakamlar, Türkiye numaralarında baştaki `0` / `90` atılarak son 10 hane karşılaştırılır (`0532 123 45 67` = `+90 532 1234567`) | Çağrı **kaydedilir**, müşterisi boş kalır; `summary.unmatchedCustomers` olarak sayılır. Aynı numara birden fazla müşteride kayıtlıysa hangisinin aradığı bilinemeyeceği için eşleştirme yapılmaz. |

Eşleşmeyen bilgi hata sayılmaz; çünkü çağrı gerçekten gerçekleşmiştir ve toplam çağrı sayısının eksik
çıkmaması gerekir. Bilinmeyen dahili numaralar kullanıcılara tanımlandıktan sonra yeni dosyalar doğru
eşleşir. Daha önce aktarılmış çağrılar yeniden eşleştirilmez.

Dahili numara kullanıcı oluşturulurken veya güncellenirken `extension` alanıyla verilir
(`POST/PATCH /api/users`, 2-6 hane). Demo kullanıcılar: yönetim 100, satış1 101, satış2 102, teknik 201.

## Örnek

```bash
curl -H "Authorization: Bearer $TOKEN" -F "file=@santral-aralik.csv" http://localhost:4000/api/imports/calls
```

Yanıt (201):

```json
{
  "data": {
    "id": 3, "type": "calls", "file_name": "santral-aralik.csv", "status": "completed",
    "total_rows": 6, "success_rows": 3, "failed_rows": 3,
    "summary": { "duplicates": 0, "unmatchedAgents": 1, "unmatchedCustomers": 2, "unknownExtensions": ["999"] },
    "started_by": 4, "started_by_name": "Teknik Demo",
    "started_at": "2026-12-14T09:00:00.000Z", "finished_at": "2026-12-14T09:00:00.412Z"
  }
}
```

Hatalı satırlar (`GET /api/imports/3/errors`):

```json
{
  "data": [
    { "id": 1, "row_number": 4, "reason": "Geçersiz tarih: \"31.02.2026 10:00\"",
      "raw": [["Tarih", "31.02.2026 10:00"], ["Yön", "gelen"], ["Süre", "10"], ["Dahili", "101"], ["Numara", "05321234567"]] }
  ],
  "meta": { "page": 1, "pageSize": 25, "total": 3 }
}
```

`raw`, dosyadaki sütun sırasını korumak için `[sütun adı, değer]` çiftlerinden oluşur. Başlıktan fazla
sütun içeren satırlarda fazlalık `["(fazla)", değer]` olarak eklenir.

## Performans

Yerel ölçüm: 20.000 satırlık dosya yaklaşık 0,9 saniyede aktarıldı; aynı dosyanın ikinci yüklemesi
(tamamı mükerrer) 0,5 saniye sürdü. Müşteri ve kullanıcı eşleştirme tabloları her aktarımda bir kez
belleğe alınır; çağrılar 1.000'lik gruplar hâlinde tek bir veritabanı işlemi içinde eklenir.
