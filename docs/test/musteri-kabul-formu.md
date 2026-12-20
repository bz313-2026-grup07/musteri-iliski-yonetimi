# PRACRM Müşteri Kabul Formu

**Müşteri:** Prasoft Yazılım
**Sürüm:** İlk sürüm (KT3)
**Kabul toplantısı tarihi:** ....../....../2027
**Ortam:** Demo sunucusu, yapay demo verisi (gerçek müşteri verisi kullanılmaz)

Bu form, görüşme tutanağında ilk sürüm için kararlaştırılan gereksinimlerin müşteri tarafından denenip onaylanması için hazırlanmıştır. Her satırdaki adımlar Prasoft temsilcisi tarafından uygulanır; sonuç ve varsa not ilgili sütuna yazılır.

**Sonuç sütunu:** K = Kabul, KŞ = Koşullu kabul (nota yazılan düzeltmeyle), R = Ret

## 1. İlk sürüm gereksinimleri

| No | Gereksinim | Kabul ölçütü | Denenecek adımlar | Ekip ön kontrolü | Sonuç | Not |
|---|---|---|---|---|---|---|
| K-1 | Müşteri görüşmelerinin ve notlarının takibi | Satış temsilcisi müşteri kartına görüşme notu ve takip tarihi ekleyebilir; takip tarihi geldiğinde Bildirimler sayfasında görünür | Satış hesabıyla giriş → Müşteriler → bir müşteri → Görüşme notu ekle → takip tarihini bugün seç → Bildirimler | Geçti (`interactions.test.js`, `notifications.test.js`) | | |
| K-2 | Müşteri taleplerinin görüntülenmesi ve yanıtlanması | Talep bilet olarak açılır; teknik destek yanıt yazar, dosya ekler, sorumlu atar ve bileti tamamlar | Satış: Ticket Listesi → Yeni Bilet. Teknik: bileti aç → yanıt yaz → durumu Tamamlandı yap | Geçti (`e2e/bilet-akisi.spec.js`) | | |
| K-3 | Satış teklifi oluşturma | Teklif hazırlanır, müşteriye sunulur, onaylanır veya reddedilir; sunulan teklif değiştirilemez | Satış: Teklif Listesi → Yeni teklif → kaydet → Müşteriye sunuldu → Düzenle düğmesinin kalktığını gör | Geçti (`e2e/teklif-akisi.spec.js`) | | |
| K-4 | Çağrı kayıtlarının sisteme alınması | Santral CSV dosyası yüklenir; aynı dosya ikinci kez yüklendiğinde çağrılar çoğalmaz; hatalı satırlar gerekçesiyle listelenir | Teknik: Veri Aktarımı → Çağrı kayıtları → Prasoft'un örnek dosyası → Aktar → aynı dosyayı tekrar yükle | Geçti (örnek biçimle); **Prasoft'un gerçek dosyasıyla denenecek** | | |
| K-5 | Eski sistemdeki müşterilerin aktarımı | 16.000 müşterilik dosya aktarılır; tekrar yüklemede müşteri sayısı değişmez, değişen bilgiler güncellenir | Teknik: Veri Aktarımı → Müşteri listesi → dosya → Aktar | Geçti (16.000 kayıt 0,82 sn); **gerçek dosyayla denenecek** | | |
| K-6 | Günlük çağrı ve bilet özeti | Günün Analizi paneli seçilen günün çağrı ve bilet sayılarını İstanbul saatine göre gösterir | Yönetim: Günün Analizi → dünü seç → sayıları santral raporuyla karşılaştır | Geçti (`dashboard.test.js`) | | |
| K-7 | Rol bazlı yetki | Satış veri aktaramaz ve kullanıcı yönetemez; teknik teklif hazırlayamaz; yetkisiz sayfa adresi yazılsa da açılmaz | Her rolle giriş → menüyü incele → yetkisiz sayfanın adresini yaz | Geçti (`e2e/yetki-ve-gorunum.spec.js`, tüm uç noktalarda 403 testleri) | | |
| K-8 | Kişisel verilerin korunması (KVKK) | Ek indirme ve kayıt değişiklikleri denetim kaydına yazılır; uygulama kayıtlarında kişisel veri bulunmaz | Yönetim: bir bilet ekini indir → denetim kaydını iste | Geçti (`messages.test.js`, `logging.test.js`) | | |
| K-9 | Yanıt süresi | 16.000 müşteri ve 50.000 çağrıyla arama, müşteri kartı ve bilet listesi 3 saniyenin altında açılır | Müşteri listesinde ara, bir müşteri kartı aç, Ticket Listesi'ni aç | Geçti (müşteri arama p99: 207 ms) | | |
| K-10 | Telefon ve tablette kullanım | Sayfalar 320 px genişlikten itibaren yatay kaydırma olmadan kullanılabilir | Telefondan giriş yap → Müşteriler, Teklifler, Biletler | Geçti (`e2e/yetki-ve-gorunum.spec.js`) | | |

## 2. Ön sürüm modülleri (kapsamı Prasoft ile netleştirilecek)

Bu bölümler ilk sürüm gereksinimlerinde yer almaz; ön sürüm olarak hazırlanmıştır. Kabul toplantısında her biri için **"devam edilsin / kaldırılsın / değiştirilsin"** kararı alınır.

| No | Modül | Prasoft'a sorulacak | Karar | Not |
|---|---|---|---|---|
| E-1 | MYD (Müşteri Yaşam Döngüsü) | "MYD" kısaltmasıyla kastedilen bu aşama takibi mi? | | |
| E-2 | Müşteri Anketleri | Memnuniyet puanı 1–5 ölçeği uygun mu? | | |
| E-3 | Şirket İçi Ticket | Çalışan talepleri bu sistemde mi tutulmalı? | | |
| E-4 | Hosting Takibi | Yenileme uyarısı 30 gün önceden yeterli mi? | | |
| E-5 | Dekont / Fatura | Hangi e-Fatura platformu kullanılıyor, dosya biçimi nedir? | | |

## 3. Açık konular ve düzeltme listesi

| No | Konu | Sorumlu | Hedef tarih |
|---|---|---|---|
| | | | |
| | | | |

## 4. Onay

Yukarıdaki gereksinimler denenmiş ve sonuç sütununda belirtildiği şekilde değerlendirilmiştir.

| | Prasoft Yazılım | Proje ekibi (Grup 07) |
|---|---|---|
| Ad Soyad | | |
| Unvan | | |
| Tarih | | |
| İmza | | |
