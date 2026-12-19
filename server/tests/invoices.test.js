const { request, app, db, resetDb, tokenFor } = require('./helpers');

let satis;
let teknik;
let yonetim;
let ahmet;
let ayse;
let ahmetOffer;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const create = (token, body) => request(app).post('/api/invoices').set(auth(token)).send(body);
const patch = (token, id, body) => request(app).patch(`/api/invoices/${id}`).set(auth(token)).send(body);
const list = (q, token = yonetim) => request(app).get(`/api/invoices${q}`).set(auth(token));
const numbers = (res) => res.body.data.map((i) => i.invoice_no);
const upload = (token, content) => request(app)
  .post('/api/imports/invoices').set(auth(token)).attach('file', Buffer.from(content, 'utf8'), 'faturalar.csv');
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

beforeAll(async () => {
  await resetDb();
  [satis, teknik, yonetim] = await Promise.all(['satis', 'teknik', 'yonetim'].map(tokenFor));
  [ahmet] = await db('customers').insert({ name: 'Ahmet Yılmaz', source_id: 'PRA-00001' }).returning('*');
  [ayse] = await db('customers').insert({ name: 'Ayşe Kaya', source_id: 'PRA-00002' }).returning('*');
  [ahmetOffer] = await db('offers').insert({ customer_id: ahmet.id, title: 'Pazaryeri paketi', amount: 45000, status: 'onaylandi' }).returning('*');
});
afterAll(() => db.destroy());

describe('Faturalar', () => {
  let invoice;

  test('yönetim fatura girer; teklife bağlanabilir, varsayılan durum bekliyor', async () => {
    const res = await create(yonetim, {
      customerId: ahmet.id, offerId: ahmetOffer.id, invoiceNo: 'PRA2026000000001',
      issueDate: '2026-12-01', dueDate: '2026-12-31', amount: 45000,
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      invoice_no: 'PRA2026000000001', customer_name: 'Ahmet Yılmaz', offer_title: 'Pazaryeri paketi',
      issue_date: '2026-12-01', due_date: '2026-12-31', amount: 45000, currency: 'TRY', status: 'bekliyor',
      paid_at: null, payment_ref: null, source: 'elle',
    });
    invoice = res.body.data;
  });

  test('satış görür ama giremez; teknik göremez (403); oturumsuz 401', async () => {
    expect((await list('', satis)).status).toBe(200);
    expect((await create(satis, { customerId: ahmet.id, invoiceNo: 'X-001', issueDate: '2026-12-01', amount: 1 })).status).toBe(403);
    expect((await patch(satis, invoice.id, { notes: 'not' })).status).toBe(403);
    expect((await list('', teknik)).status).toBe(403);
    expect((await request(app).get('/api/invoices')).status).toBe(401);
  });

  test('hatalı veri 400; aynı fatura numarası 409; başka müşterinin teklifi reddedilir', async () => {
    const bad = await create(yonetim, { customerId: ahmet.id, invoiceNo: 'A1', issueDate: '2026-12-10', dueDate: '2026-12-01', amount: -5 });
    expect(bad.status).toBe(400);
    expect(bad.body.details.map((d) => d.field).sort()).toEqual(['amount', 'dueDate', 'invoiceNo']);
    expect((await create(yonetim, { customerId: ahmet.id, invoiceNo: 'PRA2026000000001', issueDate: '2026-12-01', amount: 1 })).status).toBe(409);
    const other = await create(yonetim, { customerId: ayse.id, offerId: ahmetOffer.id, invoiceNo: 'PRA2026000000002', issueDate: '2026-12-01', amount: 1 });
    expect(other.status).toBe(400);
    expect(other.body.error).toMatch(/bu müşteriye ait değil/);
  });

  test('ödendi yapılınca ödeme tarihi bugün olur; bekliyor yapılınca dekont bilgisi silinir', async () => {
    const paid = await patch(yonetim, invoice.id, { status: 'odendi', paymentRef: 'DK-7781' });
    expect(paid.body.data).toMatchObject({ status: 'odendi', paid_at: today(), payment_ref: 'DK-7781', overdue: false });
    // Yalnızca not değişirse ödeme bilgisi korunur.
    expect((await patch(yonetim, invoice.id, { notes: 'Havale ile' })).body.data.payment_ref).toBe('DK-7781');
    const back = await patch(yonetim, invoice.id, { status: 'bekliyor' });
    expect(back.body.data).toMatchObject({ status: 'bekliyor', paid_at: null, payment_ref: null });
    expect((await patch(yonetim, invoice.id, { paymentRef: 'DK-1' })).status).toBe(400);
    const log = await db('audit_logs').where({ entity: 'invoices', action: 'update' }).orderBy('id', 'desc').first();
    expect(log.meta).toMatchObject({ from: 'odendi', to: 'bekliyor' });
  });

  test('vadesi geçmiş filtre ve para birimine göre toplamlar', async () => {
    await create(yonetim, { customerId: ayse.id, invoiceNo: 'PRA2026000000003', issueDate: '2026-01-05', dueDate: '2026-02-05', amount: 1200.5 });
    await create(yonetim, { customerId: ayse.id, invoiceNo: 'PRA2026000000004', issueDate: '2026-03-01', amount: 300, currency: 'USD', status: 'odendi', paidAt: '2026-03-02' });
    await create(yonetim, { customerId: ayse.id, invoiceNo: 'PRA2026000000005', issueDate: '2026-04-01', amount: 99, status: 'iptal' });

    expect(numbers(await list('?overdue=true'))).toEqual(['PRA2026000000003']);
    expect(numbers(await list(`?customerId=${ayse.id}&status=odendi,iptal`))).toEqual(['PRA2026000000005', 'PRA2026000000004']);
    const { summary } = (await list('')).body.meta;
    expect(summary).toEqual({
      bekliyor: { count: 1, totals: { TRY: 45000 } },
      gecikmis: { count: 1, totals: { TRY: 1200.5 } },
      odendi: { count: 1, totals: { USD: 300 } },
      iptal: { count: 1, totals: { TRY: 99 } },
    });
  });

  test('ödenmiş fatura silinemez; diğerleri silinir; olmayan 404', async () => {
    const paid = (await list('?status=odendi')).body.data[0];
    expect((await request(app).delete(`/api/invoices/${paid.id}`).set(auth(yonetim))).status).toBe(400);
    expect((await request(app).delete(`/api/invoices/${invoice.id}`).set(auth(yonetim))).status).toBe(204);
    expect((await request(app).get(`/api/invoices/${invoice.id}`).set(auth(yonetim))).status).toBe(404);
  });
});

describe('Fatura aktarımı (CSV)', () => {
  const FILE = [
    'Fatura No;Müşteri No;Fatura Tarihi;Vade Tarihi;Tutar;Para Birimi;Durum;Ödeme Tarihi;Dekont No',
    'EFT2026000000101;PRA-00001;01.12.2026;31.12.2026;1.234,56;TL;Bekliyor;;',
    'EFT2026000000102;PRA-00002;2026-11-15;;1,250.00;USD;Ödendi;20.11.2026;DK-55',
    'EFT2026000000103;PRA-99999;01.12.2026;;100;TL;;;',
    'EFT2026000000104;PRA-00001;31.11.2026;;abc;TL;;;',
    'EFT2026000000101;PRA-00002;01.12.2026;;5;TL;;;',
  ].join('\n');

  test('yalnızca yönetim aktarır; teknik 403', async () => {
    expect((await upload(teknik, FILE)).status).toBe(403);
  });

  test('geçerli satırlar eklenir; müşterisi bulunmayan ve hatalı satırlar gerekçesiyle raporlanır', async () => {
    const res = await upload(yonetim, FILE);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ type: 'invoices', total_rows: 5, success_rows: 2, failed_rows: 3 });
    expect(res.body.data.summary).toEqual({ inserted: 2, updated: 0, unchanged: 0, unknownCustomers: ['PRA-99999'] });

    const rows = await db('invoices').where('source', 'aktarim').orderBy('invoice_no')
      .select('invoice_no', 'amount', 'currency', 'status', 'payment_ref', db.raw("to_char(paid_at, 'YYYY-MM-DD') AS paid_at"));
    expect(rows).toEqual([
      { invoice_no: 'EFT2026000000101', amount: '1234.56', currency: 'TRY', status: 'bekliyor', payment_ref: null, paid_at: null },
      { invoice_no: 'EFT2026000000102', amount: '1250.00', currency: 'USD', status: 'odendi', payment_ref: 'DK-55', paid_at: '2026-11-20' },
    ]);

    const errors = await request(app).get(`/api/imports/${res.body.data.id}/errors`).set(auth(yonetim));
    expect(errors.body.data.map((e) => [e.row_number, e.reason])).toEqual([
      [4, 'Müşteri numarası "PRA-99999" kayıtlı bir müşteriyle eşleşmedi'],
      [5, 'Geçersiz fatura tarihi: "31.11.2026"; Geçersiz tutar: "abc"'],
      [6, 'Fatura numarası "EFT2026000000101" daha önce geçti (satır 2)'],
    ]);
  });

  test('aynı dosya tekrar yüklenince fatura çoğalmaz; değişen tutar güncellenir', async () => {
    const again = await upload(yonetim, FILE);
    expect(again.body.data.summary).toMatchObject({ inserted: 0, updated: 0, unchanged: 2 });
    const changed = await upload(yonetim, FILE.replace('1.234,56', '1.300,00'));
    expect(changed.body.data.summary).toMatchObject({ inserted: 0, updated: 1, unchanged: 1 });
    expect(Number((await db('invoices').where('source', 'aktarim').count('* as n'))[0].n)).toBe(2);
  });

  test('fatura aktarımları teknik ekibin aktarım geçmişinde görünmez', async () => {
    const job = await db('import_jobs').where({ type: 'invoices' }).first('id');
    expect((await request(app).get(`/api/imports/${job.id}`).set(auth(teknik))).status).toBe(404);
    const history = await request(app).get('/api/imports').set(auth(teknik));
    expect(history.body.data.some((j) => j.type === 'invoices')).toBe(false);
    expect((await request(app).get('/api/imports?type=invoices').set(auth(yonetim))).body.data).toHaveLength(3);
  });
});
