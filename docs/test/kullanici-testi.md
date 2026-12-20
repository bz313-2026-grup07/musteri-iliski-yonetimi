# PRACRM Kullanıcı Testi: Bulgular ve Yapılan Düzeltmeler

**Tarih:** 20.12.2026
**Sürüm:** İlk sürüm (KT3) ve ön sürüm modülleri

Bu belge iki bölümden oluşur. Birinci bölüm, ekibin kullanıcı gözüyle yaptığı denemelerin bulgularını ve bu bulgular üzerine yapılan düzeltmeleri anlatır. İkinci bölüm, gerçek kullanıcılarla (Prasoft çalışanları veya projeyi bilmeyen katılımcılar) yapılacak oturumların yöntemini ve sonuç tablosunu içerir.

## 1. Yöntem

| Deneme | Kim yaptı | Nasıl |
|---|---|---|
| Rol bazlı senaryolar | Ekip | Satış, teknik destek ve yönetim hesaplarıyla günlük işler baştan sona uygulandı: görüşme notu ekleme, teklif hazırlama ve sunma, bilet açma ve kapatma, veri aktarımı, kullanıcı ekleme |
| Erişilebilirlik kontrolü (#25) | Ekip | Dört temel akış yalnızca klavyeyle ve %200 yakınlaştırmayla denendi |
| Klavye ve yakınlaştırma tekrarı | Ekip | Bilet oluşturma formu eklendikten sonra (#36) dört akış 1280×800 ekranın %200 yakınlaştırılmış karşılığı olan 640 px genişlikte yeniden denendi |
| Telefon genişliği | Otomatik (uçtan uca test) | Sayfalar 320 ve 390 px genişlikte yatay kaydırma açısından denendi |

Ekibin yaptığı denemeler gerçek kullanıcı testinin yerini tutmaz: ekip üyeleri arayüzü tasarlayanlardır ve hangi düğmenin nerede olduğunu bilir. Bu nedenle 2. bölümdeki oturumlar ayrıca yapılacaktır.

## 2. Klavye ve %200 yakınlaştırma denemesi (20.12.2026)

| Akış | Sonuç | Not |
|---|---|---|
| Giriş | Geçti | E-posta, parola ve giriş düğmesine Tab ile ulaşılıyor |
| Müşteri arama | Geçti | Arama kutusu ve sonuç bağlantıları klavyeyle kullanılabiliyor |
| Görüşme notu ekleme | Geçti | Form alanları etiketli, kaydetme sonrası not zaman çizelgesinde görünüyor |
| Bilet oluşturma | Geçti, bulgu var | Bilet oluşturuldu; müşteri seçiminde K-1 bulgusu görüldü |

Dört akışın hiçbirinde 640 px genişlikte yatay kaydırma oluşmamıştır.

#25 kapsamında 14.12.2026'da doldurulan tabloda "Bilet oluşturma" satırı geçti olarak işaretlenmişti. Ancak bilet oluşturma formu o tarihte arayüzde bulunmuyordu; form 19.12.2026'da eklendi (#36). Bu satır yukarıdaki tekrar denemesiyle doğrulanmıştır.

## 3. Bulgular ve yapılan düzeltmeler

| No | Bulgu | Etki | Düzeltme | Test |
|---|---|---|---|---|
| K-1 | Müşteri seçicide arama kutusundayken Enter'a basmak müşteriyi seçmiyor, bütün formu gönderiyordu; ok tuşları sonuçlar arasında gezinmiyordu | Klavye kullanan kişi "Müşteri seçilmeli" hatasıyla karşılaşıyor, sonuçlara yalnızca Tab ile ulaşabiliyordu | Arama kutusunda Enter formu göndermez: tek sonuç varsa onu seçer, birden çok sonuç varsa ilk sonuca geçer. Aşağı ve yukarı ok sonuçlar arasında gezdirir | `client/src/utils/pickerKeys.test.js` (10 durum), tarayıcıda elle doğrulandı |
| K-2 | Kullanıcı yönetimi sayfasında dahili numara alanı yoktu | Bu sayfadan eklenen temsilcinin çağrıları, çağrı aktarımında hiçbir temsilciyle eşleşmiyordu | Yeni kullanıcı formuna ve kullanıcı tablosuna "Dahili no" alanı eklendi. Aynı numara veya e-posta ikinci kullanıcıya verilmek istenirse hata ilgili alanın altında gösterilir | `server/tests/users.test.js` (2 yeni test) |
| K-3 | Geçersiz e-posta girildiğinde hata mesajı İngilizce çıkıyordu ("Invalid email address") | Arayüz dili tutarsızdı | Mesaj Türkçeleştirildi: "Geçerli bir e-posta adresi girilmeli" | `server/tests/users.test.js` |
| K-4 | Menüde "yakında" etiketli beş bölüm boş sayfa açıyordu | Kullanıcı uygulamanın bitmemiş olduğu izlenimine kapılıyordu | Bölümler ön sürüm olarak hazırlandı; kapsamları kabul toplantısında Prasoft ile netleştirilecek (`musteri-kabul-formu.md`, E-1–E-5) | `lifecycle`, `surveys`, `internalTickets`, `hosting`, `invoices` test dosyaları |

Test sırasında bulunan diğer arayüz hataları (alan hatasının yanlış yerde görünmesi, telefon genişliğinde taşmalar, ortak ağda giriş sınırı) `test-raporu.md` Bölüm 7'de H-2–H-5 olarak yer alır.

## 4. Gerçek kullanıcılarla yapılacak oturumlar

**Katılımcılar:** 3–5 kişi. Mümkünse Prasoft'tan bir satış temsilcisi ve bir teknik destek çalışanı; değilse projeyi daha önce görmemiş öğrenciler.
**Süre:** Kişi başı 20 dakika.
**Ortam:** Demo verisiyle kurulmuş uygulama. Katılımcıya yalnızca rolü ve görev söylenir, ekran gösterilmez.
**Yöntem:** Sesli düşünme. Katılımcı ne yaptığını ve ne beklediğini yüksek sesle söyler. Gözlemci yardım etmez, yalnızca not alır. Katılımcı 3 dakika içinde ilerleyemezse görev "yardımla tamamlandı" sayılır.

### Görevler

| No | Rol | Görev | Başarı ölçütü |
|---|---|---|---|
| G-1 | Satış | "Derya Yıldız ile bugün telefonda görüştünüz; üç gün sonra tekrar arayacaksınız. Bunu sisteme kaydedin." | Not, doğru müşteride ve takip tarihiyle kaydedildi |
| G-2 | Satış | "Aynı müşteriye 12.500 TL'lik bir bakım teklifi hazırlayıp müşteriye sunun." | Teklif "Sunuldu" durumunda |
| G-3 | Satış | "Bugün geri aramanız gereken müşterileri bulun." | Bildirimler sayfasına ulaşıldı |
| G-4 | Teknik | "Bir müşteri, e-Fatura aktarımının çalışmadığını bildirdi. Talebi kaydedip kendinize atayın." | Bilet doğru müşteride açıldı ve atandı |
| G-5 | Teknik | "Açtığınız talebe çözümü yazıp kapatın." | Bilet "Tamamlandı" durumunda |
| G-6 | Yönetim | "Yeni bir satış temsilcisi işe başladı, dahili numarası 105. Hesabını açın." | Kullanıcı doğru rol ve dahili numarayla oluşturuldu |

### Ölçülecekler

- Görevin tamamlanıp tamamlanmadığı (tamamlandı / yardımla / tamamlanamadı)
- Süre (saniye)
- Hata sayısı (yanlış sayfaya gitme, geri dönme, hata mesajı alma)
- Oturum sonunda 1–5 arası kolaylık puanı ve "en çok zorlandığınız yer neresiydi?" sorusunun cevabı

### Sonuç tablosu

| Katılımcı | Rol | Görev | Sonuç | Süre (sn) | Hata | Gözlem |
|---|---|---|---|---:|---:|---|
| | | | | | | |
| | | | | | | |
| | | | | | | |

### Bulgular ve düzeltmeler (oturumlardan sonra doldurulacak)

| No | Bulgu | Kaç katılımcıda görüldü | Önem | Düzeltme | Issue / PR |
|---|---|---|---|---|---|
| | | | | | |
