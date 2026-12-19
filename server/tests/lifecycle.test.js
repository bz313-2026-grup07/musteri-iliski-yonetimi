const { request, app, db, resetDb, tokenFor } = require('./helpers');

let satis;
let teknik;
let yonetim;
let satisUser;
const c = {};

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const get = (q, token = yonetim) => request(app).get(`/api/lifecycle${q}`).set(auth(token));
const stageOf = (res) => Object.fromEntries(res.body.data.map((r) => [r.name, r.stage]));

beforeAll(async () => {
  await resetDb();
  [satis, teknik, yonetim] = await Promise.all(['satis', 'teknik', 'yonetim'].map(tokenFor));
  satisUser = await db('users').where({ email: 'satis1@pracrm.test' }).first('id');
  const names = ['Yeni Ltd', 'Görüşülen AŞ', 'Arayan Ltd', 'Teklifli AŞ', 'Kaybedilen Ltd', 'Onaylı AŞ', 'Faturalı Ltd', 'İptal Faturalı Ltd'];
  for (const name of names) {
    [c[name]] = await db('customers').insert({ name, owner_id: name.endsWith('AŞ') ? satisUser.id : null }).returning('*');
  }
  await db('interactions').insert({ customer_id: c['Görüşülen AŞ'].id, user_id: satisUser.id, channel: 'telefon', note: 'İlk görüşme' });
  await db('calls').insert({ customer_id: c['Arayan Ltd'].id, call_at: '2026-12-01T09:00:00Z', direction: 'gelen', duration_sec: 60 });
  await db('offers').insert([
    { customer_id: c['Teklifli AŞ'].id, title: 'Paket', amount: 100, status: 'sunuldu' },
    { customer_id: c['Teklifli AŞ'].id, title: 'Eski paket', amount: 100, status: 'reddedildi' },
    { customer_id: c['Kaybedilen Ltd'].id, title: 'Paket', amount: 100, status: 'reddedildi' },
    { customer_id: c['Onaylı AŞ'].id, title: 'Paket', amount: 100, status: 'onaylandi' },
  ]);
  await db('invoices').insert([
    { customer_id: c['Faturalı Ltd'].id, invoice_no: 'F-1', issue_date: '2026-12-01', amount: 10 },
    { customer_id: c['İptal Faturalı Ltd'].id, invoice_no: 'F-2', issue_date: '2026-12-01', amount: 10, status: 'iptal' },
  ]);
});
afterAll(() => db.destroy());

describe('Müşteri Yaşam Döngüsü (MYD)', () => {
  test('aşama kayıtlardan hesaplanır', async () => {
    const res = await get('?pageSize=100');
    expect(res.status).toBe(200);
    expect(stageOf(res)).toEqual({
      'Yeni Ltd': 'yeni',
      'Görüşülen AŞ': 'iletisimde',
      'Arayan Ltd': 'iletisimde',
      'Teklifli AŞ': 'teklif',
      'Kaybedilen Ltd': 'kaybedildi',
      'Onaylı AŞ': 'musteri',
      'Faturalı Ltd': 'musteri',
      'İptal Faturalı Ltd': 'yeni',
    });
    expect(res.body.meta.counts).toEqual({ yeni: 2, iletisimde: 2, teklif: 1, musteri: 2, kaybedildi: 1 });
  });

  test('aşama filtresi listeyi daraltır, sayaçlar tüm aşamaları göstermeye devam eder', async () => {
    const res = await get('?stage=musteri');
    expect(res.body.data.map((r) => r.name).sort()).toEqual(['Faturalı Ltd', 'Onaylı AŞ']);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.meta.counts.yeni).toBe(2);
  });

  test('"benim müşterilerim" ve arama sayaçlara da uygulanır', async () => {
    const mine = await get('?owner=me', satis);
    expect(mine.body.meta.counts).toEqual({ yeni: 0, iletisimde: 1, teklif: 1, musteri: 1, kaybedildi: 0 });
    expect((await get('?q=ltd')).body.meta.total).toBe(5);
  });

  test('teklif onaylanınca müşteri aşamasına geçer (ayrı alan güncellemesi gerekmez)', async () => {
    await db('offers').where({ customer_id: c['Teklifli AŞ'].id, status: 'sunuldu' }).update({ status: 'onaylandi' });
    expect(stageOf(await get('?q=Teklifli'))).toEqual({ 'Teklifli AŞ': 'musteri' });
  });

  test('teknik rol göremez (403), geçersiz aşama 400, oturumsuz 401', async () => {
    expect((await get('', teknik)).status).toBe(403);
    expect((await get('?stage=vip')).status).toBe(400);
    expect((await request(app).get('/api/lifecycle')).status).toBe(401);
  });
});
