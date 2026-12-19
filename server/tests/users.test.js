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
