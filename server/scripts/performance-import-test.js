/**
 * Müşteri aktarımı performans ölçümü.
 *
 * Prasoft'un eski programındaki hacimde (varsayılan 16.000 satır) sahte bir müşteri
 * dosyası üretir ve Veri Aktarımı sayfasının kullandığı uç noktaya üç kez yükler:
 *   1. ilk aktarım (bütün kayıtlar yeni),
 *   2. aynı dosyanın tekrar yüklenmesi (hiçbir kayıt değişmemeli),
 *   3. kayıtların %10'u değiştirilmiş dosya (yalnızca o kayıtlar güncellenmeli).
 *
 * Kullanım: API çalışırken `npm run perf:aktarim`
 * Satır sayısı: PERF_ROWS=5000 npm run perf:aktarim
 *
 * Üretilen kayıtların hepsi sahtedir (PERF- ile başlayan müşteri numarası, @ornek.test
 * e-postası). Ölçümden sonra demo veriye dönmek için `npm run db:reset` yeterlidir.
 */
const BASE_URL = process.env.API_URL || 'http://localhost:4000';
const EMAIL = process.env.PERF_EMAIL || 'yonetim@pracrm.test';
const PASSWORD = process.env.PERF_PASSWORD || 'Parola123!';
const ROWS = Number(process.env.PERF_ROWS || 16000);

const AD = ['Ahmet', 'Mehmet', 'Ayşe', 'Fatma', 'Emine', 'Mustafa', 'Zeynep', 'Ali', 'Elif', 'Hasan'];
const SOYAD = ['Yılmaz', 'Kaya', 'Demir', 'Çelik', 'Şahin', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan'];
const SEHIR = ['İstanbul', 'Ankara', 'İzmir', 'Kayseri', 'Bursa', 'Antalya', 'Konya', 'Sakarya'];
const TEMSILCI = ['101', '102', 'satis1@pracrm.test', 'satis2@pracrm.test'];

// Her çalıştırmada aynı dosyanın üretilmesi için sabit tohumlu basit rastgele sayı üreteci.
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function buildCsv(rows, changedEvery) {
  const random = createRandom(42);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const lines = ['Müşteri No;Ad Soyad;Firma;E-posta;Telefon;Şehir;Adres;Temsilci'];
  for (let i = 1; i <= rows; i += 1) {
    const soyad = pick(SOYAD);
    const phone = `05${String(Math.floor(random() * 1e9)).padStart(9, '0')}`;
    let city = pick(SEHIR);
    // Değişen dosyada her n. kaydın şehri farklı yazılır.
    if (changedEvery && i % changedEvery === 0) city = city === 'Ankara' ? 'İzmir' : 'Ankara';
    lines.push([
      `PERF-${String(i).padStart(5, '0')}`,
      `${pick(AD)} ${soyad}`,
      `${soyad} Bilişim Ltd. Şti.`,
      `perf${i}@ornek.test`,
      phone,
      city,
      `${Math.floor(random() * 200) + 1}. Sokak No:${Math.floor(random() * 100) + 1}`,
      pick(TEMSILCI),
    ].join(';'));
  }
  return lines.join('\n');
}

async function login() {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!response.ok) throw new Error(`Giriş başarısız: HTTP ${response.status} - ${await response.text()}`);
  const data = await response.json();
  return data.token;
}

async function upload(token, csv, fileName) {
  const form = new FormData();
  form.append('file', new Blob([csv], { type: 'text/csv' }), fileName);

  const started = performance.now();
  const response = await fetch(`${BASE_URL}/api/imports/customers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const seconds = (performance.now() - started) / 1000;

  if (!response.ok) throw new Error(`Aktarım başarısız: HTTP ${response.status} - ${await response.text()}`);
  const { data } = await response.json();
  const summary = typeof data.summary === 'string' ? JSON.parse(data.summary) : (data.summary || {});
  return { seconds, total: data.total_rows, failed: data.failed_rows, summary };
}

async function main() {
  console.log(`PRACRM müşteri aktarımı ölçümü: ${ROWS} satırlık sahte dosya, ${BASE_URL}`);
  const token = await login();

  const original = buildCsv(ROWS, 0);
  const changed = buildCsv(ROWS, 10);

  const scenarios = [
    ['İlk aktarım', original, 'perf-musteri.csv'],
    ['Aynı dosyanın tekrar yüklenmesi', original, 'perf-musteri.csv'],
    ["Kayıtların %10'u değişmiş dosya", changed, 'perf-musteri-degisen.csv'],
  ];

  const results = [];
  for (const [name, csv, fileName] of scenarios) {
    const r = await upload(token, csv, fileName);
    results.push({
      Senaryo: name,
      'Süre (sn)': r.seconds.toFixed(2),
      Eklenen: r.summary.inserted ?? '-',
      Güncellenen: r.summary.updated ?? '-',
      Değişmeyen: r.summary.unchanged ?? '-',
      Reddedilen: r.failed,
    });
  }

  console.table(results);
  if (results[0].Eklenen === 0) {
    console.log('Not: Bu kayıtlar veritabanında zaten vardı, ilk satır gerçek bir ilk aktarımı göstermiyor.');
    console.log('İlk aktarımı ölçmek için önce npm run db:reset çalıştırın.');
  }
  console.log('Demo veriye dönmek için: npm run db:reset');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
