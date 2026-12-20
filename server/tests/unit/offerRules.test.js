// Teklif iş kurallarının birim testleri: veritabanına bağlanmaz.
const { OFFER_STATUS: S } = require('../../src/constants');
const { assertTransition } = require('../../src/modules/offers/offers.service');
const { createOfferSchema, updateOfferSchema } = require('../../src/modules/offers/offers.schemas');
const { MAX_AMOUNT } = require('../../src/utils/schemas');
const db = require('../../src/db');

afterAll(() => db.destroy());

const valid = { customerId: 1, title: 'Stok modülü kurulumu', amount: 45000, currency: 'TRY', offerDate: '2026-12-08' };
const check = (changes) => createOfferSchema.safeParse({ ...valid, ...changes });
const firstMessage = (result) => result.error?.issues[0]?.message;

describe('durum geçişleri: 4 durumun 16 ikilisinin tamamı', () => {
  // İzin verilen geçişler: hazırlandı → sunuldu → onaylandı / reddedildi. Aynı durumda kalmak değişiklik sayılmaz.
  const allowed = new Set([
    `${S.DRAFT}>${S.SENT}`, `${S.SENT}>${S.ACCEPTED}`, `${S.SENT}>${S.REJECTED}`,
    ...Object.values(S).map((s) => `${s}>${s}`),
  ]);
  const statuses = Object.values(S);
  const cases = statuses.flatMap((from) => statuses.map((to) => [from, to, allowed.has(`${from}>${to}`)]));

  test.each(cases)('%s → %s izinli mi: %s', (from, to, expected) => {
    if (expected) expect(() => assertTransition(from, to)).not.toThrow();
    else expect(() => assertTransition(from, to)).toThrow(`"${from}" durumundan "${to}" durumuna geçemez`);
  });
});

describe('başlık uzunluğu: sınır 3 ve 200 karakter', () => {
  test.each([
    ['', false], ['ab', false], ['   ab   ', false], // boşluklar kırpıldıktan sonra 2 karakter kalır
    ['abc', true], ['Çığ', true], ['🙂🙂🙂', true],
    ['a'.repeat(200), true], ['a'.repeat(201), false],
  ])('%j geçerli mi: %s', (title, expected) => expect(check({ title }).success).toBe(expected));

  test('kısa başlıkta kullanıcıya gösterilen mesaj', () => {
    expect(firstMessage(check({ title: 'ab' }))).toBe('Başlık en az 3 karakter olmalı');
  });
});

describe('tutar: negatif, sıfır, kuruş ve üst sınır', () => {
  test.each([
    [-0.01, false], [0, true], [0.01, true], [45250.5, true], [1.005, false],
    [MAX_AMOUNT, true], [MAX_AMOUNT + 0.01, false], [Number.NaN, false],
  ])('%p geçerli mi: %s', (amount, expected) => expect(check({ amount }).success).toBe(expected));

  test('metin olarak gelen tutar reddedilir', () => {
    expect(check({ amount: '45000' }).success).toBe(false);
  });
});

describe('para birimi ve teklif tarihi', () => {
  test.each([['TRY', true], ['USD', true], ['EUR', true], ['try', false], ['GBP', false]])(
    '%s geçerli mi: %s', (currency, expected) => expect(check({ currency }).success).toBe(expected),
  );

  test.each([
    ['2026-02-28', true], ['2026-02-29', false], ['2028-02-29', true],
    // Regresyon: bu değer önceden şemadan geçip veritabanında 500 hatasına yol açıyordu.
    ['2026-02-30', false],
    ['2026-12-31', true], ['2026-13-01', false], ['2026-12-8', false],
  ])('%s geçerli mi: %s', (offerDate, expected) => expect(check({ offerDate }).success).toBe(expected));
});

test('güncellemede en az bir alan gönderilmelidir', () => {
  expect(updateOfferSchema.safeParse({}).success).toBe(false);
  expect(updateOfferSchema.safeParse({ status: S.SENT }).success).toBe(true);
});
