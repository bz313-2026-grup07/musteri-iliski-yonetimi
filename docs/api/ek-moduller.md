# Ek Modüller (Ön Sürüm)

Bu belgede menüde daha önce "yakında" olarak duran beş bölüm anlatılmaktadır. Bu bölümler görüşme tutanağındaki ilk sürüm kapsamında (görüşme notları, müşteri talepleri, teklifler) yer almamaktadır. Menüde yer aldıkları için ön sürüm olarak hazırlanmışlardır. Kapsamları Prasoft ile yapılacak bir sonraki görüşmede netleştirilecektir. Onaylanmayan bölüm menüden ve koddan çıkarılabilir. Her modül kendi klasöründe, kendi tablolarıyla durduğu için çıkarılması diğer modülleri etkilemez.

| Menü | Varsayım | Gerekçe |
|---|---|---|
| MYD | **Müşteri Yaşam Döngüsü** olarak yorumlanmıştır. Bu kısaltmanın anlamı Prasoft'a sorulmalıdır. | Satış hunisinin izlenmesi |
| Müşteri Anketleri | Görüşme veya destek sonrası 1–5 arası memnuniyet puanı | Tutanaktaki "müşteri memnuniyetinin artması" başarı ölçütü |
| Şirket İçi Ticket | Çalışanların kendi aralarındaki talepleri (bilgi işlem, idari işler, insan kaynakları) | Müşteri biletlerinden ayrı tutulması gerekir |
| Hosting Takibi | Müşterilere sağlanan hosting, alan adı, SSL ve e-posta hizmetlerinin bitiş tarihleri | Yenileme tarihinin kaçırılmaması |
| Dekont / Fatura | Fatura, vade ve ödeme dekontu takibi; e-Fatura listesinin CSV aktarımı | Tutanaktaki e-Fatura aktarımı ihtiyacı (platform hâlâ açık konudur) |

## Yetkiler

| Modül | Görüntüleme | Değiştirme |
|---|---|---|
| MYD | satis, yonetim | Ayrı veri tutulmaz; aşama kayıtlardan hesaplanır |
| Müşteri Anketleri | herkes | Sonucu herkes ekler, yalnızca yonetim siler. Sonuçlar ölçümün güvenilirliği için düzenlenemez. |
| Şirket İçi Ticket | herkes | Talebi herkes açar ve herkes yorum yazar. Durum, öncelik ve atamayı talebi açan kişi, atanan kişi veya yonetim değiştirir. |
| Hosting Takibi | herkes | teknik, yonetim |
| Dekont / Fatura | satis, yonetim | yonetim. Fatura aktarımını da yalnızca yonetim yapar ve aktarım geçmişini yalnızca yonetim görür. |

Her değişiklik denetim kaydına (`audit_logs`) yazılır.

## MYD aşama kuralları

Kurallar sırayla denenir ve müşteriye uyan ilk kural geçerli olur:

1. **Müşteri:** Onaylanmış bir teklifi veya iptal edilmemiş bir faturası vardır.
2. **Teklif aşamasında:** Hazırlanan veya sunulan (cevap bekleyen) bir teklifi vardır.
3. **Kaybedildi:** Teklif verilmiş ancak tekliflerin hepsi reddedilmiştir.
4. **İletişimde:** Görüşme notu, bilet veya eşleşmiş bir çağrı kaydı vardır.
5. **Yeni:** Yukarıdaki kayıtların hiçbiri yoktur.

Aşama ayrı bir alanda tutulmaz. Örneğin bir teklif onaylandığında müşteri, başka bir işlem yapılmadan "Müşteri" aşamasına geçer.

```http
GET /api/lifecycle?stage=teklif&owner=me&page=1
```

Yanıtın `meta.counts` alanı aşama sayılarını verir. Bu sayılara arama ve temsilci filtreleri uygulanır, aşama filtresi uygulanmaz.

## Hosting takibi

`days_left`, hizmetin bitiş tarihine İstanbul saatine göre kalan gün sayısıdır; süresi dolmuş hizmette negatiftir. Durum filtresi şu değerleri alır:

- `expired`: süresi dolmuş
- `soon`: bitişine 0–30 gün kalmış (`HOSTING_WARNING_DAYS`)
- `active`: bitişine 30 günden fazla kalmış

Arayüzdeki "1 yıl uzat" düğmesi bitiş tarihini bir yıl ileri alır. Süresi dolmuş hizmette bu bir yıl bugünden başlar.

## Faturalar

- Fatura numarası tekildir; aynı numarayla ikinci kayıt girilirse 409 döner.
- Fatura bir teklife bağlanabilir. Teklif aynı müşteriye ait olmalıdır.
- Durum `odendi` yapıldığında ödeme tarihi verilmemişse bugün yazılır. Durum `bekliyor` veya `iptal` yapıldığında ödeme tarihi ve dekont numarası silinir.
- Ödenmiş fatura silinemez; gerekiyorsa iptal edilir.
- Listenin `meta.summary` alanı, filtreye uyan faturaların durum ve para birimine göre toplamını verir. Vadesi geçmiş ödenmemiş faturalar `gecikmis` başlığında ayrıca toplanır; farklı para birimleri birbirine eklenmez.

### e-Fatura dosyası aktarımı

```
Fatura No;Müşteri No;Fatura Tarihi;Vade Tarihi;Tutar;Para Birimi;Durum;Ödeme Tarihi;Dekont No
PRA2026000000101;PRA-00001;01.12.2026;31.12.2026;45.250,50;TL;Bekliyor;;
```

- Zorunlu sütunlar şunlardır: fatura no, müşteri no, fatura tarihi ve tutar. Sütun adlarının diğer yazımları `server/src/modules/imports/invoiceFormat.js` dosyasında listelenmiştir.
- Tutar `45.250,50`, `45,250.50` veya `45250.5` biçiminde yazılabilir.
- Müşteri, müşteri aktarımındaki numarasıyla (`source_id`) bulunur. Eşleşmeyen satır reddedilir; bu nedenle önce müşteri listesi aktarılmalıdır.
- Fatura numarasıyla eşleştirme yapılır: kayıtlıysa güncellenir, değilse eklenir. Aynı dosya tekrar yüklendiğinde fatura çoğalmaz.

## Testler

| Dosya | Kapsam |
|---|---|
| `server/tests/internalTickets.test.js` | Oluşturma, atanabilir kişiler, 400/401/403/404, kapanış zamanı, yorumlar, sıralama ve filtreler |
| `server/tests/hosting.test.js` | Rol kontrolü, tarih sırası, durum sayaçları (30 gün sınırı), yenileme |
| `server/tests/surveys.test.js` | Puan doğrulaması, bilet-müşteri eşleşmesi, özet, İstanbul günü sınırı, silme yetkisi |
| `server/tests/invoices.test.js` | Rol kontrolü, 409, ödeme bilgisinin durumla tutarlılığı, vadesi geçmiş, toplamlar, CSV aktarımı |
| `server/tests/lifecycle.test.js` | Beş aşama kuralı, sayaçlar, "benim müşterilerim", teklif onayında aşama değişimi |

Testlerin işe yaradığı mutasyon denemesiyle doğrulanmıştır. Kodda 10 kural tek tek bozulmuş ve her birinde en az bir test başarısız olmuştur. Bozulan kurallar şunlardır: yetki kontrolleri, 30 gün sınırı, dekontun silinmesi, ödenmiş faturanın silinmemesi, Türkçe tutar biçimi, fatura aktarımının teknik ekipten gizlenmesi ve iki MYD kuralı.
