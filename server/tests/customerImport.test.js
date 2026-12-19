// Müşteri aktarımı (#22): toplu CSV aktarımı ve API anahtarıyla sürekli eşitleme. Testlerde yalnızca sahte veri kullanılır.
const { request, app, db, resetDb, tokenFor } = require('./helpers');

const API_KEY = process.env.INTEGRATION_API_KEY;
let teknik;
let satis;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const upload = (content, name = 'musteriler.csv', token = teknik) => request(app)
  .post('/api/imports/customers').set(auth(token)).attach('file', Buffer.from(content, 'utf8'), name);
const sync = (customers, key = API_KEY) => {
  const req = request(app).post('/api/integrations/customers');
  if (key) req.set('x-api-key', key);
  return req.send({ customers });
};
const customer = (sourceId) => db('customers').where({ source_id: sourceId }).first();
const customerCount = async () => Number((await db('customers').count('* as n').first()).n);

// Satır 2, 3 ve 8 geçerli; 4-7 hatalı (kısa ad, bozuk e-posta, boş numara, dosyada tekrar eden numara).
const FIRST = [
  'Müşteri No;Ad Soyad;Firma;E-posta;Telefon;Şehir;Temsilci',
  'M-1;Ahmet Yılmaz;Yılmaz Ltd.;AHMET@ornek.test;0532 111 22 33;İstanbul;satis1@pracrm.test',
  'M-2;Ayşe Kaya;;ayse@ornek.test;;Ankara;102',
  'M-3;X;;;;;',
  'M-4;Mehmet Demir;;bozuk-eposta;;;',
  ';İsimsiz Müşteri;;;;;',
  'M-1;Ahmet Tekrar;;;;;',
  'M-5;Zeynep Ak;;;;;bilinmeyen@ornek.test',
].join('\n');

beforeAll(async () => {
  await resetDb();
  [teknik, satis] = await Promise.all(['teknik', 'satis'].map(tokenFor));
});
afterAll(() => db.destroy());

describe('Toplu müşteri aktarımı (CSV)', () => {
  let firstJob;

  test('geçerli satırlar eklenir; rapor eklenen, güncellenen ve reddedilen sayılarını verir', async () => {
    const res = await upload(FIRST);
    expect(res.status).toBe(201);
    firstJob = res.body.data;
    expect(firstJob).toMatchObject({
      type: 'customers', status: 'completed', total_rows: 7, success_rows: 3, failed_rows: 4,
      summary: { inserted: 3, updated: 0, unchanged: 0, unmatchedOwners: 1, unknownOwners: ['bilinmeyen@ornek.test'] },
    });
    expect(await customerCount()).toBe(3);
  });

  test('alanlar doğru yazılır; temsilci e-posta veya dahili numarayla eşleşir', async () => {
    expect(await customer('M-1')).toMatchObject({
      name: 'Ahmet Yılmaz', company: 'Yılmaz Ltd.', email: 'ahmet@ornek.test', phone: '0532 111 22 33', city: 'İstanbul', owner_id: 2,
    });
    expect(await customer('M-2')).toMatchObject({ company: null, phone: null, owner_id: 3 });
    expect(await customer('M-5')).toMatchObject({ owner_id: null });
  });

  test('reddedilen satırlar satır numarası ve gerekçesiyle listelenir', async () => {
    const res = await request(app).get(`/api/imports/${firstJob.id}/errors`).set(auth(teknik));
    const byRow = Object.fromEntries(res.body.data.map((e) => [e.row_number, e.reason]));
    expect(Object.keys(byRow).map(Number)).toEqual([4, 5, 6, 7]);
    expect(byRow[4]).toMatch(/Ad\/unvan en az 2/);
    expect(byRow[5]).toMatch(/Geçersiz e-posta/);
    expect(byRow[6]).toMatch(/Müşteri numarası boş/);
    expect(byRow[7]).toMatch(/"M-1" daha önce geçti \(satır 2\)/);
    expect(res.body.data.find((e) => e.row_number === 7).raw[1]).toEqual(['Ad Soyad', 'Ahmet Tekrar']);
  });

  test('aynı dosya ikinci kez aktarılınca müşteri sayısı ve kayıtlar değişmez', async () => {
    const before = await customer('M-1');
    const res = await upload(FIRST);
    expect(res.body.data).toMatchObject({ success_rows: 0, failed_rows: 4, summary: { inserted: 0, updated: 0, unchanged: 3 } });
    expect(await customerCount()).toBe(3);
    expect((await customer('M-1')).updated_at).toEqual(before.updated_at);
  });

  test('değişen kayıt güncellenir, yeni kayıt eklenir; dosyada sütunu olmayan alanlara dokunulmaz', async () => {
    const res = await upload('Müşteri No,Ad Soyad,Firma,Şehir\nM-1,Ahmet Yılmaz,Yılmaz Ltd.,Bursa\nM-2,Ayşe Kaya,Kaya Tekstil,Ankara\nM-6,Ali Veli,,İzmir\n');
    expect(res.body.data.summary).toMatchObject({ inserted: 1, updated: 2, unchanged: 0 });
    expect(await customer('M-1')).toMatchObject({ city: 'Bursa', email: 'ahmet@ornek.test', phone: '0532 111 22 33', owner_id: 2 });
    expect(await customer('M-2')).toMatchObject({ company: 'Kaya Tekstil', owner_id: 3 });
  });

  test('dosyadaki boş hücre alanı temizler', async () => {
    const res = await upload('Müşteri No;Ad Soyad;Firma\nM-2;Ayşe Kaya;\n');
    expect(res.body.data.summary).toMatchObject({ updated: 1 });
    expect(await customer('M-2')).toMatchObject({ company: null, city: 'Ankara' });
  });

  test('zorunlu sütun eksikse 400 ve aktarım kaydı açılmaz', async () => {
    const before = Number((await db('import_jobs').count('* as n').first()).n);
    const res = await upload('Ad Soyad;Telefon\nAhmet;0532\n');
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toEqual(['sourceId']);
    expect(Number((await db('import_jobs').count('* as n').first()).n)).toBe(before);
  });

  test('satış rolü 403, oturumsuz 401', async () => {
    expect((await upload(FIRST, 'a.csv', satis)).status).toBe(403);
    expect((await request(app).post('/api/imports/customers').attach('file', Buffer.from(FIRST), 'a.csv')).status).toBe(401);
  });
});

describe('Sürekli aktarım (API anahtarı)', () => {
  test('anahtarsız, yanlış anahtarlı veya kullanıcı oturumuyla yapılan istek 401', async () => {
    expect((await sync([{ sourceId: 'X', name: 'Deneme' }], null)).status).toBe(401);
    expect((await sync([{ sourceId: 'X', name: 'Deneme' }], 'yanlis-anahtar')).status).toBe(401);
    const withJwt = await request(app).post('/api/integrations/customers').set(auth(teknik)).send({ customers: [{ sourceId: 'X', name: 'Deneme' }] });
    expect(withJwt.status).toBe(401);
    expect(await customer('X')).toBeUndefined();
  });

  test('yeni kayıt eklenir, mevcut kayıt yalnızca gönderilen alanlarla güncellenir', async () => {
    const res = await sync([
      { sourceId: 'M-1', name: 'Ahmet Yılmaz', phone: '0532 999 00 00' },
      { sourceId: 7001, name: 'Yeni Müşteri', email: 'Yeni@Ornek.test', owner: '101' },
    ]);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ total: 2, inserted: 1, updated: 1, unchanged: 0, rejected: [] });
    expect(await customer('M-1')).toMatchObject({ phone: '0532 999 00 00', city: 'Bursa', email: 'ahmet@ornek.test', owner_id: 2 });
    expect(await customer('7001')).toMatchObject({ name: 'Yeni Müşteri', email: 'yeni@ornek.test', owner_id: 2 });
  });

  test('aynı istek tekrar gelince hiçbir kayıt değişmez', async () => {
    const res = await sync([{ sourceId: 'M-1', name: 'Ahmet Yılmaz', phone: '0532 999 00 00' }]);
    expect(res.body.data).toMatchObject({ inserted: 0, updated: 0, unchanged: 1 });
  });

  test('null gönderilen alan temizlenir; eşleşmeyen temsilci mevcut temsilciyi silmez', async () => {
    const res = await sync([{ sourceId: 'M-1', name: 'Ahmet Yılmaz', phone: null, owner: 'yok@ornek.test' }]);
    expect(res.body.data).toMatchObject({ updated: 1 });
    expect(await customer('M-1')).toMatchObject({ phone: null, owner_id: 2 });
  });

  test('hatalı kayıtlar reddedilir, diğerleri işlenir; reddedilenler sırasıyla döner', async () => {
    const before = await customerCount();
    const res = await sync([
      { sourceId: 'API-2', name: 'Geçerli Kayıt' },
      { sourceId: 'API-3', name: 'Y' },
      { sourceId: 'API-2', name: 'Tekrar Eden' },
      { name: 'Numarasız' },
      { sourceId: 'API-4', name: 'Bozuk', email: 'olmaz', city: 42 },
    ]);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ total: 5, inserted: 1 });
    expect(res.body.data.rejected.map((r) => [r.index, r.sourceId])).toEqual([[1, 'API-3'], [2, 'API-2'], [3, null], [4, 'API-4']]);
    expect(res.body.data.rejected[1].reason).toMatch(/daha önce geçti \(1\. kayıt\)/);
    expect(res.body.data.rejected[3].reason).toMatch(/Şehir metin olmalı/);
    expect(res.body.data.rejected[3].reason).toMatch(/Geçersiz e-posta/);
    expect(await customerCount()).toBe(before + 1);
  });

  test('istek gövdesi hatalıysa 400', async () => {
    expect((await request(app).post('/api/integrations/customers').set('x-api-key', API_KEY).send({ customers: 'x' })).status).toBe(400);
    expect((await sync([])).status).toBe(400);
    const tooMany = Array.from({ length: 1001 }, (_, i) => ({ sourceId: `T-${i}`, name: 'Çok Fazla' }));
    expect((await sync(tooMany)).status).toBe(400);
  });

  test('her istek aktarım geçmişine ve denetim kaydına yazılır', async () => {
    const res = await request(app).get('/api/imports?type=customers').set(auth(teknik));
    const apiJobs = res.body.data.filter((j) => j.file_name === 'API (sürekli aktarım)');
    expect(apiJobs.length).toBe(4);
    expect(apiJobs[0]).toMatchObject({ started_by: null, status: 'completed' });
    const log = await db('audit_logs').where({ action: 'import', entity_id: String(apiJobs[0].id) }).first();
    expect(log).toMatchObject({ user_id: null });
    expect(log.meta.source).toBe('api');
  });
});
