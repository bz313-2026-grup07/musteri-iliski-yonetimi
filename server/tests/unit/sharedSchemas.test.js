// Birden fazla modülün kullandığı ortak alan kurallarının birim testleri.
const { isoDate, money, enumList, optionalText } = require('../../src/utils/schemas');

const ok = (schema, value) => schema.safeParse(value).success;

describe('takvim tarihi (isoDate)', () => {
  test.each([
    ['2026-01-01', true], ['2026-01-31', true], ['2026-04-30', true], ['2026-04-31', false],
    ['2026-02-28', true], ['2026-02-29', false], ['2028-02-29', true], ['2100-02-29', false],
    ['2026-12-31', true], ['2026-13-01', false], ['2026-00-10', false], ['2026-01-00', false],
    ['2026-1-5', false], ['05.01.2026', false], ['', false],
  ])('%j geçerli mi: %s', (value, expected) => expect(ok(isoDate, value)).toBe(expected));
});

describe('tutar (money)', () => {
  test.each([
    [-1, false], [-0.01, false], [0, true], [0.1, true], [0.29, true], [19.99, true],
    [0.001, false], [10.555, false], [999999999999.99, true], [1e12, false],
  ])('%p geçerli mi: %s', (value, expected) => expect(ok(money, value)).toBe(expected));
});

describe('virgüllü liste filtresi (enumList)', () => {
  const statuses = enumList(['acik', 'kapali']);
  test.each([
    ['acik', true], ['acik,kapali', true], [' acik , kapali ', true],
    ['', false], [',', false], ['acik,silindi', false], ['ACIK', false],
  ])('%j geçerli mi: %s', (value, expected) => expect(ok(statuses, value)).toBe(expected));
});

test('boş metin "değer yok" anlamına gelir, uzunluk sınırı korunur', () => {
  const note = optionalText(5);
  expect(note.parse('')).toBeNull();
  expect(note.parse('  ab ')).toBe('ab');
  expect(note.parse(null)).toBeNull();
  expect(ok(note, 'abcde')).toBe(true);
  expect(ok(note, 'abcdef')).toBe(false);
});
