const autocannon = require('autocannon');
const percentiles = require('hdr-histogram-percentiles-obj').percentiles;
percentiles.push(95);
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.API_URL || 'http://localhost:4000';
const EMAIL = process.env.PERF_EMAIL || 'yonetim@pracrm.test';
const PASSWORD = process.env.PERF_PASSWORD || 'Parola123!';
const DURATION = Number(process.env.TEST_DURATION || 60);
const CONNECTIONS = 10;
const CUSTOMER_ID = process.env.PERF_CUSTOMER_ID || '1';

async function login() {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });

  if (!response.ok) {
    throw new Error(`Giriş başarısız: HTTP ${response.status} - ${await response.text()}`);
  }

  const data = await response.json();

  if (!data.token) {
    throw new Error('Giriş yanıtında JWT token bulunamadı.');
  }

  return data.token;
}

function runTest(name, route, token) {
  return new Promise((resolve, reject) => {
    console.log(`\nTest başlıyor: ${name} (${DURATION} saniye, ${CONNECTIONS} bağlantı)`);

    autocannon({
      url: `${BASE_URL}${route}`,
      connections: CONNECTIONS,
      duration: DURATION,
      pipelining: 1,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }, (error, result) => {
      if (error) {
        reject(error);
        return;
      }

      const total = result.requests.total;
      const errors = result.errors + result.timeouts + result.non2xx;
      const errorRate = total > 0 ? (errors / total) * 100 : 0;

      const report = {
        endpoint: name,
        route,
        durationSeconds: DURATION,
        concurrentConnections: CONNECTIONS,
        totalRequests: total,
        averageLatencyMs: result.latency.average,
        p95LatencyMs: result.latency.p95,
        p99LatencyMs: result.latency.p99,
        errors: result.errors,
        timeouts: result.timeouts,
        non2xxResponses: result.non2xx,
        errorRatePercent: Number(errorRate.toFixed(2)),
      };

      console.log(report);
      resolve(report);
    });
  });
}

async function main() {
  console.log('PRACRM performans yük testi');
  console.log(`API: ${BASE_URL}`);
  console.log(`Süre: ${DURATION} saniye | Eşzamanlı bağlantı: ${CONNECTIONS}`);

  const token = await login();
  console.log('Giriş başarılı. JWT alındı.');

  const date = new Date().toISOString().slice(0, 10);

  const tests = [
    ['Müşteri arama', '/api/customers?q=musteri&page=1&pageSize=25'],
    ['Müşteri zaman çizelgesi', `/api/customers/${CUSTOMER_ID}/timeline`],
    ['Bilet listesi', '/api/tickets?page=1&pageSize=25'],
    ['Günlük analiz', `/api/dashboard/daily?date=${date}`],
  ];

  const results = [];

  for (const [name, route] of tests) {
    results.push(await runTest(name, route, token));
  }

  const outputPath = path.join(__dirname, 'performance-results.json');
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));

  console.log('\nTüm testler tamamlandı.');
  console.log(`Sonuçlar kaydedildi: ${outputPath}`);
}

main().catch((error) => {
  console.error('\nYük testi başarısız:', error.message);
  process.exitCode = 1;
});
