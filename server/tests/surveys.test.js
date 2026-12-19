const { request, app, db, resetDb, tokenFor } = require('./helpers');

let satis;
let teknik;
let yonetim;
let ahmet;
let ayse;
let ahmetTicket;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const create = (token, body) => request(app).post('/api/surveys').set(auth(token)).send(body);
const list = (q, token = satis) => request(app).get(`/api/surveys${q}`).set(auth(token));

beforeAll(async () => {
  await resetDb();
  [satis, teknik, yonetim] = await Promise.all(['satis', 'teknik', 'yonetim'].map(tokenFor));
  [ahmet] = await db('customers').insert({ name: 'Ahmet Yılmaz' }).returning('*');
  [ayse] = await db('customers').insert({ name: 'Ayşe Kaya' }).returning('*');
  [ahmetTicket] = await db('tickets').insert({ ticket_no: 'T-2026-0001', subject: 'Fatura ekranı açılmıyor', customer_id: ahmet.id }).returning('*');
});
afterAll(() => db.destroy());

describe('Müşteri anketleri', () => {
  test('teknik ekip bilet sonrası puanı kaydeder', async () => {
    const res = await create(teknik, { customerId: ahmet.id, ticketId: ahmetTicket.id, score: 5, comment: 'Çok hızlı çözüldü' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      customer_name: 'Ahmet Yılmaz', ticket_no: 'T-2026-0001', score: 5, channel: 'telefon', collected_by_name: 'Teknik Demo',
    });
  });

  test('puan 1-5 arası tam sayı olmalı; bilet müşteriye ait olmalı (400)', async () => {
    expect((await create(satis, { customerId: ahmet.id, score: 6 })).status).toBe(400);
    expect((await create(satis, { customerId: ahmet.id, score: 3.5 })).status).toBe(400);
    expect((await create(satis, { customerId: 9999, score: 3 })).status).toBe(400);
    const wrong = await create(satis, { customerId: ayse.id, ticketId: ahmetTicket.id, score: 3 });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error).toMatch(/bu müşteriye ait değil/);
    expect((await request(app).post('/api/surveys').send({ customerId: ahmet.id, score: 3 })).status).toBe(401);
  });

  test('özet: ortalama, memnuniyet oranı ve dağılım; puan filtresi özeti değiştirmez', async () => {
    for (const score of [4, 2, 1]) await create(satis, { customerId: ayse.id, score, channel: 'eposta' });
    const res = await list('?score=1');
    expect(res.body.data.map((s) => s.score)).toEqual([1]);
    // 5 + 4 + 2 + 1 = 12 / 4 = 3; memnun (4-5) 2/4 = %50
    expect(res.body.meta.summary).toEqual({ count: 4, average: 3, satisfiedPercent: 50, distribution: { 1: 1, 2: 1, 3: 0, 4: 1, 5: 1 } });
    expect((await list(`?customerId=${ayse.id}`)).body.meta.summary.count).toBe(3);
  });

  test('tarih aralığı İstanbul gününe göre: 23:30 (UTC 20:30) aynı güne sayılır', async () => {
    await create(satis, { customerId: ahmet.id, score: 3, collectedAt: '2026-11-10T20:30:00Z' });
    expect((await list('?from=2026-11-10&to=2026-11-10')).body.data.map((s) => s.score)).toEqual([3]);
    expect((await list('?from=2026-11-11&to=2026-11-11')).body.data).toEqual([]);
  });

  test('sonucu yalnızca yönetim siler (403 / 204 / 404)', async () => {
    const { id } = (await list('?score=1')).body.data[0];
    expect((await request(app).delete(`/api/surveys/${id}`).set(auth(teknik))).status).toBe(403);
    expect((await request(app).delete(`/api/surveys/${id}`).set(auth(yonetim))).status).toBe(204);
    expect((await request(app).get(`/api/surveys/${id}`).set(auth(satis))).status).toBe(404);
    const log = await db('audit_logs').where({ entity: 'surveys', action: 'delete' }).first();
    expect(log.meta).toEqual({ customer_id: ayse.id, score: 1 });
  });
});
