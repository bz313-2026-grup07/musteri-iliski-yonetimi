# Bireysel Katkı Tablosu

**Veri tarihi:** 20.12.2026
**Kaynak:** Depodaki git geçmişi (tüm dallar) ve GitHub kayıtları (PR, inceleme, issue)

Bu tablo, depoda kaydı bulunan katkıları gösterir. Analiz raporları, müşteri görüşmeleri, toplantı notları ve sunum hazırlığı gibi depo dışında yapılan işler git kayıtlarına yansımaz. Bu işler Bölüm 4'te ekip tarafından doldurulacaktır.

## 1. Commit ve PR özeti

| Ekip üyesi | GitHub hesabı | Commit (birleştirme hariç) | Açtığı PR | Birleşen PR | Birleşen PR'lardaki satır (+/−) | İncelediği PR |
|---|---|---:|---:|---:|---|---:|
| İsmail Mert Gökdemir | mertgokdemir0729-del | 24 | 21 | 18 | +23.612 / −1.105 | 4 |
| Yaren Öztürk | yarenozturk | 5 | 5 | 4 | +1.606 / −18 | 8 |
| Kübra Şimşek | kubrasimsek10 | 0 | 0 | 0 | — | 0 |
| Metehan Kundakçı | Metehan-Kundakci | 0 | 0 | 0 | — | 0 |
| Mustafa Ali Karabulut | hzmustafaali | 0 | 0 | 0 | — | 0 |
| Muhammed Kemal Çetinkaya | muhammedkemalc | 0 | 0 | 0 | — | 0 |
| Mahmut Esat Damlıyurt | Esat60 | 0 | 0 | 0 | — | 0 |
| Abdullah Rıhtım | — | 0 | 0 | 0 | — | 0 |
| Turgay Alp Çamurlu | — | 0 | 0 | 0 | — | 0 |
| Zeynep Yahyalı | — | 0 | 0 | 0 | — | 0 |

Notlar:
- Satır sayıları birleşen PR'lardan alınmıştır. İskelet PR'ı (#8, +11.328 satır) paket kilit dosyalarını ve demo verisini de içerdiği için toplamı büyütür.
- "İncelediği PR", inceleme (onay veya yorum) bıraktığı farklı PR sayısıdır.
- GitHub hesabı belirtilmeyen üyelerin depoya bağlı bir hesabı bulunamamıştır.

## 2. Üye bazında depo kayıtları

### İsmail Mert Gökdemir
- **Issue'lar:** #12 güvenlik incelemesi, #15 bilet mesajları ve ekler, #17 bilet detay sayfası, #19 görüşme notları, #20 teklifler, #21 çağrı CSV aktarımı, #22 müşteri toplu aktarımı
- **Diğer PR'lar:**
  - Proje iskeleti, CI ve arayüz tasarımı (#8, #27)
  - Bilet API'si (#28)
  - Bildirimler (#42)
  - Ön sürüm modülleri (#43)
  - Test kapsamının genişletilmesi
- **İnceleme:** #36, #37, #40, #41
- **Proje yönetimi:** 18 issue'nun kullanıcı hikâyesi ve kabul ölçütleriyle yazılması, kilometre taşlarının ve etiketlerin düzenlenmesi

### Yaren Öztürk
- **Issue'lar:**
  - #16 bilet listesi sayfası (PR #36)
  - #23 günlük analiz paneli testleri (PR #37)
  - #18 kullanıcı yönetimi sayfası (PR #40)
  - #24 performans testi (PR #41)
- **Birleşmeyen PR:** #38 veritabanı incelemesi (#13). Kapatıldığı için içeriği ana dala girmemiştir.
- **İnceleme:** 8 PR'da onay (#27, #28, #31, #32, #33, #34, #35, #39)

### Kübra Şimşek
- **Issue kayıtları:**
  - #18 kullanıcı yönetimi (atanan; durum yorumu)
  - #25 erişilebilirlik kontrolü (dört akışın klavye ve yakınlaştırma sonuç tablosu, yorum olarak)
  - #9 Prasoft e-postası (atanan, açık)

### Metehan Kundakçı
- **Issue kayıtları:** #11 Postman koleksiyonu (açık), #24 performans testi (ortak atama)

### Mustafa Ali Karabulut, Muhammed Kemal Çetinkaya
- Issue atama kayıtları vardır: #23 ve #13. Depoya kod veya belge katkısı kaydı yoktur.

### Mahmut Esat Damlıyurt, Abdullah Rıhtım, Turgay Alp Çamurlu, Zeynep Yahyalı
- Depoda kayıtlı etkinlik bulunmamaktadır.

## 3. Açık kalan işler

| Issue | Konu | Atanan |
|---|---|---|
| #9 | Prasoft'a açık konular e-postası (örnek CSV dosyaları, e-Fatura platformu) | Kübra Şimşek |
| #10 | Herkesin projeyi kendi bilgisayarında çalıştırması | Atanmamış |
| #11 | Postman koleksiyonu | Yaren Öztürk, Metehan Kundakçı |
| #13 | Veritabanı incelemesi (issue kapalı, içerik ana dalda yok) | Yaren Öztürk |
| #26 | Kullanım kılavuzu | Atanmamış |

## 4. Depo dışı katkılar (ekip tarafından doldurulacak)

| Ekip üyesi | Analiz ve tasarım | Müşteri görüşmeleri | Raporlar ve belgeler | Sunum | Diğer |
|---|---|---|---|---|---|
| İsmail Mert Gökdemir | | | | | |
| Kübra Şimşek | | | | | |
| Yaren Öztürk | | | | | |
| Abdullah Rıhtım | | | | | |
| Mustafa Ali Karabulut | | | | | |
| Mahmut Esat Damlıyurt | | | | | |
| Muhammed Kemal Çetinkaya | | | | | |
| Metehan Kundakçı | | | | | |
| Turgay Alp Çamurlu | | | | | |
| Zeynep Yahyalı | | | | | |

Kayıtlar her an yeniden üretilebilir: `git shortlog -sn --all --no-merges` commit sayılarını, GitHub'daki "Insights → Contributors" sayfası varsayılan daldaki katkıları gösterir.
