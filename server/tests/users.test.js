const { request, app, db, resetDb, tokenFor } = require('./helpers');

beforeAll(resetDb);
afterAll(() => db.destroy());

describe('Kullanıcı yönetimi yetkilendirmesi', () => {
  test('yönetici kullanıcı listesini görebilir', async () => {
    const token = await tokenFor('yonetim');
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0]).toHaveProperty('full_name');
    expect(res.body.data[0]).not.toHaveProperty('password_hash');
  });

  test('satış rolü kullanıcı listesini göremez', async () => {
    const token = await tokenFor('satis');
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  test('teknik destek çalışan atama listesini görebilir', async () => {
    const token = await tokenFor('teknik');
    const res = await request(app)
      .get('/api/users/assignable?ticketId=1')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0]).toHaveProperty('id');
    expect(res.body.data[0]).toHaveProperty('full_name');
    expect(res.body.data[0]).toHaveProperty('is_active');
    expect(res.body.data[0]).not.toHaveProperty('email');
  });

  test('satış rolü çalışan atama listesini göremez', async () => {
    const token = await tokenFor('satis');
    const res = await request(app)
      .get('/api/users/assignable?ticketId=1')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  test('geçersiz ticketId 400 döner', async () => {
    const token = await tokenFor('teknik');
    const res = await request(app)
      .get('/api/users/assignable?ticketId=abc')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  test('yönetici kullanıcı oluşturabilir', async () => {
    const token = await tokenFor('yonetim');
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Yeni Çalışan',
        email: 'yeni.calisan@pracrm.test',
        password: 'GucluParola123',
        role: 'satis',
      });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      full_name: 'Yeni Çalışan',
      email: 'yeni.calisan@pracrm.test',
      role: 'satis',
      is_active: true,
    });
    expect(res.body.data.password_hash).toBeUndefined();
  });

  test('geçersiz e-posta ve kısa parola reddedilir', async () => {
    const token = await tokenFor('yonetim');
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Geçersiz Kullanıcı',
        email: 'gecersiz-eposta',
        password: '123',
        role: 'satis',
      });

    expect(res.status).toBe(400);
    expect(res.body.details.map((item) => item.field)).toEqual(
      expect.arrayContaining(['email', 'password']),
    );
    expect(res.body.details.find((item) => item.field === 'email').message)
      .toBe('Geçerli bir e-posta adresi girilmeli');
  });

  test('dahili numarayla kullanıcı oluşturulur, aynı numara ikinci kullanıcıya verilemez', async () => {
    const token = await tokenFor('yonetim');
    const create = (email, extension) => request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Dahili Deneme', email, password: 'Parola123!', role: 'satis', extension });

    const first = await create('dahili1@pracrm.test', '4501');
    expect(first.status).toBe(201);
    expect(first.body.data.extension).toBe('4501');

    const second = await create('dahili2@pracrm.test', '4501');
    expect(second.status).toBe(400);
    expect(second.body.details).toEqual([
      { field: 'extension', message: 'Bu dahili numara başka bir kullanıcıda kayıtlı' },
    ]);

    const sameEmail = await create('dahili1@pracrm.test', '4502');
    expect(sameEmail.status).toBe(400);
    expect(sameEmail.body.details[0].field).toBe('email');
  });

  test('dahili numara güncellenir; kullanıcının kendi numarası çakışma sayılmaz, boş değer numarayı kaldırır', async () => {
    const token = await tokenFor('yonetim');
    const auth = { Authorization: `Bearer ${token}` };
    const created = await request(app).post('/api/users').set(auth)
      .send({ fullName: 'Numara Değişen', email: 'dahili3@pracrm.test', password: 'Parola123!', role: 'teknik', extension: '4601' });
    const id = created.body.data.id;

    const same = await request(app).patch(`/api/users/${id}`).set(auth).send({ extension: '4601' });
    expect(same.status).toBe(200);

    const taken = await request(app).patch(`/api/users/${id}`).set(auth).send({ extension: '4501' });
    expect(taken.status).toBe(400);
    expect(taken.body.details[0].field).toBe('extension');

    const short = await request(app).patch(`/api/users/${id}`).set(auth).send({ extension: '7' });
    expect(short.status).toBe(400);

    const cleared = await request(app).patch(`/api/users/${id}`).set(auth).send({ extension: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.extension).toBeNull();
  });

  test('yönetici başka kullanıcının rolünü değiştirebilir', async () => {
    const token = await tokenFor('yonetim');
    const target = await db('users').where({ email: 'satis2@pracrm.test' }).first('id');

    const res = await request(app)
      .patch(`/api/users/${target.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'teknik' });

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('teknik');
  });

  test('yönetici kendi hesabını pasifleştiremez', async () => {
    const token = await tokenFor('yonetim');
    const admin = await db('users').where({ email: 'yonetim@pracrm.test' }).first('id');

    const res = await request(app)
      .patch(`/api/users/${admin.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Kendi hesabınızı pasifleştiremez/);  });

  test('yönetici kendi yönetim rolünü düşüremez', async () => {
    const token = await tokenFor('yonetim');
    const admin = await db('users').where({ email: 'yonetim@pracrm.test' }).first('id');

    const res = await request(app)
      .patch(`/api/users/${admin.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'satis' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/yönetim rolünüzü kaldıramazsınız/);
  });

  test('pasifleştirilen kullanıcının mevcut tokenı geçersiz olur', async () => {
    const userToken = await tokenFor('satis2');
    const adminToken = await tokenFor('yonetim');
    const target = await db('users').where({ email: 'satis2@pracrm.test' }).first('id');

    const update = await request(app)
      .patch(`/api/users/${target.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    expect(update.status).toBe(200);
    expect(update.body.data.is_active).toBe(false);

    const nextRequest = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(nextRequest.status).toBe(401);
  });
});
