// Kayıt tutma: oturum ve yetki retleri, sunucu hataları. Kayıtlarda kişisel veri bulunmamalıdır.
const { request, app, db, resetDb, tokenFor } = require('./helpers');
const { logger, pathWithoutQuery } = require('../src/utils/logger');
const { errorHandler } = require('../src/middleware/errorHandler');

const auth = (t) => ({ Authorization: `Bearer ${t}` });
let satis;
let satisUser;
let write;

beforeAll(async () => {
  await resetDb();
  satis = await tokenFor('satis');
  satisUser = await db('users').where({ email: 'satis1@pracrm.test' }).first('id');
});

beforeEach(() => { write = jest.spyOn(logger, 'write').mockImplementation(() => {}); });
afterEach(() => write.mockRestore());
afterAll(() => db.destroy());

const recorded = () => write.mock.calls.map(([level, event, data]) => ({ level, event, ...data }));

test('yetkisiz rol: 403 kaydı kullanıcı, rol ve yolu içerir', async () => {
  const res = await request(app).get('/api/users').set(auth(satis));
  expect(res.status).toBe(403);
  expect(recorded()).toEqual([{
    level: 'warn', event: 'yetki_reddi', status: 403, method: 'GET', path: '/api/users', userId: satisUser.id, role: 'satis',
  }]);
});

test('oturumsuz istek: 401 kaydına arama metni (kişisel veri) yazılmaz', async () => {
  const res = await request(app).get('/api/customers?q=Ahmet%20Y%C4%B1lmaz');
  expect(res.status).toBe(401);
  const [entry] = recorded();
  expect(entry).toMatchObject({ level: 'warn', event: 'oturum_reddi', status: 401, path: '/api/customers', userId: null });
  expect(JSON.stringify(entry)).not.toMatch(/Ahmet|Yılmaz/);
});

test('hatalı giriş: kayda e-posta ve parola yazılmaz', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'satis1@pracrm.test', password: 'YanlisParola1!' });
  expect(res.status).toBe(401);
  const text = JSON.stringify(recorded());
  expect(text).toContain('oturum_reddi');
  expect(text).not.toMatch(/satis1@pracrm\.test|YanlisParola/);
});

test('başarılı ve doğrulama hatası (400) olan istekler ret kaydı üretmez', async () => {
  expect((await request(app).get('/api/customers').set(auth(satis))).status).toBe(200);
  expect((await request(app).get('/api/offers?from=2026-02-30').set(auth(satis))).status).toBe(400);
  expect(write).not.toHaveBeenCalled();
});

describe('hata yakalayıcı', () => {
  const fakeRes = () => {
    const res = { status: jest.fn(() => res), json: jest.fn(() => res) };
    return res;
  };
  const fakeReq = { method: 'POST', baseUrl: '/api/offers', path: '/', user: { id: 7, role: 'satis' } };

  test('beklenmeyen hata 500 döner ve "error" düzeyinde kaydedilir', () => {
    const res = fakeRes();
    errorHandler(new Error('beklenmeyen durum'), fakeReq, res, () => {});
    expect(res.status).toHaveBeenCalledWith(500);
    expect(recorded()).toEqual([expect.objectContaining({
      level: 'error', event: 'sunucu_hatasi', status: 500, path: '/api/offers/', userId: 7, message: 'beklenmeyen durum',
    })]);
  });

  test.each([['22007', 'Geçersiz tarih biçimi'], ['22008', 'Geçersiz tarih (takvimde olmayan gün)']])(
    'veritabanının tarih hatası %s 500 değil 400 olur', (code, message) => {
      const res = fakeRes();
      errorHandler(Object.assign(new Error('date/time field value out of range'), { code }), fakeReq, res, () => {});
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: message }));
    },
  );
});

describe('kayıt düzeyi', () => {
  beforeEach(() => write.mockRestore());

  test('her satır tek bir JSON nesnesidir; "silent" düzeyinde hiçbir şey yazılmaz', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const saved = process.env.LOG_LEVEL;
    try {
      process.env.LOG_LEVEL = 'info';
      logger.warn('yetki_reddi', { status: 403 });
      expect(JSON.parse(log.mock.calls[0][0])).toMatchObject({ level: 'warn', event: 'yetki_reddi', status: 403 });
      process.env.LOG_LEVEL = 'error';
      logger.warn('yetki_reddi', { status: 403 });
      process.env.LOG_LEVEL = 'silent';
      logger.info('deneme');
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      process.env.LOG_LEVEL = saved;
      log.mockRestore();
    }
  });
});

test.each([
  ['/api/customers?q=Ahmet%20Y%C4%B1lmaz', '/api/customers'],
  ['/api/customers/12', '/api/customers/12'],
  ['/api/tickets?customer=0532&page=2', '/api/tickets'],
  ['', ''],
])('istek kaydında sorgu dizesi atılır: %s → %s', (url, expected) => {
  expect(pathWithoutQuery(url)).toBe(expected);
});
