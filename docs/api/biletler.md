# Bilet API (Issue #14)

Bilet listesi ve detay sayfalarını yazacak arkadaşlar için. Kod: `server/src/modules/tickets/tickets.routes.js`, testler: `server/tests/tickets.test.js`.

Arayüzde istek atarken her zaman `src/api/client.js` kullanın; token kendiliğinden eklenir:

```js
import api from '../api/client';
const res = await api.get('/tickets', { params: { status: 'acik', page: 1 } });
```

## Değerler

| Alan | Değerler | Ekranda |
|---|---|---|
| `status` | `acik`, `cevap_bekleniyor`, `tamamlandi` | Açık, Cevap bekleniyor, Tamamlandı |
| `category` | `teknik_destek`, `talep`, `proje` | Teknik destek, Talep, Proje |

## Yetki

| İşlem | Kimler |
|---|---|
| Listeleme, detay | herkes |
| Bilet açma | herkes (satış da telefonda gelen talebi kaydedebilir) |
| Durum, kategori, atama, konu değiştirme | teknik + yönetim |

Arayüzde değiştirme kontrollerini `hasRole('teknik')` ile gösterin veya gizleyin. Backend zaten 403 döner.

## Listeleme

`GET /api/tickets`

Bütün filtreler isteğe bağlıdır ve birlikte kullanılabilir:

| Parametre | Örnek | Açıklama |
|---|---|---|
| `q` | `TKT-000012`, `0012`, `trendyol` | bilet numarası veya konu içinde arar |
| `customer` | `kaya` | müşteri adı veya firması |
| `user` | `teknik` | bileti açan veya atanan kullanıcının adı |
| `status` | `acik,cevap_bekleniyor` | virgülle birden fazla durum |
| `category` | `talep` | tek kategori |
| `from`, `to` | `2026-11-01` | açılış tarihi aralığı, iki uç dahil (İstanbul saati) |
| `assignedTo` | `me`, `none`, `4` | bana atanan, atanmamış, belirli kullanıcı |
| `customerId` | `120` | müşteri kartındaki biletler için |
| `page`, `pageSize` | `1`, `25` | sayfalama (en fazla 100) |

Yanıt:

```json
{
  "data": [
    {
      "id": 12,
      "ticket_no": "TKT-000012",
      "subject": "Trendyol siparişleri aktarılmıyor",
      "category": "teknik_destek",
      "status": "acik",
      "customer_id": 120,
      "customer_name": "Ahmet Yılmaz",
      "customer_company": "Yılmaz E-Ticaret",
      "created_by": 2,
      "created_by_name": "Satış Demo 1",
      "assigned_to": 4,
      "assigned_to_name": "Teknik Demo",
      "created_at": "2026-11-23T08:15:00.000Z",
      "updated_at": "2026-11-23T08:15:00.000Z",
      "closed_at": null,
      "message_count": 1,
      "last_message_at": "2026-11-23T08:15:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 25, "total": 133 }
}
```

## Detay

`GET /api/tickets/12` veya `GET /api/tickets/TKT-000012`. Yanıt listedeki satırla aynı biçimdedir: `{ "data": { ... } }`. Bilet yoksa 404 döner.

## Bilet açma

`POST /api/tickets`

```json
{
  "customerId": 120,
  "subject": "Trendyol siparişleri aktarılmıyor",
  "category": "teknik_destek",
  "description": "Dünden beri siparişler panele düşmüyor.",
  "assignedTo": 4
}
```

- `customerId` ve `subject` (en az 3 karakter) zorunlu.
- `category` verilmezse `teknik_destek` olur.
- `description` verilirse bilete ilk mesaj olarak eklenir.
- Atanacak kişilerin listesi için `GET /api/users` kullanın.
- Bilet numarası (`TKT-000013`) otomatik verilir.

Başarılı olursa 201 döner. Doğrulama hatasında 400 döner ve `details` alanında hangi alanın hatalı olduğu yazar; formda alanın altında gösterin.

## Güncelleme

`PATCH /api/tickets/12`. Sadece değişen alanları gönderin:

```json
{ "status": "tamamlandi" }
{ "assignedTo": 4 }
{ "assignedTo": null }
{ "category": "proje", "subject": "Yeni konu" }
```

- Durum `tamamlandi` olunca `closed_at` otomatik dolar. Yeniden açılınca silinir.
- Her değişiklik "kimden neye" bilgisiyle `audit_logs` tablosuna yazılır.

## Yazışma (Issue #15)

Kod: `server/src/modules/messages/`, testler: `server/tests/messages.test.js`. Bileti görebilen herkes (tüm roller) yanıt yazabilir ve dosya ekleyebilir. Bilet yolunda id yerine `TKT-000012` de kullanılabilir.

### Mesajlar

`GET /api/tickets/12/messages`: yazışmanın tamamı, eskiden yeniye. Sayfalama yok.

```json
{
  "data": [
    {
      "id": 31,
      "ticket_id": 12,
      "user_id": 4,
      "user_name": "Teknik Demo",
      "user_role": "teknik",
      "body": "Ekran görüntüsü ekte.",
      "created_at": "2026-11-24T08:15:00.000Z",
      "attachments": [
        { "id": 7, "original_name": "ekran.png", "mime_type": "image/png", "size_bytes": 48211,
          "uploaded_by_name": "Teknik Demo", "created_at": "2026-11-24T08:15:02.000Z" }
      ]
    }
  ]
}
```

`POST /api/tickets/12/messages` gövdesi `{ "body": "..." }` (en fazla 10.000 karakter). 201 ile yeni mesajı döner. Biletin `updated_at` değeri de güncellenir.

Durum kendiliğinden değişmez. Müşteriye soru sorulduysa arayüz ayrıca `PATCH /api/tickets/12` ile `{ "status": "cevap_bekleniyor" }` göndersin (yalnızca teknik ve yönetim).

### Ekler

`POST /api/tickets/12/attachments` isteği `multipart/form-data` biçiminde gönderilir:

| Alan | Açıklama |
|---|---|
| `files` | bir veya birden çok dosya (istek başına en fazla 5, her biri en fazla `MAX_UPLOAD_MB`, varsayılan 10 MB) |
| `messageId` | isteğe bağlı; dosyalar bu mesajın altında görünür. Mesaj aynı bilete ait olmalı. |

İzin verilen türler: PNG, JPEG, GIF, WEBP, PDF, TXT, CSV, DOCX, XLSX, ZIP. Başka türlerde, dosya seçilmediğinde ya da başka bilete ait bir `messageId` gönderildiğinde 400 döner ve yüklenen dosya diskten silinir.

Ekli yanıt göndermek için önce mesajı, sonra dosyaları yollayın:

```js
const { data } = await api.post(`/tickets/${id}/messages`, { body });
if (files.length) {
  const form = new FormData();
  form.append('messageId', data.data.id);
  for (const f of files) form.append('files', f);
  await api.post(`/tickets/${id}/attachments`, form);
}
```

`GET /api/tickets/12/attachments`: bilete eklenmiş bütün dosyalar (mesaja bağlı olanlar dahil).

### İndirme

`GET /api/attachments/7/download`: dosyayı özgün adıyla indirir. Her indirme `audit_logs` tablosuna yazılır.

Bu uç nokta da token ister. Bu yüzden `<a href>` ile doğrudan bağlantı vermek **çalışmaz**; dosyayı `api` ile çekin:

```js
const res = await api.get(`/attachments/${a.id}/download`, { responseType: 'blob' });
const url = URL.createObjectURL(res.data);
const link = Object.assign(document.createElement('a'), { href: url, download: a.original_name });
link.click();
URL.revokeObjectURL(url);
```
