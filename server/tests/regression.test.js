// Regresyon testleri: düzeltilen her hata, aynı hatayı yeniden üretmeye çalışan bir testle birlikte gelir.
const { request, app, db, resetDb, tokenFor } = require('./helpers');

const auth = (t) => ({ Authorization: `Bearer ${t}` });
let satis;
let customer;

beforeAll(async () => {
  await resetDb();
  satis = await tokenFor('satis');
  [customer] = await db('customers').insert({ name: 'Ahmet Yılmaz' }).returning('*');
});

afterAll(() => db.destroy());

describe('H-1: takvimde olmayan tarih 500 sunucu hatası veriyordu', () => {
  // Kusur: teklif, bilet ve görüşme şemaları tarihi yalnızca "YYYY-AA-GG" biçimiyle denetliyordu.
  // Arıza: 2026-02-30 şemadan geçip PostgreSQL'e ulaşıyor ve istek 500 ile sonuçlanıyordu.
  test('teklif oluştururken 400 ve alan adı döner, kayıt açılmaz', async () => {
    const res = await request(app).post('/api/offers').set(auth(satis))
      .send({ customerId: customer.id, title: 'Kurulum', amount: 1000, offerDate: '2026-02-30' });
    expect(res.status).toBe(400);
    expect(res.body.details).toEqual([{ field: 'offerDate', message: 'Geçerli bir takvim tarihi girilmeli' }]);
    expect(await db('offers').count('* as n').first()).toEqual({ n: '0' });
  });

  test.each(['/api/offers', '/api/tickets', '/api/interactions'])('%s listesinde tarih filtresi 400 döner', async (path) => {
    for (const query of ['from=2026-02-30', 'to=2026-04-31']) {
      const res = await request(app).get(`${path}?${query}`).set(auth(satis));
      expect(res.status).toBe(400);
    }
  });

  test('sınırın geçerli tarafı çalışmaya devam eder: 2028-02-29 artık yıl', async () => {
    const res = await request(app).post('/api/offers').set(auth(satis))
      .send({ customerId: customer.id, title: 'Kurulum', amount: 1000, offerDate: '2028-02-29' });
    expect(res.status).toBe(201);
    expect(res.body.data.offer_date).toBe('2028-02-29');
  });
});
