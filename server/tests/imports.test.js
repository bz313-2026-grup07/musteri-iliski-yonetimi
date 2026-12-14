const { request, app, db, resetDb, tokenFor } = require('./helpers');

let teknik;
let satis;
let yonetim;
let ahmet;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const upload = (token, content, name = 'cagrilar.csv') => request(app)
  .post('/api/imports/calls').set(auth(token))
  .attach('file', Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8'), name);
const callCount = async () => Number((await db('calls').count('* as n'))[0].n);
const jobCount = async () => Number((await db('import_jobs').count('* as n'))[0].n);

// Satır 2 ve 3 başarılı ve eşleşen; 4-6 hatalı; 7 başarılı ama temsilcisi ve müşterisi bilinmiyor.
const SAMPLE = [
  'Tarih;Yön;Süre;Dahili;Numara',
  '08.12.2026 09:15:00;gelen;185;101;+90 532 123 4567',
  '2026-12-08 13:42;Giden;01:00;102;0555 111 22 33',
  '31.02.2026 10:00;gelen;10;101;05321234567',
  '2026-12-08 10:00;transfer;10;101;',
  '2026-12-08 11:00;gelen;abc;101;05000000000',
  '2026-12-08 12:00;GELEN;30;999;05009998877',
].join('\r\n');

let firstJob;

beforeAll(async () => {
  await resetDb();
  [teknik, satis, yonetim] = await Promise.all(['teknik', 'satis', 'yonetim'].map(tokenFor));
  [ahmet] = await db('customers').insert({ name: 'Ahmet Yılmaz', phone: '0532 123 45 67' }).returning('*');
  // Aynı numara iki müşteride: hangisinin aradığı bilinemeyeceği için eşleştirilmemeli.
  await db('customers').insert([{ name: 'Ayşe Kaya', phone: '05551112233' }, { name: 'Mehmet Kaya', phone: '+90 555 111 2233' }]);
});
afterAll(() => db.destroy());

describe('Çağrı aktarımı', () => {
  test('geçerli satırlar aktarılır, hatalı satırlar aktarımı durdurmaz', async () => {
    const res = await upload(teknik, SAMPLE);
    expect(res.status).toBe(201);
    firstJob = res.body.data;
    expect(firstJob).toMatchObject({
      type: 'calls', file_name: 'cagrilar.csv', status: 'completed', started_by_name: 'Teknik Demo',
      total_rows: 6, success_rows: 3, failed_rows: 3,
      summary: { duplicates: 0, unmatchedAgents: 1, unmatchedCustomers: 2, unknownExtensions: ['999'] },
    });
    expect(firstJob.finished_at).toBeTruthy();
    expect(await callCount()).toBe(3);
  });

  test('tarih İstanbul saatiyle yorumlanır; temsilci dahili, müşteri telefon numarasıyla eşleşir', async () => {
    const calls = await db('calls').orderBy('call_at');
    expect(calls[0]).toMatchObject({ direction: 'gelen', duration_sec: 185, agent_id: 2, customer_id: ahmet.id, import_job_id: firstJob.id });
    expect(calls[0].call_at.toISOString()).toBe('2026-12-08T06:15:00.000Z');
    expect(calls[1]).toMatchObject({ direction: 'gelen', duration_sec: 30, agent_id: null, customer_id: null });
    expect(calls[2]).toMatchObject({ direction: 'giden', duration_sec: 60, agent_id: 3, customer_id: null });
  });

  test('hatalı satırlar satır numarası, gerekçe ve ham veriyle kaydedilir', async () => {
    const res = await request(app).get(`/api/imports/${firstJob.id}/errors`).set(auth(teknik));
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(3);
    const [date, direction, duration] = res.body.data;
    expect(date).toMatchObject({ row_number: 4 });
    expect(date.raw).toEqual([['Tarih', '31.02.2026 10:00'], ['Yön', 'gelen'], ['Süre', '10'], ['Dahili', '101'], ['Numara', '05321234567']]);
    expect(date.reason).toMatch(/Geçersiz tarih/);
    expect(direction).toMatchObject({ row_number: 5 });
    expect(direction.reason).toMatch(/Geçersiz yön/);
    expect(duration).toMatchObject({ row_number: 6 });
    expect(duration.reason).toMatch(/Geçersiz süre/);

    const page = await request(app).get(`/api/imports/${firstJob.id}/errors?pageSize=2&page=2`).set(auth(teknik));
    expect(page.body.data.map((e) => e.row_number)).toEqual([6]);
  });

  test('aynı dosya ikinci kez yüklenince çağrı sayısı değişmez', async () => {
    const res = await upload(teknik, SAMPLE);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ success_rows: 0, failed_rows: 3, summary: { duplicates: 3 } });
    expect(await callCount()).toBe(3);
  });

  test('aktarılan çağrılar Günün Analizi panelinde görünür', async () => {
    const res = await request(app).get('/api/dashboard/daily?date=2026-12-08').set(auth(teknik));
    expect(res.body.data.calls).toMatchObject({ incoming: 2, outgoing: 1, total_duration_sec: 275 });
    expect(res.body.data.agents.map((a) => a.name)).toEqual(expect.arrayContaining(['Satış Demo 1', 'Satış Demo 2']));
  });

  test('çağrı numarası sütunu varsa tekrar denetimi ona göre yapılır', async () => {
    const csv = 'Çağrı ID,Tarih,Yön,Süre (sn)\nA-1,2026-12-09 09:00,gelen,10\nA-1,2026-12-09 09:00,gelen,10\nA-2,2026-12-09 09:00,gelen,10\n';
    const res = await upload(teknik, csv);
    expect(res.body.data).toMatchObject({ total_rows: 3, success_rows: 2, summary: { duplicates: 1 } });
    expect(await db('calls').whereIn('external_id', ['id:A-1', 'id:A-2']).count('* as n').first()).toEqual({ n: '2' });
  });

  test('Windows Türkçe (1254) kodlu dosya ve sütun sayısı tutmayan satır', async () => {
    const latin = 'Tarih;Yön;Süre;Dahili\n2026-12-10 09:00;giden;5;201\n2026-12-10 10:00;giden;5;201;fazla\n'
      .replace(/ö/g, '\xf6').replace(/ü/g, '\xfc');
    const res = await upload(yonetim, Buffer.from(latin, 'latin1'));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ success_rows: 1, failed_rows: 1, summary: { unmatchedAgents: 0 } });
    const [err] = (await request(app).get(`/api/imports/${res.body.data.id}/errors`).set(auth(teknik))).body.data;
    expect(err.reason).toMatch(/Sütun sayısı/);
    expect(err.raw.at(-1)).toEqual(['(fazla)', 'fazla']);
  });

  test('aktarım denetim kaydına yazılır', async () => {
    const log = await db('audit_logs').where({ action: 'import', entity_id: String(firstJob.id) }).first();
    expect(log).toMatchObject({ user_id: 4, entity: 'import_jobs' });
    expect(log.meta).toEqual({ type: 'calls', total: 6, success: 3, failed: 3 });
  });
});

describe('Beklenmeyen hata', () => {
  // Veritabanında yapay bir hata üretip yarıda kalan aktarımın geri alındığını doğruluyoruz.
  beforeAll(() => db.raw(`
    CREATE FUNCTION fail_call() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'yapay hata'; END $$ LANGUAGE plpgsql;
    CREATE TRIGGER fail_call BEFORE INSERT ON calls FOR EACH ROW WHEN (NEW.phone = '05559999999') EXECUTE FUNCTION fail_call();
  `));
  afterAll(() => db.raw('DROP TRIGGER fail_call ON calls; DROP FUNCTION fail_call();'));

  test('aktarım yarıda kalırsa hiçbir çağrı eklenmez, kayıt "failed" olur', async () => {
    const before = await callCount();
    const csv = 'Tarih;Yön;Süre;Numara\n2026-12-11 09:00;gelen;5;05551234567\n2026-12-11 09:01;gelen;5;05559999999\nbozuk;gelen;5;\n';
    const res = await upload(teknik, csv);
    expect(res.status).toBe(500);
    expect(await callCount()).toBe(before);
    const job = await db('import_jobs').orderBy('id', 'desc').first();
    expect(job).toMatchObject({ status: 'failed', success_rows: 0 });
    expect(job.finished_at).toBeTruthy();
    expect(await db('import_errors').where({ job_id: job.id }).count('* as n').first()).toEqual({ n: '0' });
  });
});

describe('Dosya biçimi hataları (aktarım kaydı açılmaz)', () => {
  test.each([
    ['zorunlu sütun eksik', 'Tarih;Numara\n2026-12-08 10:00;0532\n', 'cagri.csv', /zorunlu sütun/],
    ['boş dosya', '', 'cagri.csv', /boş/],
    ['yalnızca başlık boşlukları', '   \n  \n', 'cagri.csv', /boş/],
    ['yanlış uzantı', 'Tarih;Yön;Süre\n', 'cagri.xlsx', /uzantılı/],
  ])('%s -> 400', async (_label, content, name, message) => {
    const before = await jobCount();
    const res = await upload(teknik, content, name);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(message);
    expect(await jobCount()).toBe(before);
  });

  test('eksik sütunlar ayrıntıda beklenen adlarla listelenir', async () => {
    const res = await upload(teknik, 'Tarih;Numara\n');
    expect(res.body.details.map((d) => d.field)).toEqual(['direction', 'duration']);
    expect(res.body.details[0].message).toMatch(/yon/);
  });

  test('dosya gönderilmezse 400', async () => {
    const res = await request(app).post('/api/imports/calls').set(auth(teknik));
    expect(res.status).toBe(400);
  });
});

describe('Yetki ve listeleme', () => {
  test('satış 403, oturumsuz 401; dosya işlenmez', async () => {
    const before = await jobCount();
    expect((await upload(satis, SAMPLE)).status).toBe(403);
    expect((await request(app).post('/api/imports/calls').attach('file', Buffer.from(SAMPLE), 'a.csv')).status).toBe(401);
    expect((await request(app).get('/api/imports').set(auth(satis))).status).toBe(403);
    expect(await jobCount()).toBe(before);
  });

  test('aktarımlar en yeniden eskiye listelenir, türe göre süzülür', async () => {
    const res = await request(app).get('/api/imports?type=calls').set(auth(teknik));
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(5);
    expect(res.body.data[res.body.data.length - 1].id).toBe(firstJob.id);
    expect((await request(app).get('/api/imports?type=customers').set(auth(teknik))).body.meta.total).toBe(0);
    expect((await request(app).get('/api/imports?type=foo').set(auth(teknik))).status).toBe(400);
  });

  test('tek aktarım ve olmayan aktarım', async () => {
    expect((await request(app).get(`/api/imports/${firstJob.id}`).set(auth(teknik))).body.data.id).toBe(firstJob.id);
    expect((await request(app).get('/api/imports/9999').set(auth(teknik))).status).toBe(404);
    expect((await request(app).get('/api/imports/9999/errors').set(auth(teknik))).status).toBe(404);
    expect((await request(app).get('/api/imports/abc').set(auth(teknik))).status).toBe(404);
  });
});
