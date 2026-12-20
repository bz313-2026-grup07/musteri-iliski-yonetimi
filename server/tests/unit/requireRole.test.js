// Rol kontrolünün birim testi: her rol × her izin kombinasyonu. Yönetim her yere girebilir.
const { requireRole } = require('../../src/middleware/auth');
const { ROLES } = require('../../src/constants');
const db = require('../../src/db');

afterAll(() => db.destroy());

function run(middleware, role) {
  const req = role ? { user: { id: 1, role } } : {};
  try {
    let passed = false;
    middleware(req, {}, () => { passed = true; });
    return passed ? 'geçer' : 'durur';
  } catch (err) {
    return err.status;
  }
}

describe.each([
  ['yalnızca yönetim', [], { yonetim: 'geçer', satis: 403, teknik: 403 }],
  ['satış', [ROLES.SALES], { yonetim: 'geçer', satis: 'geçer', teknik: 403 }],
  ['teknik', [ROLES.SUPPORT], { yonetim: 'geçer', satis: 403, teknik: 'geçer' }],
  ['satış ve teknik', [ROLES.SALES, ROLES.SUPPORT], { yonetim: 'geçer', satis: 'geçer', teknik: 'geçer' }],
])('izin: %s', (_label, roles, expected) => {
  test.each(Object.entries(expected))('%s → %p', (role, result) => {
    expect(run(requireRole(...roles), role)).toBe(result);
  });

  test('oturum yoksa 401', () => expect(run(requireRole(...roles), null)).toBe(401));
});

test('bilinmeyen rol hiçbir izinle geçemez', () => {
  expect(run(requireRole(ROLES.SALES, ROLES.SUPPORT), 'misafir')).toBe(403);
});
