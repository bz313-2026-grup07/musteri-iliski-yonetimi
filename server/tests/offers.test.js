const { request, app, db, resetDb, tokenFor } = require('./helpers');

let satis;
let satis2;
let teknik;
let yonetim;
let ahmet;
let ayse;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const create = (token, body) => request(app).post('/api/offers').set(auth(token)).send(body);
const patch = (token, id, body) => request(app).patch(`/api/offers/${id}`).set(auth(token)).send(body);
const del = (token, id) => request(app).delete(`/api/offers/${id}`).set(auth(token));
const list = (q, token = satis) => request(app).get(`/api/offers${q}`).set(auth(token));
const titles = (res) => res.body.data.map((o) => o.title);

beforeAll(async () => {
  await resetDb();
  [satis, satis2, teknik, yonetim] = await Promise.all(['satis', 'satis2', 'teknik', 'yonetim'].map(tokenFor));
  [ahmet] = await db('customers').insert({ name: 'Ahmet Yılmaz', company: 'Yılmaz E-Ticaret' }).returning('*');
  [ayse] = await db('customers').insert({ name: 'Ayşe Kaya', company: 'Kaya Tekstil' }).returning('*');
});
afterAll(() => db.destroy());

describe('Teklif oluşturma', () => {
  test('teklif "hazırlandı" durumunda açılır, tutar sayı olarak döner', async () => {
    const res = await create(satis, {
      customerId: ahmet.id, title: 'Pazaryeri entegrasyon paketi', scope: 'Trendyol ve Hepsiburada entegrasyonu',
      amount: 45250.5, currency: 'TRY', offerDate: '2026-12-01',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      customer_name: 'Ahmet Yılmaz', user_name: 'Satış Demo 1', title: 'Pazaryeri entegrasyon paketi',
      amount: 45250.5, currency: 'TRY', offer_date: '2026-12-01', status: 'hazirlandi',
    });
    const log = await db('audit_logs').where({ entity: 'offers', action: 'create' }).first();
    expect(log.meta).toEqual({ customer_id: ahmet.id, amount: 45250.5, currency: 'TRY' });
  });

  test('yalnızca müşteri, başlık ve tutarla: para birimi TRY, tarih bugün (İstanbul)', async () => {
    const res = await create(satis, { customerId: ayse.id, title: 'Bakım sözleşmesi', amount: 12000 });
    expect(res.status).toBe(201);
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
    expect(res.body.data).toMatchObject({ currency: 'TRY', offer_date: today, scope: null });
  });

  test('istemci durum gönderse bile teklif hazırlandı olarak açılır', async () => {
    const res = await create(satis2, { customerId: ayse.id, title: 'Kurumsal web sitesi', amount: 80000, currency: 'EUR', status: 'onaylandi' });
    expect(res.body.data).toMatchObject({ status: 'hazirlandi', currency: 'EUR', user_name: 'Satış Demo 2' });
  });

  test('doğrulama hataları -> 400 ve hatalı alanlar', async () => {
    const res = await create(satis, { title: 'A', amount: -5, currency: 'GBP', offerDate: '01.12.2026' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toEqual(
      expect.arrayContaining(['customerId', 'title', 'amount', 'currency', 'offerDate']),
    );
    expect((await create(satis, { customerId: ahmet.id, title: 'Kuruş testi', amount: 10.555 })).status).toBe(400);
    expect((await create(satis, { customerId: ahmet.id, title: 'Metin tutar', amount: '1000' })).status).toBe(400);
  });

  test('olmayan müşteri -> 400; teknik rol -> 403; oturumsuz -> 401', async () => {
    expect((await create(satis, { customerId: 9999, title: 'Deneme', amount: 1 })).status).toBe(400);
    expect((await create(teknik, { customerId: ahmet.id, title: 'Deneme', amount: 1 })).status).toBe(403);
    expect((await request(app).post('/api/offers').send({})).status).toBe(401);
  });
});

describe('Teklif durum geçişleri', () => {
  test('hazırlandı -> sunuldu -> onaylandı; değişiklik denetim kaydına yazılır', async () => {
    let res = await patch(satis, 1, { status: 'sunuldu' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('sunuldu');

    res = await patch(satis, 1, { status: 'onaylandi' });
    expect(res.body.data.status).toBe('onaylandi');

    const log = await db('audit_logs').where({ entity: 'offers', action: 'update', entity_id: '1' }).orderBy('id', 'desc').first();
    expect(log.meta.status).toEqual({ from: 'sunuldu', to: 'onaylandi' });
  });

  test('izin verilmeyen geçişler -> 400', async () => {
    expect((await patch(satis, 2, { status: 'onaylandi' })).status).toBe(400); // hazırlandı -> onaylandı atlanamaz
    expect((await patch(satis, 1, { status: 'reddedildi' })).status).toBe(400); // kapanmış teklif
    expect((await patch(satis, 1, { status: 'hazirlandi' })).status).toBe(400);
    expect((await patch(satis, 2, { status: 'iptal' })).status).toBe(400);
  });

  test('sunulmuş teklifin içeriği değişmez, durumu değişebilir', async () => {
    await patch(satis, 2, { status: 'sunuldu' });
    const res = await patch(satis, 2, { amount: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch('hazırlandı');
    expect((await patch(satis, 2, { status: 'reddedildi' })).body.data.status).toBe('reddedildi');
  });
});

describe('Teklif güncelleme ve silme yetkisi', () => {
  test('hazırlandı durumundaki kendi teklifinin içeriğini günceller', async () => {
    const res = await patch(satis2, 3, { amount: 75000, title: 'Kurumsal web sitesi (revize)' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ amount: 75000, title: 'Kurumsal web sitesi (revize)', status: 'hazirlandi' });
  });

  test('başkasının teklifini değiştiremez ve silemez -> 403; yönetim değiştirebilir', async () => {
    expect((await patch(satis, 3, { amount: 1 })).status).toBe(403);
    expect((await del(satis, 3)).status).toBe(403);
    expect((await patch(yonetim, 3, { currency: 'USD' })).body.data.currency).toBe('USD');
  });

  test('boş gövde -> 400, teknik -> 403, olmayan teklif -> 404', async () => {
    expect((await patch(satis2, 3, {})).status).toBe(400);
    expect((await patch(teknik, 3, { amount: 1 })).status).toBe(403);
    expect((await patch(satis, 9999, { amount: 1 })).status).toBe(404);
  });

  test('sunulmuş teklif silinemez -> 400; hazırlandı durumundaki silinir -> 204', async () => {
    expect((await del(satis, 2)).status).toBe(400);
    expect((await del(satis2, 3)).status).toBe(204);
    expect((await list('/3')).status).toBe(404);
    const log = await db('audit_logs').where({ entity: 'offers', action: 'delete' }).first();
    expect(log.meta).toEqual({ customer_id: ayse.id, title: 'Kurumsal web sitesi (revize)' });
  });
});

describe('Teklif listeleme', () => {
  beforeAll(async () => {
    await create(satis2, { customerId: ahmet.id, title: 'Mobil uygulama', amount: 150000, offerDate: '2026-11-15' });
  });

  test('varsayılan: en yeni teklif tarihi önce; teknik rol de okuyabilir', async () => {
    const res = await list('', teknik);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(3);
    expect(titles(res).at(-1)).toBe('Mobil uygulama');
  });

  test('başlık, müşteri adı veya firmasıyla arama', async () => {
    expect(titles(await list('?q=mobil'))).toEqual(['Mobil uygulama']);
    expect(titles(await list('?q=kaya tekstil'))).toEqual(['Bakım sözleşmesi']);
  });

  test('durum (çoklu), müşteri, kullanıcı ve tarih filtreleri', async () => {
    expect(titles(await list('?status=onaylandi,reddedildi')).sort()).toEqual(['Bakım sözleşmesi', 'Pazaryeri entegrasyon paketi']);
    expect((await list(`?customerId=${ahmet.id}`)).body.meta.total).toBe(2);
    expect(titles(await list('?userId=me', satis2))).toEqual(['Mobil uygulama']);
    expect(titles(await list('?from=2026-11-01&to=2026-11-30'))).toEqual(['Mobil uygulama']);
  });

  test('geçersiz filtre -> 400; müşteri kartının zaman çizelgesinde görünür', async () => {
    expect((await list('?status=iptal')).status).toBe(400);
    expect((await list('?from=2026/11/01')).status).toBe(400);
    const res = await request(app).get(`/api/customers/${ahmet.id}/timeline`).set(auth(satis));
    expect(res.body.data.filter((r) => r.type === 'offer')).toHaveLength(2);
  });

  test('günün analizi paneli teklif sayılarını yeni kayıtlarla hesaplar', async () => {
    const res = await request(app).get('/api/dashboard/daily').set(auth(yonetim));
    expect(res.body.data.offers).toBeDefined();
  });
});
