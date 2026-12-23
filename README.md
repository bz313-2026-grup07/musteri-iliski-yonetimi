# PRACRM: Müşteri İlişkileri Yönetimi

BZ313 Yazılım Mühendisliği dersi kapsamında **Prasoft Yazılım** için geliştirilen web tabanlı CRM. Müşteri kayıtları, görüşme notları, satış teklifleri, destek biletleri ve günlük çağrı analizi tek platformda toplanır.

| Katman | Teknoloji |
|---|---|
| Arayüz | React 19 (Vite), Bootstrap 5, Chart.js |
| API | Node.js 22, Express 5 (REST), Knex, Zod |
| Veritabanı | PostgreSQL 16 |
| Kimlik | JWT, bcrypt, rol tabanlı yetki (yonetim / satis / teknik) |
| Test | Jest, Supertest, Vitest, Playwright, Postman |

## Hızlı başlangıç

Gerekenler: **Node.js 22+**, **Docker Desktop** (veya yerel PostgreSQL 16), Git.

Temiz bir bilgisayarda kurulum, programlar yüklüyken **yaklaşık 5–10 dakika** sürer. Bunun büyük kısmı PostgreSQL imajının ve npm paketlerinin ilk indirilmesidir. Depodan sıfırdan yapılan denemede (20.12.2026), indirmeler önbellekteyken kurulum adımlarının tamamı 1 dakikanın altında bitmiştir.

### macOS / Linux

```bash
git clone https://github.com/bz313-2026-grup07/musteri-iliski-yonetimi.git
cd musteri-iliski-yonetimi

# 1) Veritabanı (Docker Desktop açık olmalı)
docker compose up -d

# 2) API
cd server
cp .env.example .env
npm install
npm run migrate        # tabloları kurar
npm run seed           # demo kullanıcılar + sahte veri
npm run dev            # http://localhost:4000

# 3) Arayüz (yeni terminal)
cd client
npm install
npm run dev            # http://localhost:5173
```

### Windows (PowerShell)

```powershell
git clone https://github.com/bz313-2026-grup07/musteri-iliski-yonetimi.git
cd musteri-iliski-yonetimi
docker compose up -d

cd server
Copy-Item .env.example .env
npm install
npm run migrate
npm run seed
npm run dev
```

İkinci bir PowerShell penceresinde:

```powershell
cd musteri-iliski-yonetimi\client
npm install
npm run dev
```

Tarayıcıda **http://localhost:5173** açılır. Kurulumun doğru olduğunu `server` klasöründe `npm test` ile doğrulayabilirsiniz; bütün testler geçmelidir.

**Geliştirme hesapları** (parola hepsi için `Parola123!`):

| E-posta | Rol |
|---|---|
| yonetim@pracrm.test | Yönetim (her şey + kullanıcı yönetimi) |
| satis1@pracrm.test, satis2@pracrm.test | Satış |
| teknik@pracrm.test | Teknik |

Demo veride alıştırma ve sunum için geçmişi elle yazılmış 10 müşteri de bulunur (`server/src/db/seeds/04_practice_customers.js`); telefonları `05000000101` ile `05000000110` arasındadır.

Fizibilitedeki hacimle (16.000 müşteri, 50.000 çağrı) denemek için:
```bash
SEED_CUSTOMERS=16000 SEED_CALLS=50000 npm run seed
```
PowerShell'de:
```powershell
$env:SEED_CUSTOMERS=16000; $env:SEED_CALLS=50000; npm run seed
```

16.000 satırlık sahte müşteri dosyasının aktarım süresini ölçmek için (API çalışırken, `server` klasöründe):
```bash
npm run perf:aktarim
```

### Kurulumda sık karşılaşılan sorunlar

| Belirti | Neden | Çözüm |
|---|---|---|
| `docker` komutu bulunamadı veya "cannot connect to the Docker daemon" | Docker Desktop kapalı | Docker Desktop'ı açın, "Engine running" yazısını bekleyin |
| Testlerde veya API'de `ECONNREFUSED ...:5432` | Veritabanı konteyneri çalışmıyor | Proje klasöründe `docker compose up -d` |
| "port 5432 is already allocated" | Bilgisayarda ayrıca PostgreSQL kurulu | Yerel PostgreSQL hizmetini durdurun (Windows: services.msc) |
| `database "pracrm_test" does not exist` | Test veritabanı yalnızca ilk kurulumda açılır | `docker compose down -v`, ardından `docker compose up -d` ve migrate/seed |
| Başka bir dala geçince "column/relation does not exist" | O dalda yeni migration var | `server` içinde `npm run db:reset` |
| Arayüz açılıyor ama giriş yapılamıyor | API çalışmıyor | `server` içinde `npm run dev` penceresinin açık olduğunu kontrol edin |

## Sık kullanılan komutlar (`server/` içinde)

| Komut | Ne yapar |
|---|---|
| `npm run dev` | API'yi otomatik yeniden başlatmalı çalıştırır |
| `npm test` | Birim ve entegrasyon testlerini `pracrm_test` veritabanında çalıştırır |
| `npm run test:unit` | Yalnızca birim testleri (veritabanı gerekmez) |
| `npm run test:coverage` | Testleri kod kapsamı tablosuyla çalıştırır |
| `npm run lint` | Kod denetimi |
| `npm run migrate:make -- isim` | Yeni migration dosyası açar |
| `npm run db:reset` | Veritabanını sıfırlar, migration ve seed'i yeniden çalıştırır |

Arayüz testleri `client/` içinde `npm test` ile çalışır. Uçtan uca testler için `e2e/` içinde bir kez `npm install` ve `npx playwright install chromium`, ardından `npm test` çalıştırılır; veritabanı açık olmalı ve `npm run db:reset` yapılmış olmalıdır. API ile arayüz çalışmıyorsa testler bunları kendisi başlatır. Ayrıntılar: [docs/test/test-raporu.md](docs/test/test-raporu.md)

## Klasör yapısı

```
client/                 React arayüzü
  src/api/              axios istemcisi (token'ı otomatik ekler)
  src/auth/             giriş, useAuth, ProtectedRoute
  src/components/       ortak bileşenler (Layout, Pagination, formlar)
  src/pages/            sayfalar (Customers.jsx = referans sayfa)
server/                 Express API
  src/modules/<modül>/  her modülün route dosyası (customers = referans modül)
  src/middleware/       auth, rol, hata yönetimi, dosya yükleme
  src/db/migrations/    şema (değiştirmeyin, yeni migration açın)
  src/db/seeds/         demo verisi
  tests/                entegrasyon testleri (Jest + Supertest, gerçek veritabanı)
  tests/unit/           birim testleri (veritabanı gerektirmez)
e2e/                    uçtan uca testler (Playwright)
docs/                   raporlar, görüşme tutanakları, API dokümanı
docs/test/              test raporu, müşteri kabul formu, performans raporu
```

Mimari ve kurallar için: [ARCHITECTURE.md](ARCHITECTURE.md)

## Çalışma düzeni

- `main`: kararlı sürüm. Yalnızca `dev` dalından, sprint sonunda merge edilir.
- `dev`: entegrasyon dalı. Tüm PR'lar buraya açılır.
- `feature/<kisa-ad>`: her iş için ayrı dal, ör. `feature/bilet-listesi`, `fix/musteri-arama`.

1. Kanban panosundan bir issue al ve kendine ata.
2. `git checkout dev && git pull && git checkout -b feature/...`
3. Küçük ve anlamlı commit'ler at. Mesajlar Türkçe ve emir kipinde olsun: `Bilet listesine durum filtresi ekle`.
4. PR'ı `dev` dalına aç, şablonu doldur, issue'yu bağla (`Closes #12`).
5. CI yeşil olmalı ve en az **1 onay** alınmalı.

## Proje ekibi

İsmail Mert Gökdemir · Kübra Şimşek · Yaren Öztürk · Abdullah Rıhtım · Mustafa Ali Karabulut · Mahmut Esat Damlıyurt · Muhammed Kemal Çetinkaya · Metehan Kundakçı · Turgay Alp Çamurlu · Zeynep Yahyalı
