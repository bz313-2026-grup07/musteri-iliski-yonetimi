# Görüşme Notları API (Issue #19)

Kod: `server/src/modules/interactions/`, testler: `server/tests/interactions.test.js`. Arayüzde müşteri kartındaki **Görüşme notu ekle** formu: `client/src/components/InteractionForm.jsx`.

## Yetki

| İşlem | Kimler |
|---|---|
| Listeleme, detay | herkes |
| Not ekleme | satış + yönetim |
| Güncelleme, silme | notu yazan satış temsilcisi; yönetim herkesin notunu |

## Alanlar

| Alan | Zorunlu | Açıklama |
|---|---|---|
| `customerId` | evet (yalnızca eklerken) | müşteri |
| `note` | evet | görüşme notu, en fazla 10.000 karakter |
| `occurredAt` | hayır | görüşme zamanı, saat dilimli ISO biçiminde (`2026-12-07T09:30:00Z`). Verilmezse şimdiki zaman. |
| `channel` | hayır | `telefon` (varsayılan), `eposta`, `toplanti`, `diger` |
| `direction` | hayır | `gelen`, `giden` veya `null` |
| `durationSec` | hayır | süre (saniye), en fazla 12 saat |
| `outcome` | hayır | görüşme sonucu, ör. "Teklif istendi" |
| `followUpAt` | hayır | takip hatırlatması. Görüşme zamanından önce olamaz. `null` gönderilirse takip kapanır. |
| `followUpDone` | hayır (yalnızca güncellemede) | `true` takip hatırlatmasını tamamlandı olarak işaretler, `false` geri alır. `followUpAt` değiştirilirse hatırlatma kendiliğinden yeniden açılır. Ayrıntı: `docs/api/bildirimler.md` |

## Uç noktalar

`POST /api/interactions`

```json
{
  "customerId": 120,
  "channel": "telefon",
  "direction": "gelen",
  "durationSec": 420,
  "note": "Trendyol entegrasyonu için fiyat sordu.",
  "outcome": "Teklif istendi",
  "followUpAt": "2026-12-09T07:00:00Z"
}
```

Başarılı olursa 201 döner ve kaydı müşteri adı ve kullanıcı adıyla birlikte verir. Doğrulama hatasında 400 döner, `details` alanında hatalı alanlar yazar.

`GET /api/interactions` sayfalı liste döner (`{ data, meta }`). Filtreler birlikte kullanılabilir:

| Parametre | Örnek | Açıklama |
|---|---|---|
| `customerId` | `120` | bir müşterinin notları |
| `userId` | `me`, `2` | benim notlarım / belirli kullanıcı |
| `channel` | `eposta` | kanal |
| `from`, `to` | `2026-11-01` | görüşme tarihi aralığı, uçlar dahil (İstanbul saati) |
| `followUp` | `pending`, `overdue` | takip tarihi gelmemiş / geçmiş notlar, en yakın tarih önce |

`GET /api/interactions/:id` tek bir notu döner.

`PATCH /api/interactions/:id` isteğinde yalnızca değişen alanlar gönderilir. Başkasının notunda 403 döner.

`DELETE /api/interactions/:id` başarılı olursa 204 döner.

Notlar müşteri kartındaki zaman çizelgesinde (`GET /api/customers/:id/timeline`) de görünür. Ekleme, güncelleme ve silme işlemleri `audit_logs` tablosuna yazılır.
