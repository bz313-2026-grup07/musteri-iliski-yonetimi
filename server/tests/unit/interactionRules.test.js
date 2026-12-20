// Görüşme notu kurallarının birim testleri: takip tarihi, süre ve not alanı.
const { createInteractionSchema, updateInteractionSchema } = require('../../src/modules/interactions/interactions.schemas');

const base = { customerId: 1, channel: 'telefon', note: 'Fiyat soruldu', occurredAt: '2026-12-07T09:30:00.000Z' };
const check = (changes) => createInteractionSchema.safeParse({ ...base, ...changes });

describe('takip tarihi görüşme tarihinden önce olamaz', () => {
  test.each([
    ['1 ms önce', '2026-12-07T09:29:59.999Z', false],
    ['aynı an', '2026-12-07T09:30:00.000Z', true],
    ['aynı an, farklı saat dilimiyle yazılmış', '2026-12-07T12:30:00+03:00', true],
    ['İstanbul saatiyle 1 dakika önce', '2026-12-07T12:29:00+03:00', false],
    ['1 ms sonra', '2026-12-07T09:30:00.001Z', true],
    ['ertesi gün', '2026-12-08T09:30:00Z', true],
    ['takip yok', null, true],
  ])('%s geçerli mi: %s', (_label, followUpAt, expected) => {
    const result = check({ followUpAt });
    expect(result.success).toBe(expected);
    if (!expected) expect(result.error.issues[0]).toMatchObject({ path: ['followUpAt'], message: 'Takip tarihi görüşme tarihinden önce olamaz' });
  });

  test('güncellemede de aynı kural uygulanır', () => {
    expect(updateInteractionSchema.safeParse({ occurredAt: base.occurredAt, followUpAt: '2026-12-06T09:30:00Z' }).success).toBe(false);
  });

  test('saat dilimi bilgisi olmayan tarih reddedilir (hangi güne ait olduğu belirsiz)', () => {
    expect(check({ followUpAt: '2026-12-08T09:30:00' }).success).toBe(false);
  });

  test('takvimde olmayan gün reddedilir', () => {
    expect(check({ occurredAt: '2026-02-30T10:00:00Z', followUpAt: null }).success).toBe(false);
  });
});

describe('görüşme süresi: 0 ile 12 saat arası', () => {
  test.each([[-1, false], [0, true], [1, true], [43200, true], [43201, false], [1.5, false]])(
    '%p saniye geçerli mi: %s', (durationSec, expected) => expect(check({ durationSec }).success).toBe(expected),
  );
});

describe('not metni', () => {
  test.each([['', false], ['   ', false], ['a', true], ['ğ'.repeat(10000), true], ['a'.repeat(10001), false]])(
    'uzunluk %#: geçerli mi %s', (note, expected) => expect(check({ note }).success).toBe(expected),
  );
});
