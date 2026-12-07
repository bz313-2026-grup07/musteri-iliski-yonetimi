const { request, app, db, resetDb, tokenFor } = require('./helpers');

let satis;
let satis2;
let teknik;
let yonetim;
let ahmet;
let ayse;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const create = (token, body) => request(app).post('/api/interactions').set(auth(token)).send(body);
const list = (q, token = satis) => request(app).get(`/api/interactions${q}`).set(auth(token));
const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();

beforeAll(async () => {
  await resetDb();
  [satis, satis2, teknik, yonetim] = await Promise.all(
    ['satis', 'satis2', 'teknik', 'yonetim'].map(tokenFor),
  );
  [ahmet] = await db('customers').insert({ name: 'Ahmet Yılmaz', company: 'Yılmaz E-Ticaret' }).returning('*');
  [ayse] = await db('customers').insert({ name: 'Ayşe Kaya' }).returning('*');
});
afterAll(() => db.destroy());

describe('Görüşme notu ekleme', () => {
  test('tüm alanlarla eklenir, ekleyen kullanıcı ve müşteri adı döner', async () => {
    const res = await create(satis, {
      customerId: ahmet.id,
      occurredAt: '2026-11-20T10:00:00+03:00',
      channel: 'telefon',
      direction: 'gelen',
      durationSec: 420,
      note: '  Trendyol entegrasyonu için fiyat sordu.  ',
      outcome: 'Teklif istendi',
      followUpAt: '2026-11-22T10:00:00+03:00',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      customer_id: ahmet.id, customer_name: 'Ahmet Yılmaz', user_name: 'Satış Demo 1',
      channel: 'telefon', direction: 'gelen', duration_sec: 420,
      note: 'Trendyol entegrasyonu için fiyat sordu.', outcome: 'Teklif istendi',
    });
    expect(new Date(res.body.data.occurred_at).toISOString()).toBe('2026-11-20T07:00:00.000Z');

    const log = await db('audit_logs').where({ entity: 'interactions', action: 'create' }).first();
    expect(log.meta).toEqual({ customer_id: ahmet.id });
  });

  test('yalnızca müşteri ve notla eklenir: kanal telefon, tarih şimdi olur', async () => {
    const before = Date.now();
    const res = await create(satis, { customerId: ayse.id, note: 'Kısa bilgi verildi.' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ channel: 'telefon', direction: null, outcome: null, follow_up_at: null });
    expect(new Date(res.body.data.occurred_at).getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  test('doğrulama hataları -> 400 ve hatalı alanlar', async () => {
    const res = await create(satis, { channel: 'faks', direction: 'yan', durationSec: -5, note: '  ' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toEqual(
      expect.arrayContaining(['customerId', 'channel', 'direction', 'durationSec', 'note']),
    );
  });

  test('saat dilimi olmayan tarih ve görüşmeden önceki takip tarihi -> 400', async () => {
    expect((await create(satis, { customerId: ahmet.id, note: 'x', occurredAt: '2026-11-20T10:00' })).status).toBe(400);

    const res = await create(satis, {
      customerId: ahmet.id, note: 'x',
      occurredAt: '2026-11-20T10:00:00Z', followUpAt: '2026-11-19T10:00:00Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('followUpAt');

    // Tarih verilmeyince "şimdi" sayılır; geçmişteki takip tarihi yine reddedilir.
    expect((await create(satis, { customerId: ahmet.id, note: 'x', followUpAt: hoursFromNow(-2) })).status).toBe(400);
  });

  test('olmayan müşteri -> 400', async () => {
    expect((await create(satis, { customerId: 9999, note: 'x' })).status).toBe(400);
  });

  test('teknik rol not ekleyemez -> 403, oturumsuz -> 401', async () => {
    expect((await create(teknik, { customerId: ahmet.id, note: 'x' })).status).toBe(403);
    expect((await request(app).post('/api/interactions').send({})).status).toBe(401);
  });

  test('müşteri kartının zaman çizelgesinde görünür', async () => {
    const res = await request(app).get(`/api/customers/${ahmet.id}/timeline`).set(auth(teknik));
    const items = res.body.data.filter((r) => r.type === 'interaction');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: 'Teklif istendi', subtype: 'telefon', user_name: 'Satış Demo 1' });
  });
});

describe('Görüşme notu listeleme', () => {
  beforeAll(async () => {
    await create(satis2, {
      customerId: ahmet.id, channel: 'eposta', note: 'Teklif e-postayla gönderildi.',
      occurredAt: hoursFromNow(-1), followUpAt: hoursFromNow(48),
    });
  });

  const ids = (res) => res.body.data.map((i) => i.note);

  test('varsayılan: en yeni görüşme önce, sayfalama bilgisi; teknik rol de okuyabilir', async () => {
    const res = await list('', teknik);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(3);
    expect(ids(res)).toEqual(['Kısa bilgi verildi.', 'Teklif e-postayla gönderildi.', 'Trendyol entegrasyonu için fiyat sordu.']);
  });

  test('müşteri, kullanıcı ve kanala göre süzülür', async () => {
    expect((await list(`?customerId=${ayse.id}`)).body.meta.total).toBe(1);
    expect(ids(await list('?userId=me', satis2))).toEqual(['Teklif e-postayla gönderildi.']);
    expect((await list('?userId=2')).body.meta.total).toBe(2);
    expect(ids(await list('?channel=eposta'))).toEqual(['Teklif e-postayla gönderildi.']);
  });

  test('tarih aralığı İstanbul gününe göre', async () => {
    expect(ids(await list('?from=2026-11-20&to=2026-11-20'))).toEqual(['Trendyol entegrasyonu için fiyat sordu.']);
    expect((await list('?to=2026-11-19')).body.meta.total).toBe(0);
  });

  test('takip: bekleyen ve gecikmiş', async () => {
    expect(ids(await list('?followUp=pending'))).toEqual(['Teklif e-postayla gönderildi.']);
    expect(ids(await list('?followUp=overdue'))).toEqual(['Trendyol entegrasyonu için fiyat sordu.']);
  });

  test('geçersiz filtre -> 400; detay, olmayan kayıt -> 404', async () => {
    expect((await list('?channel=faks')).status).toBe(400);
    expect((await list('?followUp=yarin')).status).toBe(400);
    expect((await list('/1')).body.data.customer_name).toBe('Ahmet Yılmaz');
    expect((await list('/9999')).status).toBe(404);
    expect((await list('/abc')).status).toBe(404);
  });
});

describe('Görüşme notu güncelleme ve silme', () => {
  const patch = (token, id, body) => request(app).patch(`/api/interactions/${id}`).set(auth(token)).send(body);
  const del = (token, id) => request(app).delete(`/api/interactions/${id}`).set(auth(token));

  test('kendi notunu günceller; takip tarihini boşaltmak takibi kapatır', async () => {
    const res = await patch(satis, 1, { outcome: 'Teklif gönderildi', followUpAt: null });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ outcome: 'Teklif gönderildi', follow_up_at: null, note: 'Trendyol entegrasyonu için fiyat sordu.' });
    expect((await list('?followUp=overdue')).body.meta.total).toBe(0);
  });

  test('başka temsilcinin notunu değiştiremez ve silemez -> 403', async () => {
    expect((await patch(satis2, 1, { note: 'değişti' })).status).toBe(403);
    expect((await del(satis2, 1)).status).toBe(403);
  });

  test('yönetim herkesin notunu değiştirebilir', async () => {
    const res = await patch(yonetim, 1, { channel: 'toplanti' });
    expect(res.status).toBe(200);
    expect(res.body.data.channel).toBe('toplanti');
  });

  test('takip tarihi mevcut görüşme tarihinden önce olamaz -> 400', async () => {
    expect((await patch(satis, 1, { followUpAt: '2026-11-19T10:00:00Z' })).status).toBe(400);
    expect((await patch(satis, 1, {})).status).toBe(400);
  });

  test('teknik güncelleyemez -> 403, olmayan kayıt -> 404', async () => {
    expect((await patch(teknik, 1, { note: 'x' })).status).toBe(403);
    expect((await patch(satis, 9999, { note: 'x' })).status).toBe(404);
  });

  test('kendi notunu siler -> 204, kayıt ve silme izi', async () => {
    expect((await del(satis, 2)).status).toBe(204);
    expect(await db('interactions').where({ id: 2 }).first()).toBeUndefined();
    const log = await db('audit_logs').where({ entity: 'interactions', action: 'delete', entity_id: '2' }).first();
    expect(log.meta).toEqual({ customer_id: ayse.id });
    expect((await del(satis, 2)).status).toBe(404);
  });
});
