// Giriş denemesi sınırı. Diğer test dosyalarında sınır kapalıdır; burada geçici olarak açılır.
const { request, app, db, resetDb } = require('./helpers');
const config = require('../src/config');
const { DEV_PASSWORD } = require('../src/db/seeds/01_users');

const login = (password) => request(app).post('/api/auth/login').send({ email: 'satis1@pracrm.test', password });

beforeAll(async () => {
  await resetDb();
  config.env = 'development';
});

afterAll(async () => {
  config.env = 'test';
  await db.destroy();
});

test('regresyon H-5: aynı IP\'den 25 başarılı giriş engellenmez (ofis tek IP\'den çıkar)', async () => {
  for (let i = 0; i < 25; i += 1) {
    expect((await login(DEV_PASSWORD)).status).toBe(200);
  }
});

test('hatalı deneme sınırı: 20. deneme 401, 21. deneme 429 döner ve doğru parola da reddedilir', async () => {
  for (let i = 1; i <= 20; i += 1) {
    expect((await login('YanlisParola1!')).status).toBe(401);
  }
  const blocked = await login('YanlisParola1!');
  expect(blocked.status).toBe(429);
  expect(blocked.body.error).toBe('Çok fazla giriş denemesi. Lütfen daha sonra tekrar deneyin.');
  expect((await login(DEV_PASSWORD)).status).toBe(429);
});
