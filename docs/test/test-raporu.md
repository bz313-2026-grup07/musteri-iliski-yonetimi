# PRACRM Test Raporu

**Tarih:** 20.12.2026
**Kapsam:** Sunucu (API), arayüz ve uçtan uca kullanıcı akışları

Bu rapor, projede uygulanan test düzeylerini, sınır durumu çözümlemesini, kapsam ölçümünü, mutasyon testi sonuçlarını, test sırasında bulunan hataları ve performans ölçümlerini özetler.

## 1. Özet

| Gösterge | Değer |
|---|---|
| Sunucu birim testi | 184 (`server/tests/unit/`) |
| Sunucu entegrasyon testi | 209 (`server/tests/*.test.js`, gerçek PostgreSQL) |
| Arayüz birim testi | 62 (`client/src/**/*.test.js`, Vitest) |
| Uçtan uca (sistem) testi | 7 (`e2e/tests/`, Playwright) |
| **Toplam** | **462** |
| Satır kapsamı (sunucu) | %99,3 |
| Dal kapsamı (sunucu) | %87,8 |
| Mutasyon testi | 16 mutasyonun 16'sı yakalandı |
| Test sırasında bulunan ve düzeltilen hata | 5 (bkz. Bölüm 7) |
| Kullanıcı testi bulgusu ve düzeltmesi | 2 (bkz. `kullanici-testi.md`) |

Tüm testler her birleştirme isteğinde (PR) GitHub Actions üzerinde otomatik çalışır: sunucu testleri kapsam ölçümüyle, arayüz testleri derlemeden önce, uçtan uca testler ayrı bir işte gerçek veritabanı ve tarayıcıyla.

## 2. Test düzeyleri ve test piramidi

| Düzey | Sorduğu soru | Projedeki karşılığı | Sayı |
|---|---|---|---:|
| Birim | Tek bir iş kuralı doğru mu? | Teklif durum geçişleri, alan doğrulama şemaları, tutar ve tarih ayrıştırma, rol kontrolü, menü süzme, biçimlendirme, müşteri seçicide klavye | 246 |
| Entegrasyon | Parçalar birlikte doğru çalışıyor mu? | Her uç nokta için başarılı istek, 400, 401, 403, 404; veritabanına yazılan kayıt ve denetim kaydı | 209 |
| Sistem (uçtan uca) | Ekrandan başlayan akış tamamlanıyor mu? | Teklif hazırlama ve sunma, bilet açma ve kapatma, rol bazlı erişim, telefon genişliğinde görünüm | 7 |
| Kabul | Müşterinin işi kararlaştırılan ölçütlerle karşılanıyor mu? | Issue'lardaki kabul ölçütleri ve `musteri-kabul-formu.md` (bkz. Bölüm 11) | 10 ölçüt |

```
            ▲ uçtan uca: 7        yavaş, kritik akışlar
           ▲▲▲ entegrasyon: 209   uç noktalar ve veritabanı
        ▲▲▲▲▲▲▲ birim: 246        hızlı, iş kuralları ve sınırlar
```

İş kuralları birim testleriyle, uç noktalar entegrasyon testleriyle, yalnızca en kritik akışlar uçtan uca testlerle sınanır. Sunucu birim testleri yaklaşık 1 saniyede, entegrasyon testleri yaklaşık 15 saniyede, uçtan uca testler yaklaşık 30 saniyede çalışır.

Çalıştırma komutları:

| Komut | Klasör | Ne yapar |
|---|---|---|
| `npm run test:unit` | `server` | Yalnızca birim testleri (veritabanı gerekmez) |
| `npm test` | `server` | Birim ve entegrasyon testleri (`pracrm_test` veritabanı) |
| `npm run test:coverage` | `server` | Testler ve kapsam tablosu |
| `npm test` | `client` | Arayüz birim testleri |
| `npm test` | `e2e` | Uçtan uca testler; API ve arayüzü kendisi başlatır |

## 3. Sınır durumu çözümlemesi

Her kritik kural için sınırın altı, kendisi ve üstü sınanmıştır. Aşağıda örnek tablolar verilmiştir; tamamı ilgili test dosyalarındadır.

### 3.1 Teklif başlığı (en az 3, en fazla 200 karakter)

| Girdi | Beklenen | Gerekçe |
|---|---|---|
| `""`, `"ab"` | Ret | Sınırın altı |
| `"   ab   "` | Ret | Boşluklar kırpıldıktan sonra 2 karakter kalır |
| `"abc"`, `"Çığ"`, `"🙂🙂🙂"` | Kabul | Sınırın kendisi; Türkçe karakter ve emoji |
| 200 karakter | Kabul | Üst sınır |
| 201 karakter | Ret | Üst sınırın üstü |

### 3.2 Tutar

| Girdi | Beklenen | Gerekçe |
|---|---|---|
| -0,01 | Ret | Negatif |
| 0 ve 0,01 | Kabul | Alt sınır |
| 1,005 | Ret | Kuruştan küçük basamak |
| 999.999.999.999,99 | Kabul | Veritabanı sütununun üst sınırı |
| 1.000.000.000.000,00 | Ret | Üst sınırın üstü |

### 3.3 Takip tarihi (görüşme tarihinden önce olamaz)

| Takip tarihi (görüşme 09:30:00.000 UTC) | Beklenen |
|---|---|
| 09:29:59.999 UTC (1 ms önce) | Ret |
| 09:30:00.000 UTC (aynı an) | Kabul |
| 12:30:00 +03:00 (aynı an, İstanbul saatiyle) | Kabul |
| 12:29:00 +03:00 (İstanbul saatiyle 1 dakika önce) | Ret |
| 09:30:00.001 UTC (1 ms sonra) | Kabul |

### 3.4 Tarih ve saat

| Kural | Sınanan değerler |
|---|---|
| Takvim tarihi | 28 Şubat, 29 Şubat 2026 (ret), 29 Şubat 2028 (artık yıl), 2100-02-29 (ret), ay sonları 30/31, ay 00 ve 13 |
| Gün sınırı (İstanbul) | 23:50 ve 00:30 kayıtlarının hangi güne sayıldığı (panel ve bildirimler) |
| Teklif yanıt bekleme | 6 gün (listelenmez) ve tam 7 gün (listelenir) |
| Hosting yenileme | Bitişe 30 gün kalan (uyarı) ve 31 gün kalan (uyarı yok) |

### 3.5 Yetki

Rol kontrolü 3 rol × 4 izin türü için tek tek sınanmıştır (`tests/unit/requireRole.test.js`). Ayrıca her uç noktada oturumsuz (401) ve yanlış rol (403) istekleri entegrasyon testleriyle doğrulanır.

### 3.6 Eş zamanlılık ve tekrar

Aynı CSV dosyasının iki kez yüklenmesi (çağrı, müşteri ve fatura aktarımı) kayıt sayısını değiştirmez. Aynı fatura numarasının iki kez girilmesi 409 ile reddedilir.

## 4. Kod kapsamı

`npm run test:coverage` çıktısı (sunucu):

| Ölçüt | Değer |
|---|---|
| Satır | %99,32 (1769 / 1781) |
| Deyim | %97,03 (1995 / 2056) |
| Fonksiyon | %98,92 (367 / 371) |
| Dal | %87,47 (747 / 854) |

Kapsam bir **hedef** olarak değil, **gösterge** olarak kullanılmıştır. Bir satırın çalıştırılmış olması, sonucunun doğru kontrol edildiği anlamına gelmez. Bu nedenle testlerin gücü ayrıca mutasyon testiyle ölçülmüştür (Bölüm 5). Dal kapsamının en düşük olduğu yer, sürekli aktarım API'sindeki seçimli alanlardır (`modules/integrations`).

## 5. Mutasyon testi

Kod bilerek bozulmuş ve ilgili testlerin başarısız olup olmadığına bakılmıştır. Bozulmayı yakalamayan test, sınadığını iddia ettiği davranışı aslında kontrol etmiyor demektir.

| No | Kodda yapılan bozulma | Yakalayan test | Sonuç |
|---|---|---|---|
| M1 | Teklif tarihi yalnızca biçimle denetlenir | `regression.test.js` | Yakalandı |
| M2 | 403 yetki reddi kayda yazılmaz | `logging.test.js` | Yakalandı |
| M3 | Kayda sorgu dizesi (arama metni) girer | `logging.test.js` | Yakalandı |
| M4 | Reddedilen teklif onaylanabilir | `unit/offerRules.test.js` | Yakalandı |
| M5 | Yönetim rolünün ayrıcalığı kaldırılır | `unit/requireRole.test.js` | Yakalandı |
| M6 | Takip tarihi görüşmeyle aynı an olamaz | `unit/interactionRules.test.js` | Yakalandı |
| M7 | Tutarda binlik ayracı kuralı kaldırılır | `unit/invoiceFormat.test.js` | Yakalandı |
| M8 | Başlık alt sınırı 3'ten 2'ye iner | `unit/offerRules.test.js` | Yakalandı |
| M9 | Veritabanı tarih hatası 500'e döner | `logging.test.js` | Yakalandı |
| M10 | Arayüz alan adını `path` içinde arar | `client: fieldErrors.test.js` | Yakalandı |
| M11 | Arayüzde yönetim ayrıcalığı kaldırılır | `client: roles.test.js` | Yakalandı |
| M12 | Süre biçiminde 60 saniye sınırı kayar | `client: format.test.js` | Yakalandı |
| M13 | Tablo kapsayıcısında taşma önlemi kaldırılır | `e2e: yetki-ve-gorunum.spec.js` | Yakalandı |
| M14 | Üst bardaki arama kutusu daralamaz | `e2e: yetki-ve-gorunum.spec.js` | Yakalandı |
| M15 | Fatura sayfası rol korumasının dışına alınır | `e2e: yetki-ve-gorunum.spec.js` | Yakalandı |
| M16 | Giriş sınırı başarılı girişleri de sayar | `loginLimit.test.js` | Yakalandı |

Bu çalışmadan önceki dönemde de modül bazında mutasyon denemeleri yapılmıştır (teklif ve görüşme notu yetkisi, ek dosyasının diskten silinmesi, gün sınırının UTC'ye kayması, MYD aşama kuralları, fatura ödeme bilgisinin temizlenmesi vb.); bunların tamamı ilgili testlerce yakalanmıştır.

## 6. Test verisi

- Testler, geliştirme veritabanından ayrı olan `pracrm_test` veritabanında çalışır. Her test dosyası başında şema sıfırlanır ve yalnızca demo kullanıcılar eklenir.
- Her test kendi müşterisini, teklifini veya biletini oluşturur; testler birbirinin verisine bağlı değildir.
- Uçtan uca testler her çalıştırmada adında zaman damgası bulunan yeni bir müşteri oluşturur.
- Gerçek müşteri verisi hiçbir ortamda kullanılmamıştır. Demo ve performans verisi tamamen yapaydır.

## 7. Test sırasında bulunan hatalar

Her düzeltme, hatayı yeniden üretmeye çalışan bir regresyon testiyle birlikte eklenmiştir.

| No | Hata (arıza) | Kusur | Bulan test | Regresyon testi |
|---|---|---|---|---|
| H-1 | `2026-02-30` tarihli teklif oluşturma ve teklif, bilet, görüşme listelerinde bu tarihle süzme **500 Sunucu hatası** veriyordu | Şemalar tarihi yalnızca biçimle denetliyordu; geçersiz gün PostgreSQL'e ulaşıyordu | Sınır durumu birim testi | `tests/regression.test.js` |
| H-2 | Bilet formunda kısa konu hatası kutunun altında değil formun üstünde görünüyordu | Arayüz alan adını sunucunun göndermediği `path` içinde arıyordu | Elle inceleme (PR #36) | `client/src/utils/fieldErrors.test.js`, `e2e/tests/bilet-akisi.spec.js` |
| H-3 | Telefon genişliğinde tablolu sayfalar yatay kayıyordu | Tablo başlıklarındaki ekran okuyucu metinleri kaydırma alanının dışına taşıyordu | Elle mobil kontrol | `e2e/tests/yetki-ve-gorunum.spec.js` |
| H-4 | 320–419 px genişlikte kullanıcı menüsü ve müşteri arama kutusu ekranın dışına taşıyordu (19 px) | Üst bardaki arama kutusu daralamıyordu; arama kutusunun en küçük genişliği sabitti | Uçtan uca test | `e2e/tests/yetki-ve-gorunum.spec.js` |
| H-5 | Aynı ağdan 15 dakikada 21. kişi doğru parolayla bile giriş yapamıyordu (429) | Giriş denemesi sınırı başarılı girişleri de sayıyordu; ofisteki herkes aynı IP'den çıkar | Uçtan uca testlerin art arda çalıştırılması | `tests/loginLimit.test.js` |

Ayrıca istek kayıtlarının adresi sorgu dizesiyle birlikte yazdığı (ör. `?q=Ahmet Yılmaz`) görülmüş ve kişisel verinin kayda düşmemesi için sorgu dizesi kayıttan çıkarılmıştır (`tests/logging.test.js`).

Hata bildirimleri için `.github/ISSUE_TEMPLATE/hata.md` şablonu kullanılır: başlık, ortam, adımlar, beklenen, gerçekleşen ve ek alanlarından oluşur.

## 8. Kayıt tutma (gözlemlenebilirlik)

| Olay | Nereye | İçerik |
|---|---|---|
| Kritik işlemler (oluşturma, güncelleme, silme, ek indirme, aktarım) | `audit_logs` tablosu | Kullanıcı, işlem, kayıt, zaman |
| Oturum reddi (401) | Uygulama kaydı, `oturum_reddi` | Yöntem, yol, gerekçe |
| Yetki reddi (403) | Uygulama kaydı, `yetki_reddi` | Yöntem, yol, kullanıcı numarası, rol |
| Beklenmeyen hata (500) | Uygulama kaydı, `sunucu_hatasi` | Yöntem, yol, kullanıcı, hata mesajı ve yığın |

Uygulama kayıtları her satırda tek bir JSON nesnesidir; böylece süzülüp sayılabilir. Kayıtlara parola, token, e-posta, istek gövdesi ve sorgu dizesi yazılmaz. Kayıt düzeyi `LOG_LEVEL` ortam değişkeniyle ayarlanır (`info`, `warn`, `error`, `silent`).

## 9. Performans ve hizmet düzeyi hedefi

Yük testi betiği (`server/scripts/performance-load-test.js`) 16.000 müşteri ve 50.000 çağrı içeren ayrı bir veritabanında, 10 eş zamanlı bağlantıyla çalıştırılır. Betik p99 değerini de kaydedecek şekilde güncellenmiştir. İlk ölçüm (#24, 60 saniye) `performans.md` dosyasındadır; aşağıdaki ölçüm 4 çekirdekli bir Linux test ortamında, uç nokta başına 20 saniyeyle alınmıştır:

| İstek | İstek sayısı | Ortalama (ms) | p95 (ms) | p99 (ms) | Hata oranı |
|---|---:|---:|---:|---:|---:|
| Müşteri arama | 1.405 | 141,9 | 187 | 207 | %0 |
| Müşteri zaman çizelgesi | 27.826 | 6,7 | 11 | 14 | %0 |
| Bilet listesi | 14.168 | 13,6 | 22 | 26 | %0 |
| Günlük analiz | 6.893 | 28,5 | 42 | 50 | %0 |

Ortalama ile p99 arasındaki farkın küçük olması, yavaş uçta (kuyruk gecikmesi) beklenmeyen bir yığılma olmadığını gösterir. En yavaş işlem müşteri aramasıdır; 16.000 kayıtta metin araması yapıldığı için beklenen bir sonuçtur.

**Hizmet düzeyi hedefi (SLO) önerisi:** Son 30 günde API isteklerinin %99'u 1 saniyenin altında yanıtlanır. **Hata bütçesi:** isteklerin en fazla %1'i 1 saniye veya üzerinde yanıtlanabilir. Fizibilite raporundaki 3 saniyelik sınır kullanıcı deneyimi için üst sınır olarak korunur. Ölçülen p99 değerleri hedefin belirgin biçimde altındadır.

Sistem henüz canlı ortamda çalışmadığı için MTBF, MTTR ve hazır bulunurluk ölçülememiştir. Canlıya geçişte `sunucu_hatasi` kayıtları arızalar arası süreyi, hatanın kayda düşmesiyle düzeltmenin yayına alınması arasındaki süre ise onarım süresini hesaplamak için kullanılabilir.

## 10. Bilinen sınırlar

- Test odaklı geliştirme (önce başarısız test) dönemin başında uygulanmamış, testler kodla birlikte veya koddan sonra yazılmıştır. Testlerin davranışı gerçekten sınadığı, mutasyon testiyle sonradan doğrulanmıştır. Bu çalışmada bulunan hatalarda ise önce hatayı gösteren test yazılmış, ardından düzeltme yapılmıştır.
- Arayüz bileşenlerinin (React) tek başına testleri yoktur; arayüz davranışı uçtan uca testlerle sınanır.
- Uçtan uca testler yalnızca Chromium tarayıcısında çalışır.
- Kabul testi Prasoft ile birlikte `musteri-kabul-formu.md` üzerinden yapılacaktır; ekip ön kontrolü Bölüm 11'dedir.

## 11. Kabul testi

Kabul testi, ilk sürüm gereksinimlerinin müşterinin işini karşılayıp karşılamadığını Prasoft'un kendi denemesiyle doğrulamak için yapılır. Ölçütler görüşme tutanağından ve issue'lardaki kabul ölçütlerinden türetilmiş, `musteri-kabul-formu.md` dosyasında adım adım yazılmıştır.

Kabul toplantısından önce ekip, formdaki her satırı aynı adımlarla denemiş ve otomatik testlerle eşleştirmiştir (ekip ön kontrolü, 20.12.2026):

| No | Gereksinim | Ekip ön kontrolü | Dayanak |
|---|---|---|---|
| K-1 | Görüşme notları ve takip | Geçti | `interactions.test.js`, `notifications.test.js`, klavyeyle elle deneme |
| K-2 | Taleplerin görüntülenmesi ve yanıtlanması | Geçti | `e2e/tests/bilet-akisi.spec.js` |
| K-3 | Satış teklifi | Geçti | `e2e/tests/teklif-akisi.spec.js`, `unit/offerRules.test.js` |
| K-4 | Çağrı kayıtlarının aktarımı | Örnek biçimle geçti | `imports.test.js`; Prasoft'un gerçek santral dosyası bekleniyor |
| K-5 | Eski müşteri listesinin aktarımı | Örnek biçimle geçti | `customerImport.test.js`; 16.000 kayıt 0,82 sn |
| K-6 | Günlük çağrı ve bilet özeti | Geçti | `dashboard.test.js` |
| K-7 | Rol bazlı yetki | Geçti | `e2e/tests/yetki-ve-gorunum.spec.js`, uç noktalardaki 403 testleri |
| K-8 | KVKK: denetim kaydı, kayıtlarda kişisel veri olmaması | Geçti | `messages.test.js`, `logging.test.js` |
| K-9 | Yanıt süresi (3 sn altı) | Geçti | Bölüm 9, müşteri arama p99 207 ms |
| K-10 | Telefon ve tablette kullanım | Geçti | `e2e/tests/yetki-ve-gorunum.spec.js` (320 ve 390 px) |

**Sonuç:** On ölçütün tamamı ekip ön kontrolünden geçmiştir. K-4 ve K-5, Prasoft'un gerçek dosya biçimi gelmeden yalnızca örnek biçimle doğrulanabilmiştir; kabul toplantısında bu iki satır gerçek dosyayla tekrar denenecektir. Müşteri tarafındaki sonuç ve imzalar `musteri-kabul-formu.md` üzerinde toplanacaktır.

