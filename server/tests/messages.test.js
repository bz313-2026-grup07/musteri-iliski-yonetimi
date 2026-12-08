const fs = require('fs');
const path = require('path');
const { request, app, db, resetDb, tokenFor } = require('./helpers');
const { uploadRoot } = require('../src/middleware/upload');

let satis;
let teknik;
let ticket;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const PDF = Buffer.from('%PDF-1.4 deneme');

beforeAll(async () => {
  await resetDb();
  fs.rmSync(uploadRoot, { recursive: true, force: true });
  fs.mkdirSync(uploadRoot, { recursive: true });
  [satis, teknik] = await Promise.all([tokenFor('satis'), tokenFor('teknik')]);
  const [customer] = await db('customers').insert({ name: 'Ahmet Yılmaz' }).returning('*');
  const res = await request(app).post('/api/tickets').set(auth(satis))
    .send({ customerId: customer.id, subject: 'Fatura ekranı açılmıyor', description: 'İlk mesaj' });
  ticket = res.body.data;
});
afterAll(() => db.destroy());

const storedFileCount = () => fs.readdirSync(uploadRoot).length;

describe('Bilet mesajları', () => {
  test('yanıt eklenir, sırayla listelenir, bilet güncellenme zamanı ilerler', async () => {
    await db('tickets').where({ id: ticket.id }).update({ updated_at: '2026-01-01T00:00:00Z' });

    const res = await request(app).post(`/api/tickets/${ticket.id}/messages`).set(auth(teknik))
      .send({ body: '  Önbelleği temizleyip tekrar dener misiniz?  ' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      ticket_id: ticket.id, user_name: 'Teknik Demo', user_role: 'teknik',
      body: 'Önbelleği temizleyip tekrar dener misiniz?', attachments: [],
    });

    const list = await request(app).get(`/api/tickets/${ticket.ticket_no}/messages`).set(auth(satis));
    expect(list.status).toBe(200);
    expect(list.body.data.map((m) => m.body)).toEqual(['İlk mesaj', 'Önbelleği temizleyip tekrar dener misiniz?']);

    const updated = await db('tickets').where({ id: ticket.id }).first();
    expect(updated.updated_at.toISOString()).not.toBe('2026-01-01T00:00:00.000Z');

    const log = await db('audit_logs').where({ entity: 'ticket_messages' }).first();
    expect(log.meta).toEqual({ ticket_id: ticket.id });
  });

  test('satış rolü de yanıt yazabilir', async () => {
    const res = await request(app).post(`/api/tickets/${ticket.id}/messages`).set(auth(satis)).send({ body: 'Müşteri tekrar aradı.' });
    expect(res.status).toBe(201);
  });

  test('boş mesaj -> 400, olmayan bilet -> 404, oturumsuz -> 401', async () => {
    expect((await request(app).post(`/api/tickets/${ticket.id}/messages`).set(auth(satis)).send({ body: '   ' })).status).toBe(400);
    expect((await request(app).post(`/api/tickets/${ticket.id}/messages`).set(auth(satis)).send({})).status).toBe(400);
    expect((await request(app).get('/api/tickets/TKT-999999/messages').set(auth(satis))).status).toBe(404);
    expect((await request(app).get(`/api/tickets/${ticket.id}/messages`)).status).toBe(401);
  });
});

describe('Bilet ekleri', () => {
  const upload = (token, url = `/api/tickets/${ticket.id}/attachments`) => request(app).post(url).set(auth(token));

  test('bilete doğrudan birden fazla dosya eklenir', async () => {
    const res = await upload(satis)
      .attach('files', PDF, { filename: 'sözleşme.pdf', contentType: 'application/pdf' })
      .attach('files', Buffer.from('a,b\n1,2'), { filename: 'liste.csv', contentType: 'text/csv' });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0]).toMatchObject({
      ticket_id: ticket.id, message_id: null, original_name: 'sözleşme.pdf',
      mime_type: 'application/pdf', size_bytes: PDF.length, uploaded_by_name: 'Satış Demo 1',
    });
    expect(res.body.data[0]).not.toHaveProperty('stored_name');
    expect(storedFileCount()).toBe(2);
  });

  test('mesaja bağlı ek, mesaj listesinde mesajın altında görünür', async () => {
    const msg = await request(app).post(`/api/tickets/${ticket.id}/messages`).set(auth(teknik)).send({ body: 'Ekran görüntüsü ekte.' });
    const res = await upload(teknik)
      .field('messageId', String(msg.body.data.id))
      .attach('files', Buffer.from('png'), { filename: 'ekran.png', contentType: 'image/png' });
    expect(res.status).toBe(201);

    const list = await request(app).get(`/api/tickets/${ticket.id}/messages`).set(auth(satis));
    const withFile = list.body.data.find((m) => m.id === msg.body.data.id);
    expect(withFile.attachments.map((a) => a.original_name)).toEqual(['ekran.png']);

    const all = await request(app).get(`/api/tickets/${ticket.id}/attachments`).set(auth(satis));
    expect(all.body.data.map((a) => a.original_name)).toEqual(['sözleşme.pdf', 'liste.csv', 'ekran.png']);
  });

  test('izin verilmeyen tür -> 400 ve dosya diskte kalmaz', async () => {
    const before = storedFileCount();
    const res = await upload(satis).attach('files', Buffer.from('MZ'), { filename: 'virus.exe', contentType: 'application/x-msdownload' });
    expect(res.status).toBe(400);
    expect(storedFileCount()).toBe(before);
  });

  test('başka bilete ait mesaj -> 400 ve yüklenen dosya silinir', async () => {
    const other = await request(app).post('/api/tickets').set(auth(satis))
      .send({ customerId: ticket.customer_id, subject: 'Başka bilet', description: 'x' });
    const [otherMsg] = await db('ticket_messages').where({ ticket_id: other.body.data.id });

    const before = storedFileCount();
    const res = await upload(satis).field('messageId', String(otherMsg.id))
      .attach('files', PDF, { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(400);
    expect(storedFileCount()).toBe(before);

    const bad = await upload(satis).field('messageId', 'abc')
      .attach('files', PDF, { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(bad.status).toBe(400);
    expect(storedFileCount()).toBe(before);
  });

  test('dosyasız istek -> 400, olmayan bilete yükleme -> 404 ve diske yazılmaz', async () => {
    expect((await upload(satis)).status).toBe(400);
    const before = storedFileCount();
    const res = await upload(satis, '/api/tickets/9999/attachments')
      .attach('files', PDF, { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(404);
    expect(storedFileCount()).toBe(before);
  });

  test('oturumsuz yükleme -> 401', async () => {
    const res = await request(app).post(`/api/tickets/${ticket.id}/attachments`)
      .attach('files', PDF, { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(401);
  });
});

describe('Ek indirme', () => {
  let attachment;
  beforeAll(async () => {
    attachment = await db('attachments').where({ original_name: 'sözleşme.pdf' }).first();
  });

  test('dosya özgün adıyla ve türüyle indirilir, indirme denetim kaydına yazılır', async () => {
    const res = await request(app).get(`/api/attachments/${attachment.id}/download`).set(auth(teknik)).buffer();
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch('application/pdf');
    expect(res.headers['content-disposition']).toMatch(/attachment/);
    expect(res.headers['content-disposition']).toMatch(encodeURIComponent('sözleşme.pdf'));
    expect(Buffer.from(res.body).toString()).toBe(PDF.toString());

    const log = await db('audit_logs').where({ entity: 'attachments', action: 'download' }).first();
    expect(log).toMatchObject({ entity_id: String(attachment.id) });
  });

  test('oturumsuz -> 401, olmayan ek -> 404, geçersiz id -> 404', async () => {
    expect((await request(app).get(`/api/attachments/${attachment.id}/download`)).status).toBe(401);
    expect((await request(app).get('/api/attachments/9999/download').set(auth(satis))).status).toBe(404);
    expect((await request(app).get('/api/attachments/abc/download').set(auth(satis))).status).toBe(404);
  });

  test('kayıt var ama dosya diskte yoksa -> 404', async () => {
    fs.rmSync(path.join(uploadRoot, attachment.stored_name));
    expect((await request(app).get(`/api/attachments/${attachment.id}/download`).set(auth(satis))).status).toBe(404);
  });
});
