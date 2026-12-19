const { request, app, db, resetDb, tokenFor } = require('./helpers');

let satis;
let teknik;
let yonetim;
let ahmet;
let ayse;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const create = (token, body) => request(app).post('/api/hosting').set(auth(token)).send(body);
const patch = (token, id, body) => request(app).patch(`/api/hosting/${id}`).set(auth(token)).send(body);
const list = (q, token = satis) => request(app).get(`/api/hosting${q}`).set(auth(token));
const names = (res) => res.body.data.map((h) => h.name);

// İstanbul'a göre bugünden n gün sonrası
function day(n) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

beforeAll(async () => {
  await resetDb();
  [satis, teknik, yonetim] = await Promise.all(['satis', 'teknik', 'yonetim'].map(tokenFor));
  [ahmet] = await db('customers').insert({ name: 'Ahmet Yılmaz', company: 'Yılmaz E-Ticaret' }).returning('*');
  [ayse] = await db('customers').insert({ name: 'Ayşe Kaya', company: 'Kaya Tekstil' }).returning('*');
});
afterAll(() => db.destroy());

describe('Hosting takibi', () => {
  let hosting;

  test('teknik ekip hizmet ekler; kalan gün hesaplanır, fiyat sayı döner', async () => {
    const res = await create(teknik, {
      customerId: ahmet.id, kind: 'hosting', name: 'yilmaz.com.tr hosting', provider: 'Natro',
      startDate: day(-335), endDate: day(30), price: 2400.5, autoRenew: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      customer_name: 'Ahmet Yılmaz', name: 'yilmaz.com.tr hosting', end_date: day(30), days_left: 30,
      price: 2400.5, currency: 'TRY', auto_renew: true,
    });
    hosting = res.body.data;
  });

  test('satış rolü görür ama ekleyemez, değiştiremez, silemez (403)', async () => {
    expect((await list('')).status).toBe(200);
    expect((await create(satis, { customerId: ahmet.id, name: 'Deneme', endDate: day(10) })).status).toBe(403);
    expect((await patch(satis, hosting.id, { name: 'Deneme' })).status).toBe(403);
    expect((await request(app).delete(`/api/hosting/${hosting.id}`).set(auth(satis))).status).toBe(403);
    expect((await request(app).get('/api/hosting')).status).toBe(401);
  });

  test('hatalı veri 400: bitiş başlangıçtan önce, takvimde olmayan gün, olmayan müşteri', async () => {
    const before = await create(teknik, { customerId: ahmet.id, name: 'SSL', startDate: '2026-05-01', endDate: '2026-04-01' });
    expect(before.status).toBe(400);
    expect(before.body.details[0].field).toBe('endDate');
    expect((await create(teknik, { customerId: ahmet.id, name: 'SSL', endDate: '2026-02-30' })).status).toBe(400);
    expect((await create(teknik, { customerId: 9999, name: 'SSL', endDate: day(5) })).status).toBe(400);
    // Güncellemede de kayıtlı başlangıç tarihiyle karşılaştırılır.
    expect((await patch(teknik, hosting.id, { endDate: day(-400) })).status).toBe(400);
  });

  test('durum filtresi ve sayaçlar: süresi dolmuş, 30 gün içinde, aktif', async () => {
    await create(teknik, { customerId: ayse.id, kind: 'alan_adi', name: 'kayatekstil.com', endDate: day(-3) });
    await create(teknik, { customerId: ayse.id, kind: 'ssl', name: 'kayatekstil.com SSL', endDate: day(0) });
    await create(teknik, { customerId: ahmet.id, kind: 'eposta', name: 'Kurumsal e-posta', endDate: day(31) });

    const all = await list('');
    expect(names(all)).toEqual(['kayatekstil.com', 'kayatekstil.com SSL', 'yilmaz.com.tr hosting', 'Kurumsal e-posta']);
    expect(all.body.meta).toMatchObject({ counts: { expired: 1, soon: 2, active: 1 }, warningDays: 30 });
    expect(names(await list('?state=expired'))).toEqual(['kayatekstil.com']);
    expect(names(await list('?state=soon'))).toEqual(['kayatekstil.com SSL', 'yilmaz.com.tr hosting']);
    expect(names(await list('?state=active'))).toEqual(['Kurumsal e-posta']);
    expect(names(await list(`?customerId=${ayse.id}&kind=ssl`))).toEqual(['kayatekstil.com SSL']);
    expect((await list('?q=kaya')).body.meta.counts).toEqual({ expired: 1, soon: 1, active: 0 });
  });

  test('yenileme: bitiş tarihi uzatılır, değişiklik denetim kaydına yazılır', async () => {
    const res = await patch(teknik, hosting.id, { endDate: day(395) });
    expect(res.status).toBe(200);
    expect(res.body.data.days_left).toBe(395);
    const log = await db('audit_logs').where({ entity: 'hosting_services', action: 'update' }).first();
    expect(log.meta.fields).toEqual(['endDate']);
  });

  test('silme ve olmayan kayıt 404', async () => {
    expect((await request(app).delete(`/api/hosting/${hosting.id}`).set(auth(yonetim))).status).toBe(204);
    expect((await request(app).get(`/api/hosting/${hosting.id}`).set(auth(satis))).status).toBe(404);
    expect((await patch(teknik, 9999, { name: 'Yok' })).status).toBe(404);
  });
});
