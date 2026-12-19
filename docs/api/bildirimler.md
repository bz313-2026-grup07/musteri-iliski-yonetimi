# Bildirimler API

Kod: `server/src/modules/notifications/`, testler: `server/tests/notifications.test.js`. Arayüz: `client/src/pages/Notifications.jsx` ve üst bardaki zil (`client/src/components/Layout.jsx`).

Görüşmede Prasoft'un en önemli ihtiyacı olarak belirtilen "görüşme ve geri dönüş takibi", bugüne kadar çevrim içi Excel dosyalarıyla yürütülüyordu. Bildirimler sayfası, kullanıcının ilgilenmesi gereken kayıtları tek ekranda toplar:

| Bölüm | Kapsam | Kimde görünür |
|---|---|---|
| Takip hatırlatmaları | Kullanıcının yazdığı, takip tarihi verilmiş ve henüz tamamlanmamış görüşme notları. **Gecikmiş** (bugünden önce), **Bugün** ve **Yaklaşan** (önümüzdeki 7 gün) olarak gruplanır. | notu yazan temsilci |
| Bana atanan açık biletler | Kullanıcıya atanmış, durumu `acik` olan biletler | atanan kişi |
| Yanıt bekleyen tekliflerim | Kullanıcının hazırladığı, durumu `sunuldu` olan ve sunulmasının üzerinden **7 gün veya daha fazla** geçmiş teklifler | teklifi hazırlayan |

Bildirimler kişiseldir: her kullanıcı yalnızca kendi kayıtlarını görür, bu yüzden rol kontrolü yoktur (giriş yapmış olmak yeterlidir). Gün sınırları İstanbul saatine göre hesaplanır: 23:30'a verilmiş takip o güne, bir önceki gün 23:59'a verilmiş takip "Gecikmiş"e sayılır.

Üst bardaki zil; gecikmiş ve bugünkü takiplerin, açık biletlerin ve bekleyen tekliflerin toplamını gösterir. Yaklaşan takipler sayıya katılmaz.

## Uç noktalar

`GET /api/notifications`

```json
{
  "data": {
    "followUps": {
      "overdue": [
        {
          "id": 41, "customer_id": 12, "customer_name": "Ahmet Yılmaz", "customer_company": "Yılmaz Bilişim",
          "customer_phone": "05321234567", "follow_up_at": "2026-12-18T07:00:00.000Z",
          "occurred_at": "2026-12-15T09:30:00.000Z", "channel": "telefon",
          "outcome": "Tekrar aranacak", "note": "Fiyat listesini bekliyor."
        }
      ],
      "today": [],
      "upcoming": []
    },
    "tickets": [
      { "id": 7, "ticket_no": "TKT-000007", "subject": "Entegrasyon hatası", "category": "teknik_destek",
        "created_at": "2026-12-17T08:12:00.000Z", "customer_id": 12, "customer_name": "Ahmet Yılmaz" }
    ],
    "offers": [
      { "id": 3, "title": "Bakım-destek sözleşmesi", "amount": 45000, "currency": "TRY",
        "offer_date": "2026-12-09", "waiting_days": 11, "customer_id": 12, "customer_name": "Ahmet Yılmaz" }
    ]
  },
  "meta": {
    "counts": { "overdue": 1, "today": 0, "tickets": 1, "offers": 1, "total": 3 },
    "offerStaleDays": 7,
    "upcomingDays": 7
  }
}
```

Her listede en fazla 50 kayıt döner; `meta.counts` her zaman tam sayıyı verir. Takipler en yakın tarih üstte, biletler ve teklifler en eski üstte sıralanır.

`GET /api/notifications/count`: yalnızca `meta.counts` değerini `data` içinde döner. Arayüz zildeki sayıyı her sayfa geçişinde bununla yeniler.

## Takibi tamamlama

Takip, görüşme notunun güncelleme uç noktasıyla kapatılır (yetki kuralları görüşme notlarıyla aynıdır: notu yazan satış temsilcisi veya yönetim):

```http
PATCH /api/interactions/41
{ "followUpDone": true }
```

- `followUpDone: true`, `follow_up_done_at` alanına şimdiki zamanı yazar; kayıt bildirimlerden ve `followUp=pending|overdue` listelerinden düşer.
- `followUpDone: false` işareti geri alır.
- `followUpAt` yeni bir tarihle güncellenirse (yani takip yeniden planlanırsa) hatırlatma kendiliğinden yeniden açılır.
- Takip tarihi olmayan bir not için `followUpDone: true` gönderilirse **400** döner.

## Testlerin kapsadığı durumlar

| Test | Doğrulanan |
|---|---|
| Gün sınırı | Bugün 00:00 ve 23:30 "Bugün", dün 23:59 "Gecikmiş", 10 gün sonrası listede yok |
| Kişisellik | Başka temsilcinin takipleri, başkasına atanmış biletler ve başkasının teklifleri görünmez |
| Durum filtreleri | Tamamlanmış ve takipsiz notlar, `cevap_bekleniyor` / `tamamlandi` biletler, `hazirlandi` / `onaylandi` teklifler ve 7 günden yeni teklifler listelenmez |
| Sayılar | `meta.counts` listelerle ve `/count` yanıtıyla aynıdır |
| Tamamlama | Takip bildirimlerden düşer, denetim kaydına yazılır, yeniden planlanınca geri gelir, geri alınabilir |
| Yetki | Başka temsilci ve teknik rol takibi kapatamaz (403); oturumsuz istek 401 |

Testlerin hatayı gerçekten yakaladığı mutasyonla doğrulandı. Gün sınırını UTC'ye çevirmek 6 testi, tamamlanan takipleri listeden çıkarmamak 4 testi, kullanıcı filtresini kaldırmak 4 testi, yeniden planlamada tamamlandı işaretini sıfırlamamak 1 testi kırdı.
