# Güvenlik İncelemesi (Issue #12)

**Kapsam:** `dev` dalı ile müşteri aktarımı dalı (`feature/musteri-aktarimi`, PR #35) birlikte.
**Tarih:** Aralık 2026.
**Yöntem:**
1. İlgili kaynak kodu satır satır okundu.
2. Her iddia, test veritabanında çalıştırılan saldırı denemeleriyle doğrulandı (aşağıdaki "Kanıt" satırları).
3. `npm audit` çıktısı server ve client için ayrı ayrı alındı; geliştirme ve üretim bağımlılıkları ayrıştırıldı.

İnceleme kod değiştirmez. Giderilmesi önerilen bulgular 7. bölümde, ayrı görev olarak açılmak üzere listelenmiştir.

**Risk düzeyleri:**

| Düzey | Anlamı |
|---|---|
| Yok | Bilinen bir saldırı yolu yok; mevcut önlem yeterli. |
| Düşük | Saldırı için başka bir açık ya da yetkili kullanıcı gerekir; etkisi sınırlıdır. |
| Orta | Yanlış yapılandırma veya ihmal hâlinde kişisel veriye erişilebilir; teslimden önce giderilmelidir. |
| Yüksek | Yetkisiz kullanıcı doğrudan veri okuyabilir veya değiştirebilir. |

## 1. Özet

| # | İnceleme maddesi | Risk | Görev |
|---|---|---|---|
| 1.1 | JWT doğrulama (imza, algoritma, süre) | Yok | — |
| 1.2 | Rol kontrolü ve pasif kullanıcı | Yok | — |
| 1.3 | Giriş: kaba kuvvet, kullanıcı tahmini, parola saklama | Düşük | G-5 |
| 1.4 | Üretimde varsayılan gizli anahtarlar (`JWT_SECRET`, `INTEGRATION_API_KEY`) | **Orta** | G-1 |
| 1.5 | Token'ın tarayıcıda `localStorage` içinde tutulması | Düşük | — |
| 2.1 | Ek yükleme: tür, boyut ve sayı sınırları | Yok | — |
| 2.2 | Ek yükleme: saklanan dosya uzantısı | Düşük | G-2 |
| 2.3 | CSV aktarımı (çağrı, müşteri) | Düşük | — |
| 3.1 | Ek indirme: yetki ve dosya yolu | Yok | — |
| 4 | Sürekli aktarım API'si (`x-api-key`) | Düşük | G-1 |
| 5 | SQL enjeksiyonu, XSS, güvenlik başlıkları | Yok | — |
| 6 | `npm audit` | Düşük (yalnızca geliştirme araçları) | G-4 |
| 7 | KVKK: veri envanteri, denetim kaydı, saklama süresi | **Orta** | G-3 |

**Sonuç:** Yüksek riskli bulgu yoktur. İki orta düzey bulgu vardır ve ikisi de teslimden önce giderilmelidir:
- **G-1:** Varsayılan anahtarlarla üretimde çalışma. Kodun kendisinde değil, yapılandırma ihmaline karşı korumada eksik.
- **G-3:** Kişisel verilerin saklama süresi tanımlı değil.

## 2. Kimlik doğrulama ve yetki (`server/src/middleware/auth.js`, `modules/auth`)

### 1.1 JWT doğrulama: Risk yok
`jwt.verify` gizli anahtarla çağrılmaktadır. Kullanılan `jsonwebtoken` 9 sürümü, algoritma belirtilmediğinde yalnızca HMAC algoritmalarını kabul eder; imzasız token'ları reddeder.

**Kanıt:** Dört sahte token denendi; hepsi **401** aldı:
- imzasız (`alg: none`),
- başka bir anahtarla imzalanmış,
- içindeki rolü `yonetim` yapılmış satış token'ı,
- süresi dolmuş.

### 1.2 Rol kontrolü ve pasif kullanıcı: Risk yok
`requireAuth`, rolü token'dan değil, her istekte **veritabanından** okur.
- Rol değişikliği ve hesabın pasifleştirilmesi anında geçerli olur.
- Token'a elle yazılan bir rol işe yaramaz.

**Kanıt:** Satış kullanıcısına ait, içinde `role: yonetim` yazan geçerli imzalı bir token ile kullanıcı ekleme denendi: **403**. Pasifleştirilen kullanıcının daha önce alınmış token'ı: **401**.

Yetki kontrolü bütün modüllerde sunucu tarafındadır (`requireRole`). Görüşme notu ve teklifte "yalnızca kayıt sahibi veya yönetim değiştirebilir" kuralı servis katmanında uygulanır ve testlerle doğrulanmıştır.

### 1.3 Giriş: Düşük
- **Kaba kuvvet:** `POST /api/auth/login` üzerinde `express-rate-limit` ile IP başına 15 dakikada 20 deneme sınırı vardır. Bağımlılık yalnızca giriş ve sürekli aktarım uç noktalarında kullanılmaktadır; diğer uç noktalar oturum gerektirdiği için ek sınır gerekmez.
- **Kullanıcı tahmini:** Kayıtsız e-posta ile yanlış parola **aynı mesajı** döner ("E-posta veya parola hatalı"). Kullanıcı yokken de sahte bir bcrypt karşılaştırması yapıldığı için yanıt süresi de e-postanın kayıtlı olup olmadığını ele vermez.
- **Parola saklama:** bcrypt (10 tur), en az 8 karakter.
- **Düşük riskin nedeni:** Uygulama bir ters vekil sunucunun (nginx vb.) arkasında yayınlanırsa Express'te `trust proxy` ayarı yapılmadığı için tüm istekler vekilin IP'sinden gelmiş görünür. Bu durumda sınır kullanıcı başına değil herkes için ortak işler: bir saldırgan diğer kullanıcıların girişini 15 dakika engelleyebilir. Bu, yayın ortamına bağlı bir yapılandırma notudur (G-5).

### 1.4 Üretimde varsayılan gizli anahtarlar: Orta
`config.js` yalnızca `JWT_SECRET` değişkeninin **tanımlı olup olmadığını** denetler, değerin güçlü olup olmadığını denetlemez. `.env.example` dosyasındaki `degistir-beni` değeri kopyalanıp değiştirilmeden üretime çıkılırsa:
- Bu değeri bilen herkes (repo herkese açık) istediği kullanıcı adına token üretebilir.
- Rol veritabanından okunduğu için yönetici kimliğine bürünmek ancak yöneticinin `sub` numarası bilinirse mümkündür; bu numara genellikle 1'dir.

Aynı durum `INTEGRATION_API_KEY=degistir-beni-entegrasyon` için de geçerlidir. Bu anahtarla müşteri kayıtları eklenip değiştirilebilir.

**Kanıt:** `NODE_ENV=production JWT_SECRET=degistir-beni` ile yapılandırma hatasız yüklendi.

**Öneri (G-1):** Üretimde bu iki değer varsayılan değerse veya 32 karakterden kısaysa sunucu başlamasın.

### 1.5 Token'ın `localStorage` içinde tutulması: Düşük
`localStorage` içindeki token'ı sayfada çalışan bir betik okuyabilir, yani bir XSS açığı token hırsızlığına dönüşür. Ancak arayüzde `dangerouslySetInnerHTML` kullanılmamaktadır; React tüm metinleri kaçışlayarak basar. Token süresi 8 saattir. httpOnly çerez kullanmak daha güçlü bir önlem olur, fakat CSRF korumasını da gerektirir. Bu proje ölçeğinde mevcut yaklaşım kabul edilebilir.

## 3. Dosya yükleme (`server/src/middleware/upload.js`)

### 2.1 Tür, boyut ve sayı sınırları: Risk yok
- **Tür:** Yalnızca beyaz listedeki türler kabul edilir (resim, PDF, metin, CSV, docx, xlsx, zip).
- **Sınırlar:** Dosya başına 10 MB, istek başına 5 dosya.
- **Diske yazma:** Bilet var olmadan dosya diske hiç yazılmaz; bilet kontrolü yüklemeden önce yapılır. Hatalı yüklemede diske yazılmış dosyalar silinir.

**Kanıt:**

| Deneme | Sonuç |
|---|---|
| `virus.exe` (`application/x-msdownload`) | 400 |
| 11 MB PDF | 400 ("File too large") |
| 6 dosya | 400 ("Too many files") |

Not: Multer'ın hata mesajları İngilizcedir. Kullanıcıya Türkçe gösterilmesi bir kullanılabilirlik iyileştirmesidir, güvenlik bulgusu değildir.

### 2.2 Saklanan dosya uzantısı: Düşük
Tür denetimi, tarayıcının bildirdiği `Content-Type` değerine dayanır; bu değer istemci tarafından değiştirilebilir. Saklanan dosyanın uzantısı ise kullanıcının verdiği dosya adından alınır.

**Kanıt:** İçeriği `<script>` olan `sahte.html`, `image/png` türüyle gönderildi; kabul edildi ve `…uuid….html` adıyla saklandı.

**Neden yalnızca düşük:**
- Yükleme klasörü web üzerinden doğrudan sunulmaz (`express.static` yok). Dosyaya yalnızca oturum gerektiren indirme uç noktasından erişilir.
- İndirme yanıtı `Content-Disposition: attachment` (tarayıcı açmaz, indirir), kayıtlı tür (`image/png`) ve `X-Content-Type-Options: nosniff` başlıklarıyla döner.
- Dolayısıyla tarayıcıda betik çalıştırılamaz. Risk, dosyanın indirildikten sonra kullanıcının bilgisayarında çift tıklanarak açılmasıyla sınırlıdır.

**Öneri (G-2):** Uzantıyı dosya adından değil, kabul edilen türden türetmek (`image/png` → `.png`) ve dosyanın ilk baytlarından türü doğrulamak.

### 2.3 CSV aktarımı: Düşük
- **Yetki:** Yalnızca teknik ve yönetim rolleri kullanabilir. Yetki kontrolü dosya alınmadan önce yapılır; yetkisiz kullanıcının dosyası belleğe hiç alınmaz.
- **Sınırlar:** Dosya bellekte işlenir (en fazla 50 MB ve 200.000 satır). Yetkili bir kullanıcı art arda büyük dosyalar yükleyerek sunucuyu yavaşlatabilir; bu, yetkili kullanıcı gerektirdiği için düşük risktir.
- **Değerlerin işlenmesi:** Dosyadaki değerler veritabanına parametreli sorgularla yazılır ve arayüzde React tarafından kaçışlanarak gösterilir.

## 4. Ek indirme (`GET /api/attachments/:id/download`)

### 3.1 Yetki ve dosya yolu: Risk yok
- **Yetki:** Uç nokta oturum gerektirir. Biletler tüm rollere açık olduğu için ekler de tüm rollere açıktır; bu, gereksinimlerle tutarlıdır.
- **Dosya yolu:** Kayıt numarası tam sayı olarak denetlenir. Dosya yolu `path.basename` ile yükleme klasörüne sabitlenir; veritabanındaki ad değiştirilmiş olsa bile klasör dışına çıkılamaz.
- **Denetim kaydı:** Her indirme `audit_logs` tablosuna yazılır.

**Kanıt:** `/api/attachments/..%2F..%2Fetc%2Fpasswd/download` isteği **404** aldı.

## 5. Sürekli aktarım API'si (`POST /api/integrations/customers`): Düşük
- **Anahtar denetimi:** Anahtar sabit sürede karşılaştırılır (`crypto.timingSafeEqual`). Anahtarsız, yanlış anahtarlı ve kullanıcı oturumuyla (JWT) yapılan istekler 401 alır; bunlar otomatik testlerde doğrulanmıştır.
- **Sınırlar:** Dakikada 60 istek ve istek başına 1.000 kayıt sınırı vardır.
- **İzlenebilirlik:** Her çağrı aktarım geçmişine ve denetim kaydına yazılır.
- **Düşük riskin nedeni:** Varsayılan anahtar sorunu (1.4, G-1) ve tek bir paylaşılan anahtar kullanılması; anahtarın süresi ve yenileme yöntemi yoktur. Anahtar sızarsa `.env` değiştirilip sunucu yeniden başlatılarak iptal edilir.

## 6. Genel web güvenliği: Risk yok
- **SQL enjeksiyonu:** Tüm sorgular Knex ile parametrelidir. Ham SQL'de metin birleştirmesi yalnızca sabitlerle (`TIMEZONE`) ve kod içindeki beyaz listeden gelen sütun adlarıyla yapılır; kullanıcı girdisi sorguya doğrudan eklenmez. Gelen veriler Zod şemalarıyla doğrulanır.
  **Kanıt:** `GET /api/customers?q=' OR 1=1 --` isteği **200** döndü ve **0** kayıt getirdi; girdi metin olarak arandı, sorguya karışmadı.
- **XSS:** React çıktıyı kaçışlar; `dangerouslySetInnerHTML` kullanılmamaktadır.
- **Başlıklar ve sınırlar:** `helmet` güvenlik başlıklarını ekler. CORS yalnızca `CLIENT_ORIGIN` adresine izin verir. JSON gövdesi 1 MB ile sınırlıdır.
- **Hata mesajları:** Üretimde iç hata ayrıntısı (`err.message`, veritabanı ayrıntısı) yanıta yazılmaz.
- **Demo verisi:** Seed dosyası üretim ortamında çalışmayı reddeder.

## 7. `npm audit`

| Paket grubu | Bulgu | Gerçek risk |
|---|---|---|
| client (tümü) | 0 | Yok |
| server, üretim bağımlılıkları (`npm audit --omit=dev`) | **0** | Yok |
| server, geliştirme bağımlılıkları | 20 (19 orta, 1 kritik) | Düşük |

Server'daki 20 bulgunun tamamı geliştirme araçlarındadır (jest, nodemon, eslint ve bunların alt bağımlılıkları). Bu paketler üretim sunucusuna kurulmaz ve kullanıcı isteğiyle hiçbir zaman çalışmaz.
- **Kritik bulgu (`cross-spawn`, eslint ve jest üzerinden):** Windows'ta toplu iş dosyası çalıştırılırken komut enjeksiyonuna izin verir. Ancak bu araçlar yalnızca geliştiricinin kendi bilgisayarında, geliştiricinin kendi yazdığı komutlarla çalışır. Saldırganın bu komuta girdi sağlayabileceği bir yol yoktur.
- **Orta bulgular (`glob`, `minimatch`):** Hizmet engelleme ve desen eşleştirme hatalarıdır; yine yalnızca test ve geliştirme sırasında devreye girer.

**Öneri (G-4):** Bulguların tamamı jest 30.4+ ve nodemon 3.1.11+ sürümlerine geçişle kapanmaktadır. Geçiş, testler çalıştırılarak ayrı bir PR'da yapılmalıdır; `npm audit fix --force` kör olarak çalıştırılmamalıdır.

## 8. KVKK değerlendirmesi: Orta

### Tutulan kişisel veriler

| Tablo | Kişisel veri | Kimin verisi |
|---|---|---|
| `customers` | ad soyad, firma, e-posta, telefon, şehir, adres, açıklama | müşteri |
| `interactions` | görüşme notu, görüşme zamanı ve süresi | müşteri, çalışan |
| `tickets`, `ticket_messages`, `attachments` | talep içeriği, yazışmalar, yüklenen dosyalar | müşteri |
| `calls` | arayan telefon numarası, arama zamanı ve süresi | müşteri, çalışan |
| `users` | ad soyad, e-posta, dahili numara, parola özeti | çalışan |
| `audit_logs` | kim, ne zaman, hangi kayıtta ne yaptı | çalışan |
| `import_errors` | reddedilen satırların **ham içeriği** (ad, telefon, e-posta olabilir) | müşteri |

### Mevcut önlemler
- **Denetim kaydı:** Ekleme, güncelleme, silme, giriş, dosya indirme ve veri aktarımı `audit_logs` tablosuna kullanıcı ve zamanla yazılır.
- **Silme:** Müşteri silme yalnızca yönetim rolüne açıktır. Müşteri silindiğinde görüşme notları, teklifler ve biletler de silinir (`ON DELETE CASCADE`).
- **Veri en aza indirme:** Testler, seed ve ekran görüntüleri yalnızca sahte veriyle (`@ornek.test`) hazırlanır. Gerçek müşteri verisi KVKK teyidi gelmeden repoya girmez.

### Eksikler (G-3)
1. **Saklama süresi tanımlı değil.** `import_errors` tablosu reddedilen satırların ham içeriğini, `audit_logs` tablosu ise işlem ayrıntılarını süresiz saklar. Amaç ortadan kalktıktan sonra (ör. aktarım hatası düzeltildikten 90 gün sonra) bu kayıtların silinmesi gerekir.
2. **Silme işlemi eksik kalıyor.** Müşteri silindiğinde `calls` tablosundaki çağrılar `ON DELETE SET NULL` ile müşteriden ayrılır, ancak **telefon numarası** satırda kalır. "Unutulma hakkı" talebinde bu numaraların da silinmesi veya maskelenmesi gerekir.
3. **Okuma kaydı tutulmuyor.** Kişisel verinin görüntülenmesi (müşteri kartını açmak) denetim kaydına yazılmaz; yalnızca değişiklikler ve dosya indirmeleri yazılır. KVKK açısından zorunlu değildir, ancak toplu veri sızıntısını fark etmek için müşteri listesi dışa aktarımı ve toplu görüntüleme gibi işlemlerin kaydedilmesi önerilir.
4. **Aydınlatma metni ve hukuki dayanak** bu projenin kapsamı dışındadır. Prasoft'un mevcut KVKK süreçlerine bağlanacağı #9'da Prasoft'a sorulmalıdır.

## 9. Açılması önerilen görevler

| Kod | Başlık | Risk | Öncelik |
|---|---|---|---|
| G-1 | Üretimde varsayılan veya kısa `JWT_SECRET` ve `INTEGRATION_API_KEY` ile sunucunun başlamasını engelle | Orta | Teslimden önce |
| G-2 | Ek dosyalarının uzantısını dosya türünden türet, içeriği ilk baytlarından doğrula | Düşük | İsteğe bağlı |
| G-3 | KVKK: `import_errors` ve `audit_logs` için saklama süresi; müşteri silinince çağrılardaki telefon numarasını temizle | Orta | Teslimden önce |
| G-4 | Geliştirme bağımlılıklarını güncelle (jest, nodemon) ve testleri doğrula | Düşük | KT4 |
| G-5 | Yayın notu: ters vekil arkasında `trust proxy` ayarı ve HTTPS zorunluluğu (kurulum belgesine) | Düşük | KT4 (#26 ile) |
