# Proje Değerlendirmesi

**Tarih:** 20.12.2026
**Dönem:** 6 Ekim – 20 Aralık 2026 (ilk commit'ten bu belgeye kadar)

Bu belgede, PRACRM'in geliştirilmesi sürecinde iyi giden uygulamalar, karşılaşılan güçlükler ve projeye yeniden başlansaydı farklı yapılacak olanlar değerlendirilmektedir.

## 1. Sayısal özet

| Gösterge | Değer |
|---|---|
| Tamamlanan issue | 18 issue'dan 14'ü (2'si yeniden ele alınmalı, bkz. 3.4) |
| Birleşen PR | 22 |
| Otomatik test | 462 (birim, entegrasyon, uçtan uca) |
| Sunucu satır kapsamı | %99,3 |
| Mutasyon testi | 16 mutasyonun 16'sı yakalandı |
| Test ve kullanıcı denemelerinde bulunup düzeltilen hata | 5 + 3 |
| Müşteri arama yanıt süresi (16.000 müşteri, p99) | 207 ms (hedef: 3 sn) |
| İlk sürüm gereksinimleri | 10 kabul ölçütünün 10'u ekip ön kontrolünden geçti |

## 2. Ne iyi gitti?

**2.1 Ortak modül yapısı.** Her sunucu modülü aynı üç dosyaya ayrıldı: `routes` (adres ve yetki), `schemas` (veri kuralları) ve `service` (iş mantığı ve veritabanı). Referans modül (müşteriler) ilk haftada yazıldığı için sonraki modüller aynı kalıpla hızlı eklendi. Bir modülü okuyan, diğerlerini de okuyabildi.

**2.2 Yetkinin sunucuda denetlenmesi.** Rol kontrolü yalnızca menüde değil her uç noktada yapıldı. Yetkisiz bir istek arayüz atlatılsa bile 403 ile reddedilmektedir. Bu davranış her uç nokta için ayrı testle korunmaktadır.

**2.3 Sürekli entegrasyon.** Her PR'da testler, kod denetimi ve derleme otomatik çalıştı. Ana dala yalnızca kontrolleri geçen ve en az bir ekip üyesinin onayladığı değişiklikler girebildi. Bu sayede ana dal dönem boyunca hiç kırılmadı.

**2.4 Testlerin etkinliğinin ölçülmesi.** Kod kapsamının yüksek olması tek başına yeterli görülmedi. Kod 16 yerden bilerek bozuldu ve testlerin her birini yakaladığı doğrulandı. Sınır durumu çözümlemesi (en küçük değerin altı, kendisi, üstü) tarih, tutar ve metin uzunluğu kurallarına sistematik olarak uygulandı.

**2.5 Testlerin gerçek hata bulması.** Testler, kullanıcıya ulaşabilecek beş hatayı ortaya çıkardı. Örneğin takvimde olmayan bir tarih sunucu hatasına yol açıyordu; ofiste aynı ağı kullanan çalışanlar da doğru parolayla giriş yapamıyordu. Her düzeltme bir regresyon testiyle birlikte eklendi.

**2.6 Kişisel verilere dikkat.** Kritik işlemler denetim kaydına yazıldı. Uygulama kayıtlarından parola, token, e-posta ve arama metinleri çıkarıldı. Bir güvenlik incelemesi yapıldı ve bulguları risk düzeyleriyle raporlandı (`guvenlik-inceleme.md`).

## 3. Karşılaşılan güçlükler

**3.1 Müşteri verisinin gecikmesi.** Çağrı ve müşteri aktarımı için Prasoft'un gerçek dosya biçimleri gelmeden geliştirme yapılması gerekti. Yaygın bir biçim varsayıldı ve sütun eşlemesi tek bir yerde tutuldu. Ancak bu iki gereksinim hâlâ gerçek dosyayla doğrulanmayı beklemektedir (#9).

**3.2 İş yükünün dağılımı.** Kod ve PR katkıları birkaç üyede yoğunlaştı (`bireysel-katki.md`). Bazı görevler teslim tarihlerine yakın yeniden dağıtılmak zorunda kalındı. Bu durum teslim tarihlerine yakın dönemlerde iş yükünü artırdı.

**3.3 İnceleme derinliği.** Birleştirme kuralı onay şartı koysa da onayların bir kısmı yorumsuz ve PR açıldıktan kısa süre sonra verildi. Kodu okuyup yerelde çalıştıran incelemeler (ör. #36'da alan hatasının yanlış yerde göründüğünün bulunması) daha az sayıda kaldı.

**3.4 Kodu birleşmeden kapanan görevler.** İki görev, içeriği ana dala girmeden kapatıldı: #13'ün PR'ı birleşmeden kapandı; #25'in sonuç tablosunda o tarihte arayüzde bulunmayan bir akış "geçti" olarak işaretlendi. İkisi de sonradan fark edilip düzeltildi. Görev panosunun tek başına güvenilir bir ilerleme göstergesi olmadığı görüldü.

**3.5 Kapsam kararları.** Menüde "yakında" olarak duran beş bölüm ilk sürüm gereksinimlerinde yer almıyordu. Bu bölümler ön sürüm olarak hazırlandı ve kapsamları kabul toplantısında Prasoft'a sorulmak üzere ayrı bir listeye alındı (`test/musteri-kabul-formu.md`, E-1–E-5). Gereksinimi netleşmemiş işe zaman ayrılması bir risk olarak kaydedildi.

## 4. Neyi değiştirirdik?

| Konu | Bu projede | Yeniden başlasaydık |
|---|---|---|
| Test yazma sırası | Testler çoğunlukla koddan sonra yazıldı, etkinlikleri mutasyon testiyle sonradan doğrulandı | İş kurallarında önce başarısız test yazılırdı (test odaklı geliştirme); dönem sonundaki hata düzeltmelerinde bu yöntem uygulandı ve iyi sonuç verdi |
| Müşteriden örnek veri | Dosya biçimleri dönem sonuna kadar gelmedi | Örnek dosyalar ilk müşteri görüşmesinde, gereksinim listesinin parçası olarak istenirdi |
| Kullanıcı testi | Dönem sonunda, ekip içinde yapıldı | Her kilometre taşının sonunda, arayüzü tasarlamamış birkaç kişiyle kısa oturumlar yapılırdı |
| Kod incelemesi | Onay şartı vardı, içerik şartı yoktu | PR şablonuna "yerelde çalıştırdım, şunu denedim" maddesi eklenir, yorumsuz onay kabul edilmezdi |
| Görev kapatma | Issue elle veya panodan kapatılabiliyordu | Issue'lar yalnızca "Closes #n" içeren PR birleşince kapanırdı |
| İş dağılımı | Görevler kilometre taşı başında dağıtıldı | Haftalık kısa durum toplantısıyla takılan görev erken fark edilir, eşleşmeli çalışmayla paylaşılırdı |
| Kapsam | Ön sürüm modülleri gereksinim netleşmeden yazıldı | Önce müşteriyle kapsam netleştirilir, sonra geliştirmeye geçilirdi |

## 5. Sonraki sürüm için öneriler

1. K-4 ve K-5'in Prasoft'un gerçek dosyalarıyla doğrulanması ve sütun eşlemesinin güncellenmesi.
2. Gerçek kullanıcılarla kullanılabilirlik oturumları (`test/kullanici-testi.md`, Bölüm 4).
3. Güvenlik incelemesindeki iki orta düzey bulgunun giderilmesi: üretimde varsayılan gizli anahtarlarla sunucunun başlamaması, aktarım hatalarındaki kişisel verilere saklama süresi uygulanması.
4. Ön sürüm modülleri için kabul toplantısında alınacak "devam / kaldır / değiştir" kararının uygulanması.
5. Bilete yazılan yanıtın müşteriye e-posta olarak gönderilmesi (ilk sürümde kapsam dışı bırakıldı).
