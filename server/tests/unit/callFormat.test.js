// Çağrı dosyası biçiminin birim testleri: veritabanı gerektirmez.
const {
  mapHeader, parseCallRow, parseLocalDateTime, parseDuration, phoneKey, normalizeHeader,
} = require('../../src/modules/imports/callFormat');
const { detectDelimiter, decode } = require('../../src/modules/imports/csv');

describe('sütun adları', () => {
  test.each([
    ['Süre (sn)', 'suresn'], ['YÖN', 'yon'], ['Çağrı ID', 'cagriid'], ['  Dahili No ', 'dahilino'], ['İŞLEM', 'islem'],
  ])('%s -> %s', (input, expected) => expect(normalizeHeader(input)).toBe(expected));

  test('farklı adlandırmalar aynı alana eşlenir, eksik zorunlu sütun bildirilir', () => {
    expect(mapHeader(['Tarih Saat', 'Çağrı Yönü', 'Konuşma Süresi', 'Telefon'])).toEqual({
      columns: { callAt: 0, direction: 1, duration: 2, phone: 3 }, missing: [],
    });
    expect(mapHeader(['Tarih', 'Numara']).missing).toEqual(['direction', 'duration']);
  });
});

describe('tarih', () => {
  test.each([
    ['2026-12-08 09:05', '2026-12-08 09:05:00'],
    ['2026-12-08T09:05:07', '2026-12-08 09:05:07'],
    ['8.12.2026 9:05', '2026-12-08 09:05:00'],
    ['08/12/2026 23:59:59', '2026-12-08 23:59:59'],
    ['29.02.2028 10:00', '2028-02-29 10:00:00'],
  ])('%s geçerli', (input, expected) => expect(parseLocalDateTime(input)).toBe(expected));

  test.each(['29.02.2027 10:00', '2026-13-01 10:00', '2026-12-08 24:00', '2026-12-08', '12/08/2026 10:00 PM', '01.01.1999 10:00', ''])(
    '%s geçersiz', (input) => expect(parseLocalDateTime(input)).toBeNull(),
  );
});

describe('süre', () => {
  test.each([['185', 185], ['0', 0], ['1:05', 65], ['1:02:03', 3723], ['86400', 86400]])(
    '%s -> %i sn', (input, expected) => expect(parseDuration(input)).toBe(expected),
  );
  test.each(['-5', '1:75', 'abc', '86401', '1.5', ''])('%s geçersiz', (input) => expect(parseDuration(input)).toBeNull());
});

describe('telefon anahtarı', () => {
  test('farklı yazımlar aynı anahtarı verir', () => {
    const keys = ['0532 123 45 67', '+90 (532) 123-4567', '905321234567', '5321234567'].map(phoneKey);
    expect(new Set(keys)).toEqual(new Set(['5321234567']));
  });
  test('çok kısa numara eşleştirilmez', () => expect(phoneKey('123')).toBeNull());
});

describe('satır doğrulama', () => {
  const { columns } = mapHeader(['Tarih', 'Yön', 'Süre', 'Dahili', 'Numara']);

  test('aynı içerik aynı kimliği, farklı içerik farklı kimliği üretir', () => {
    const a = parseCallRow(['2026-12-08 10:00', 'gelen', '10', '101', '0532 123 45 67'], columns);
    const b = parseCallRow(['08.12.2026 10:00:00', 'Gelen', '0:10', '101', '+905321234567'], columns);
    const c = parseCallRow(['2026-12-08 10:00', 'gelen', '11', '101', '05321234567'], columns);
    expect(a.ok && b.ok && c.ok).toBe(true);
    expect(a.value.externalId).toBe(b.value.externalId);
    expect(a.value.externalId).not.toBe(c.value.externalId);
  });

  test('birden fazla hata tek gerekçede birleşir', () => {
    const r = parseCallRow(['', 'x', '-1', '10a', ''], columns);
    expect(r.ok).toBe(false);
    expect(r.reason.split('; ')).toHaveLength(4);
  });
});

describe('dosya okuma', () => {
  test('ayraç başlık satırından seçilir', () => {
    expect(detectDelimiter('a;b;c')).toBe(';');
    expect(detectDelimiter('a,b,c')).toBe(',');
    expect(detectDelimiter('a\tb')).toBe('\t');
    expect(detectDelimiter('tek')).toBe(',');
  });

  test('UTF-8 BOM atılır, 1254 kodlu Türkçe karakterler korunur', () => {
    expect(decode(Buffer.from('﻿Yön', 'utf8'))).toBe('Yön');
    expect(decode(Buffer.from([0x59, 0xf6, 0x6e, 0x20, 0xfe, 0xf0, 0xfd]))).toBe('Yön şğı');
  });
});
