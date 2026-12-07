# Teklifler API (Issue #20)

Kod: `server/src/modules/offers/`, testler: `server/tests/offers.test.js`. Arayüz: `client/src/pages/Offers.jsx` (Teklif Listesi), `OfferDetail.jsx` (detay), `components/OfferForm.jsx` (müşteri kartında **Teklif oluştur**).

## Yetki

| İşlem | Kimler |
|---|---|
| Listeleme, detay | herkes |
| Teklif oluşturma | satış + yönetim |
| Güncelleme, durum değiştirme, silme | teklifi hazırlayan satış temsilcisi; yönetim tümünü |

## Durumlar ve geçişler

```
hazirlandi ──▶ sunuldu ──▶ onaylandi
                     └──▶ reddedildi
```

- Yeni teklif her zaman `hazirlandi` olarak açılır; istekte gönderilen `status` dikkate alınmaz.
- Başlık, kapsam, tutar, para birimi ve tarih yalnızca `hazirlandi` durumunda değiştirilebilir. Müşteriye sunulmuş teklifin içeriği değişirse müşterinin elindeki belgeyle kayıt uyuşmaz.
- Yalnızca `hazirlandi` durumundaki teklif silinebilir.
- İzin verilmeyen geçişte 400 döner.

## Alanlar

| Alan | Zorunlu | Açıklama |
|---|---|---|
| `customerId` | evet (yalnızca oluştururken) | müşteri |
| `title` | evet | 3-200 karakter |
| `amount` | evet | sayı, 0 veya büyük, en fazla 2 ondalık basamak. Yanıtta da sayı olarak döner. |
| `currency` | hayır | `TRY` (varsayılan), `USD`, `EUR` |
| `offerDate` | hayır | `YYYY-AA-GG`; verilmezse bugün (İstanbul) |
| `scope` | hayır | kapsam metni, en fazla 10.000 karakter |
| `status` | yalnızca PATCH | yukarıdaki geçişlere göre |

## Uç noktalar

`POST /api/offers`

```json
{ "customerId": 120, "title": "Pazaryeri entegrasyon paketi", "amount": 45250.5, "currency": "TRY", "scope": "Trendyol ve Hepsiburada" }
```

`GET /api/offers` sayfalı liste döner (`{ data, meta }`), en yeni teklif tarihi önce gelir. Filtreler:

| Parametre | Örnek | Açıklama |
|---|---|---|
| `q` | `entegrasyon`, `kaya` | başlık, müşteri adı veya firma |
| `status` | `hazirlandi,sunuldu` | virgülle birden fazla durum ("açık teklifler") |
| `customerId` | `120` | bir müşterinin teklifleri |
| `userId` | `me`, `2` | benim tekliflerim / belirli kullanıcı |
| `from`, `to` | `2026-11-01` | teklif tarihi aralığı, uçlar dahil |

`GET /api/offers/:id` tek teklifi döner.

`PATCH /api/offers/:id` isteğinde yalnızca değişen alanlar gönderilir; durumu ilerletmek için `{ "status": "sunuldu" }`.

`DELETE /api/offers/:id` başarılı olursa 204 döner.

Oluşturma, güncelleme (durum değişikliği "kimden neye" bilgisiyle) ve silme işlemleri `audit_logs` tablosuna yazılır. Teklifler müşteri kartındaki zaman çizelgesinde ve Günün Analizi panelindeki teklif kutularında da görünür.
