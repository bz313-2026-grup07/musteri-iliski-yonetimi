# Müşteri Aktarımı (Issue #22)

Eski sistemdeki müşteri kayıtları iki yolla aktarılır:

1. **Toplu aktarım:** Tüm müşteriler CSV dosyasıyla bir kez yüklenir (Veri Aktarımı sayfası → Müşteri listesi).
2. **Sürekli aktarım:** Geçiş süresince eski sistem, yeni açılan veya değişen müşterileri API'ye gönderir.

Her iki yolda da müşteri, eski sistemdeki numarasıyla (`customers.source_id`) eşleştirilir: numara
kayıtlıysa müşteri güncellenir, değilse eklenir. Bu sayede aynı veri kaç kez gelirse gelsin müşteri
sayısı değişmez.

| Yöntem | Yol | Yetki |
|---|---|---|
| POST | `/api/imports/customers` (multipart, alan `file`) | teknik, yönetim (oturum) |
| GET | `/api/imports?type=customers`, `/api/imports/:id`, `/api/imports/:id/errors` | teknik, yönetim (oturum) |
| POST | `/api/integrations/customers` | `x-api-key` başlığı (`INTEGRATION_API_KEY`) |

## Dosya biçimi (toplu aktarım)

Prasoft'un dışa aktarım örneği gelene kadar aşağıdaki varsayılan biçim kullanılmaktadır. Sütun adları
`server/src/modules/imports/customerFormat.js` içindeki `COLUMN_ALIASES` listesindedir; gerçek dosyadaki
adlar farklıysa yalnızca bu listeye eklenmesi yeterlidir. Ayraç, karakter kodlaması ve dosya sınırları
çağrı aktarımıyla aynıdır (bkz. `docs/api/cagri-aktarimi.md`).

```
Müşteri No;Ad Soyad;Firma;E-posta;Telefon;Şehir;Adres;Temsilci
PRA-00001;Ahmet Yılmaz;Yılmaz Bilişim Ltd. Şti.;ahmet@ornek.test;0532 123 45 67;İstanbul;Atatürk Cad. No:5;satis1@pracrm.test
PRA-00002;Ayşe Kaya;;ayse@ornek.test;0555 111 22 33;Ankara;;102
```

| Alan | Zorunlu | Kabul edilen sütun adları | Kural |
|---|---|---|---|
| Müşteri No | Evet | Müşteri No, Müşteri Kodu, Cari Kod, Kayıt No, Eski No, ID | en fazla 64 karakter |
| Ad Soyad / Unvan | Evet | Ad Soyad, Unvan, Müşteri Adı, Müşteri, Ad | 2-160 karakter |
| Firma | Hayır | Firma, Firma Adı, Şirket | en fazla 200 karakter |
| E-posta | Hayır | E-posta, Email, Mail | geçerli e-posta; küçük harfe çevrilir |
| Telefon | Hayır | Telefon, Tel, GSM, Cep Telefonu | en fazla 40 karakter |
| Şehir | Hayır | Şehir, İl | en fazla 80 karakter |
| Adres | Hayır | Adres | en fazla 2000 karakter |
| Açıklama | Hayır | Açıklama, Not, Notlar | en fazla 5000 karakter |
| Temsilci | Hayır | Temsilci, Temsilci E-posta, Sorumlu | kullanıcının e-postası veya dahili numarası |

## Aktarım kuralları

- **Ekle veya güncelle:** Müşteri numarası kayıtlı değilse müşteri eklenir; kayıtlıysa güncellenir.
  Bilgileri değişmemiş müşterilere hiç dokunulmaz (`updated_at` da değişmez); rapor bunları
  "değişmeyen" olarak ayrı sayar.
- **Hangi alanlar güncellenir:**
  - Dosyada sütunu bulunan alan dosyadaki değeri alır; **boş hücre alanı temizler**.
  - Dosyada sütunu **bulunmayan** alan olduğu gibi kalır. Örneğin yalnızca `Müşteri No;Ad Soyad;Şehir`
    sütunlarını içeren bir dosya e-posta ve telefonlara dokunmaz.
- **Temsilci:** E-posta adresi veya dahili numarayla eşleştirilir. Boş veya eşleşmeyen temsilci, mevcut
  müşterinin temsilcisini **silmez**; yeni müşteri temsilcisiz eklenir. Eşleşmeyen değerler raporda
  (`summary.unmatchedOwners`, ilk 20 değer `summary.unknownOwners`) listelenir.
- **Reddedilen satırlar** aktarımı durdurmaz ve satır numarası, gerekçe ve ham değerlerle kaydedilir:
  boş müşteri numarası, 2 karakterden kısa ad, geçersiz e-posta, sınırı aşan alan, başlıkla uyuşmayan
  sütun sayısı. **Aynı müşteri numarası dosyada iki kez geçerse** ilk satır işlenir, sonraki satır
  hangisinin doğru olduğu bilinemeyeceği için reddedilir.
- **Beklenmeyen hata** olursa (ör. veritabanı bağlantısı koparsa) o dosyadaki hiçbir değişiklik
  kalıcı olmaz ve aktarım `failed` olarak işaretlenir.

Rapor (`summary`): `inserted` (eklenen), `updated` (güncellenen), `unchanged` (değişmeyen),
`unmatchedOwners`, `unknownOwners`. `success_rows` eklenen ile güncellenenin toplamı,
`failed_rows` reddedilen satır sayısıdır.

## Sürekli aktarım API'si

Eski sistem, oturum açmadan, `.env` dosyasındaki `INTEGRATION_API_KEY` değerini `x-api-key` başlığında
göndererek çağırır. Anahtarsız veya yanlış anahtarlı istek **401** alır; kullanıcı oturumu (JWT) bu uç
noktada geçerli değildir. Anahtar sabit sürede karşılaştırılır. Dakikada en fazla 60 istek kabul edilir.

```bash
curl -X POST http://localhost:4000/api/integrations/customers \
  -H "x-api-key: $INTEGRATION_API_KEY" -H "Content-Type: application/json" \
  -d '{"customers":[
        {"sourceId":"PRA-00001","name":"Ahmet Yılmaz","phone":"0532 999 00 00"},
        {"sourceId":"PRA-16001","name":"Yeni Müşteri","email":"yeni@ornek.test","owner":"101"}
      ]}'
```

Yanıt (200):

```json
{ "data": { "jobId": 12, "total": 2, "inserted": 1, "updated": 1, "unchanged": 0, "rejected": [] } }
```

- Bir istekte 1-1000 kayıt gönderilir; fazlası veya `customers` dizisi olmayan gövde **400** alır.
- Alanlar: `sourceId` (zorunlu; sayı da olabilir), `name` (zorunlu), `company`, `email`, `phone`,
  `city`, `address`, `description`, `owner` (temsilcinin e-postası veya dahili numarası).
- **Gönderilmeyen alan** olduğu gibi kalır, **`null` gönderilen alan** temizlenir. Böylece eski sistem
  yalnızca değişen alanları gönderebilir.
- Hatalı kayıtlar isteği bütünüyle reddettirmez; diğer kayıtlar işlenir, reddedilenler sıralarıyla döner:

```json
{ "rejected": [ { "index": 1, "sourceId": "API-3", "reason": "Ad/unvan en az 2 karakter olmalı" } ] }
```

- Her istek, aktarım geçmişinde "API (sürekli aktarım)" adıyla ve "Eski sistem (otomatik)" yükleyenle
  görünür; denetim kaydına kullanıcısız (`user_id` boş, `meta.source = "api"`) yazılır.

Eski sistem API çağıramıyorsa yedek yöntem, değişen kayıtları düzenli aralıklarla CSV olarak dışa aktarıp
toplu aktarım sayfasından yüklemektir; kurallar aynı olduğu için sonuç değişmez.

## KVKK

Gerçek müşteri verisi KVKK teyidi gelmeden repoya, seed'e, testlere veya ekran görüntülerine girmez.
Testler ve aşağıdaki ölçüm yalnızca üretilmiş sahte verilerle (`@ornek.test` adresleri) yapılmıştır.

## Performans (kabul ölçütü)

Ölçüm, 16.000 satırlık sahte müşteri dosyasıyla (8 sütun) yapılmıştır. Dosya her çalıştırmada aynı
şekilde üretilir; ölçüm API çalışırken `server` klasöründe şu komutla tekrarlanabilir:

```bash
npm run db:reset
npm run perf:aktarim
```

Komut dosyayı üretir, Veri Aktarımı sayfasının kullandığı uç noktaya üç kez yükler ve her
yüklemenin süresini ve sonucunu tablo olarak yazar. Üretilen müşteri numaraları `PERF-` ile başlar;
ölçümden sonra demo veriye dönmek için yeniden `npm run db:reset` çalıştırılır.

Yerel ölçüm sonuçları:

| Senaryo | Süre | Sonuç |
|---|---|---|
| İlk aktarım | 0,82 sn | 16.000 eklendi |
| Aynı dosyanın ikinci aktarımı | 0,34 sn | 16.000 değişmedi, müşteri sayısı aynı |
| Kayıtların %10'u değişmiş dosya | 0,36 sn | 1.600 güncellendi, 14.400 değişmedi |
| API, 1.000 kayıtlık istek | 0,05 sn | 1.000 güncellendi |

Kayıtlar 1.000'lik gruplar hâlinde tek bir `INSERT ... ON CONFLICT (source_id) DO UPDATE` sorgusuyla
yazılır; tüm aktarım tek bir veritabanı işlemi içinde çalışır.
