const { request, app, db, resetDb, tokenFor } = require('./helpers');

// Testler gerçek "bugün"e göre çalışır; gün sınırı İstanbul saatine göre kurulur.
// Türkiye 2016'dan beri yıl boyu UTC+3 kullanır.
const istanbulDay = (offset = 0) => {
  const d = new Date(Date.now() + offset * 86400000);
  return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
};
const at = (offset, time) => `${istanbulDay(offset)}T${time}+03:00`;

let satis;
let satis2;
let teknik;
let customer;
const ids = {};

async function addInteraction(userId, followUpAt, extra = {}) {
  const [row] = await db('interactions').insert({
    customer_id: customer.id,
    user_id: userId,
    occurred_at: at(-30, '10:00:00'),
    note: 'Takip notu',
    follow_up_at: followUpAt,
    ...extra,
  }).returning('id');
  return row.id;
}

const get = (token, path = '') => request(app).get(`/api/notifications${path}`).set('Authorization', `Bearer ${token}`);
const patchInteraction = (token, id, body) => request(app)
  .patch(`/api/interactions/${id}`).set('Authorization', `Bearer ${token}`).send(body);

beforeAll(async () => {
  await resetDb();
  [satis, satis2, teknik] = await Promise.all([tokenFor('satis'), tokenFor('satis2'), tokenFor('teknik')]);
  [customer] = await db('customers').insert({ name: 'Ahmet Yılmaz', company: 'Yılmaz Bilişim', phone: '05321234567' }).returning('*');
  const other = (await db('customers').insert({ name: 'Ayşe Kaya' }).returning('*'))[0];

  // satis1 (id 2) takipleri
  ids.overdueOld = await addInteraction(2, at(-5, '09:00:00'));
  ids.overdueYesterdayLate = await addInteraction(2, at(-1, '23:59:00'));
  ids.todayEarly = await addInteraction(2, at(0, '00:00:00'));
  ids.todayLate = await addInteraction(2, at(0, '23:30:00'));
  ids.upcoming = await addInteraction(2, at(3, '14:00:00'));
  ids.farFuture = await addInteraction(2, at(10, '14:00:00'));
  ids.done = await addInteraction(2, at(-2, '09:00:00'), { follow_up_done_at: new Date() });
  ids.noFollowUp = await addInteraction(2, null);
  // satis2 (id 3) takibi: satis1'in listesinde görünmemeli
  ids.otherUser = await addInteraction(3, at(0, '10:00:00'));

  // Biletler: teknik (id 4)
  await db('tickets').insert([
    { customer_id: customer.id, subject: 'Bana atanmış açık', status: 'acik', assigned_to: 4 },
    { customer_id: other.id, subject: 'Bana atanmış, cevap bekleniyor', status: 'cevap_bekleniyor', assigned_to: 4 },
    { customer_id: other.id, subject: 'Bana atanmış, tamamlandı', status: 'tamamlandi', assigned_to: 4 },
    { customer_id: other.id, subject: 'Başkasına atanmış', status: 'acik', assigned_to: 1 },
    { customer_id: other.id, subject: 'Atanmamış', status: 'acik' },
  ]);

  // Teklifler: satis1 (id 2)
  await db('offers').insert([
    { customer_id: customer.id, user_id: 2, title: 'Eski sunulmuş', amount: 45000, status: 'sunuldu', offer_date: istanbulDay(-10) },
    { customer_id: customer.id, user_id: 2, title: 'Tam 7 gün', amount: 1000, status: 'sunuldu', offer_date: istanbulDay(-7) },
    // Sınırın hemen altı: 6 gündür bekleyen teklif henüz hatırlatılmaz.
    { customer_id: customer.id, user_id: 2, title: '6 gün', amount: 1000, status: 'sunuldu', offer_date: istanbulDay(-6) },
    { customer_id: customer.id, user_id: 2, title: 'Yeni sunulmuş', amount: 1000, status: 'sunuldu', offer_date: istanbulDay(-2) },
    { customer_id: customer.id, user_id: 2, title: 'Hazırlanıyor', amount: 1000, status: 'hazirlandi', offer_date: istanbulDay(-20) },
    { customer_id: customer.id, user_id: 2, title: 'Onaylandı', amount: 1000, status: 'onaylandi', offer_date: istanbulDay(-20) },
    { customer_id: other.id, user_id: 3, title: 'Başkasının teklifi', amount: 1000, status: 'sunuldu', offer_date: istanbulDay(-20) },
  ]);
});

afterAll(() => db.destroy());

describe('Bildirimler', () => {
  test('oturumsuz istek 401', async () => {
    expect((await request(app).get('/api/notifications')).status).toBe(401);
    expect((await request(app).get('/api/notifications/count')).status).toBe(401);
  });

  test('takipler İstanbul gününe göre gecikmiş, bugün ve yaklaşan olarak ayrılır', async () => {
    const res = await get(satis);
    expect(res.status).toBe(200);
    const { overdue, today, upcoming } = res.body.data.followUps;

    expect(overdue.map((i) => i.id)).toEqual([ids.overdueOld, ids.overdueYesterdayLate]);
    // Gece 00:00 ve 23:30 aynı güne aittir.
    expect(today.map((i) => i.id)).toEqual([ids.todayEarly, ids.todayLate]);
    // 7 günden uzak takip listelenmez.
    expect(upcoming.map((i) => i.id)).toEqual([ids.upcoming]);
    expect(today[0]).toMatchObject({ customer_name: 'Ahmet Yılmaz', customer_phone: '05321234567' });
  });

  test('tamamlanmış, takipsiz ve başka temsilcinin takipleri görünmez', async () => {
    const { body } = await get(satis);
    const all = Object.values(body.data.followUps).flat().map((i) => i.id);
    expect(all).not.toContain(ids.done);
    expect(all).not.toContain(ids.noFollowUp);
    expect(all).not.toContain(ids.otherUser);

    const other = await get(satis2);
    expect(other.body.data.followUps.today.map((i) => i.id)).toEqual([ids.otherUser]);
  });

  test('yalnızca bana atanmış açık biletler listelenir', async () => {
    const { body } = await get(teknik);
    expect(body.data.tickets.map((t) => t.subject)).toEqual(['Bana atanmış açık']);
    expect(body.data.tickets[0].ticket_no).toMatch(/^TKT-\d{6}$/);
    expect(body.meta.counts).toMatchObject({ tickets: 1, overdue: 0, today: 0, offers: 0, total: 1 });
  });

  test('7 gün ve daha uzun süredir yanıt bekleyen kendi tekliflerim listelenir', async () => {
    const { body } = await get(satis);
    expect(body.data.offers.map((o) => o.title)).toEqual(['Eski sunulmuş', 'Tam 7 gün']);
    expect(body.data.offers[0]).toMatchObject({
      amount: 45000, currency: 'TRY', waiting_days: 10, offer_date: istanbulDay(-10),
    });
    expect(body.meta.offerStaleDays).toBe(7);
  });

  test('sayılar listelerle tutarlıdır ve /count aynı sonucu verir', async () => {
    const { body } = await get(satis);
    expect(body.meta.counts).toEqual({ overdue: 2, today: 2, tickets: 0, offers: 2, total: 6 });

    const count = await get(satis, '/count');
    expect(count.status).toBe(200);
    expect(count.body.data).toEqual(body.meta.counts);
  });
});

describe('Takibi tamamlama', () => {
  test('takip tamamlanınca bildirimlerden düşer ve takip listelerinde görünmez', async () => {
    const res = await patchInteraction(satis, ids.overdueOld, { followUpDone: true });
    expect(res.status).toBe(200);
    expect(res.body.data.follow_up_done_at).not.toBeNull();

    const { body } = await get(satis);
    expect(body.data.followUps.overdue.map((i) => i.id)).toEqual([ids.overdueYesterdayLate]);
    expect(body.meta.counts.overdue).toBe(1);

    const overdueList = await request(app).get('/api/interactions?followUp=overdue&userId=me')
      .set('Authorization', `Bearer ${satis}`);
    expect(overdueList.body.data.map((i) => i.id)).not.toContain(ids.overdueOld);

    const log = await db('audit_logs').where({ entity: 'interactions', entity_id: ids.overdueOld, action: 'update' }).first();
    expect(log.meta.fields).toEqual(['followUpDone']);
  });

  test('takip tarihi yeniden planlanırsa hatırlatma tekrar açılır', async () => {
    const res = await patchInteraction(satis, ids.overdueOld, { followUpAt: at(0, '15:00:00') });
    expect(res.status).toBe(200);
    expect(res.body.data.follow_up_done_at).toBeNull();

    const { body } = await get(satis);
    expect(body.data.followUps.today.map((i) => i.id)).toContain(ids.overdueOld);
  });

  test('tamamlandı işareti geri alınabilir', async () => {
    await patchInteraction(satis, ids.todayLate, { followUpDone: true });
    const res = await patchInteraction(satis, ids.todayLate, { followUpDone: false });
    expect(res.status).toBe(200);
    expect(res.body.data.follow_up_done_at).toBeNull();
  });

  test('başka temsilcinin takibi tamamlanamaz (403), teknik rol tamamlayamaz (403)', async () => {
    expect((await patchInteraction(satis2, ids.todayEarly, { followUpDone: true })).status).toBe(403);
    expect((await patchInteraction(teknik, ids.todayEarly, { followUpDone: true })).status).toBe(403);
    const row = await db('interactions').where({ id: ids.todayEarly }).first();
    expect(row.follow_up_done_at).toBeNull();
  });

  test('takip tarihi olmayan not tamamlanamaz, geçersiz değer reddedilir (400)', async () => {
    const res = await patchInteraction(satis, ids.noFollowUp, { followUpDone: true });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/takip tarihi yok/);
    expect((await patchInteraction(satis, ids.todayEarly, { followUpDone: 'evet' })).status).toBe(400);
  });
});
