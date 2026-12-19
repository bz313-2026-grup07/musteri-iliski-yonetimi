const { request, app, db, resetDb, tokenFor } = require('./helpers');

let satis;
let satis2;
let teknik;
let yonetim;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const create = (token, body) => request(app).post('/api/internal-tickets').set(auth(token)).send(body);
const patch = (token, id, body) => request(app).patch(`/api/internal-tickets/${id}`).set(auth(token)).send(body);
const list = (q, token = teknik) => request(app).get(`/api/internal-tickets${q}`).set(auth(token));
const subjects = (res) => res.body.data.map((t) => t.subject);

beforeAll(async () => {
  await resetDb();
  [satis, satis2, teknik, yonetim] = await Promise.all(['satis', 'satis2', 'teknik', 'yonetim'].map(tokenFor));
});
afterAll(() => db.destroy());

describe('Şirket içi talepler', () => {
  let printer;

  test('her çalışan talep açabilir; varsayılan kategori bilgi işlem, öncelik normal', async () => {
    const res = await create(satis, { subject: 'Yazıcı çalışmıyor', description: '2. kattaki yazıcı kâğıt sıkıştırıyor' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      subject: 'Yazıcı çalışmıyor', category: 'bilgi_islem', priority: 'normal', status: 'acik',
      created_by_name: 'Satış Demo 1', assigned_to: null, comment_count: 0, comments: [],
    });
    printer = res.body.data;
    const log = await db('audit_logs').where({ entity: 'internal_tickets', action: 'create' }).first();
    expect(Number(log.entity_id)).toBe(printer.id);
  });

  test('hatalı veri 400, oturumsuz istek 401', async () => {
    const res = await create(satis, { subject: 'ab', category: 'muhasebe', priority: 'acil' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field).sort()).toEqual(['category', 'priority', 'subject']);
    expect((await request(app).post('/api/internal-tickets').send({ subject: 'Deneme' })).status).toBe(401);
    expect((await request(app).get('/api/internal-tickets')).status).toBe(401);
  });

  test('atanabilecek çalışanlar: yalnızca aktifler, e-posta dönmez', async () => {
    await db('users').where({ email: 'satis2@pracrm.test' }).update({ is_active: false });
    const res = await request(app).get('/api/internal-tickets/assignees').set(auth(satis));
    expect(res.body.data.map((u) => u.full_name)).toEqual(['Satış Demo 1', 'Teknik Demo', 'Yönetici Demo']);
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['full_name', 'id', 'role']);
    await db('users').where({ email: 'satis2@pracrm.test' }).update({ is_active: true });
  });

  test('pasif veya olmayan kullanıcıya atanamaz', async () => {
    await db('users').where({ email: 'satis2@pracrm.test' }).update({ is_active: false });
    const passive = await db('users').where({ email: 'satis2@pracrm.test' }).first('id');
    expect((await create(teknik, { subject: 'İzin formu', assignedTo: passive.id })).status).toBe(400);
    expect((await create(teknik, { subject: 'İzin formu', assignedTo: 9999 })).status).toBe(400);
    await db('users').where({ id: passive.id }).update({ is_active: true });
  });

  test('yalnızca açan, atanan veya yönetim değiştirebilir (403)', async () => {
    const teknikUser = await db('users').where({ email: 'teknik@pracrm.test' }).first('id');
    expect((await patch(satis2, printer.id, { priority: 'yuksek' })).status).toBe(403);
    // Açan kişi bilgi işleme atar; atanan kişi artık durumu değiştirebilir.
    expect((await patch(satis, printer.id, { assignedTo: teknikUser.id, priority: 'yuksek' })).status).toBe(200);
    const res = await patch(teknik, printer.id, { status: 'islemde' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'islemde', assigned_to_name: 'Teknik Demo', closed_at: null });
    expect((await patch(yonetim, printer.id, { category: 'idari' })).status).toBe(200);
  });

  test('tamamlanınca kapanış zamanı yazılır, yeniden açılınca silinir', async () => {
    const done = await patch(teknik, printer.id, { status: 'tamamlandi' });
    expect(done.body.data.closed_at).not.toBeNull();
    const reopened = await patch(teknik, printer.id, { status: 'acik' });
    expect(reopened.body.data.closed_at).toBeNull();
    const log = await db('audit_logs').where({ entity: 'internal_tickets', action: 'update' }).orderBy('id', 'desc').first();
    expect(log.meta.status).toEqual({ from: 'tamamlandi', to: 'acik' });
  });

  test('herkes yorum yazabilir; yorumlar sırayla döner', async () => {
    const r1 = await request(app).post(`/api/internal-tickets/${printer.id}/comments`).set(auth(satis2)).send({ body: 'Bende de aynı sorun var' });
    expect(r1.status).toBe(201);
    await request(app).post(`/api/internal-tickets/${printer.id}/comments`).set(auth(teknik)).send({ body: 'Toner değiştirildi' });
    expect((await request(app).post(`/api/internal-tickets/${printer.id}/comments`).set(auth(teknik)).send({ body: ' ' })).status).toBe(400);
    const res = await request(app).get(`/api/internal-tickets/${printer.id}`).set(auth(satis));
    expect(res.body.data.comments.map((c) => [c.user_name, c.body])).toEqual([
      ['Satış Demo 2', 'Bende de aynı sorun var'], ['Teknik Demo', 'Toner değiştirildi'],
    ]);
    expect(res.body.data.comment_count).toBe(2);
  });

  test('olmayan talep 404', async () => {
    expect((await request(app).get('/api/internal-tickets/9999').set(auth(teknik))).status).toBe(404);
    expect((await patch(yonetim, 9999, { status: 'acik' })).status).toBe(404);
    expect((await request(app).get('/api/internal-tickets/abc').set(auth(teknik))).status).toBe(404);
  });

  test('liste: açık işler ve yüksek öncelik önce; filtreler çalışır', async () => {
    await create(satis2, { subject: 'Yeni çalışan hesabı', category: 'insan_kaynaklari', priority: 'dusuk' });
    await create(satis2, { subject: 'VPN bağlanmıyor', priority: 'yuksek' });
    const done = await create(teknik, { subject: 'Klavye değişimi' });
    await patch(teknik, done.body.data.id, { status: 'tamamlandi' });

    // İkisi de açık ve yüksek öncelikli: daha yeni olan önce.
    expect(subjects(await list(''))).toEqual(['VPN bağlanmıyor', 'Yazıcı çalışmıyor', 'Yeni çalışan hesabı', 'Klavye değişimi']);
    expect(subjects(await list('?status=acik,islemde&priority=yuksek'))).toEqual(['VPN bağlanmıyor', 'Yazıcı çalışmıyor']);
    expect(subjects(await list('?assignedTo=me'))).toEqual(['Yazıcı çalışmıyor']);
    expect(subjects(await list('?createdBy=me', satis2))).toEqual(['VPN bağlanmıyor', 'Yeni çalışan hesabı']);
    expect(subjects(await list('?q=vpn'))).toEqual(['VPN bağlanmıyor']);
    expect((await list('?status=bilinmiyor')).status).toBe(400);
  });
});
