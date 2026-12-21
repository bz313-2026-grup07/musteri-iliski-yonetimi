// Fatura dosyasındaki tutar ve tarih yazımlarının birim testleri.
const { parseAmount, parseDate } = require('../../src/modules/imports/invoiceFormat');

describe('tutar yazımları', () => {
  test.each([
    ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['1234.5', 1234.5], ['1234,5', 1234.5],
    ['1.234', 1234], // nokta ve ardından tam 3 hane: binlik ayracı
    ['1.23', 1.23], ['45.250,50 TL', 45250.5], ['₺ 100', 100], ['0', 0], ['0,01', 0.01],
    ['999.999.999.999,99', 999999999999.99],
  ])('%j → %p', (text, expected) => expect(parseAmount(text)).toBe(expected));

  test.each(['', 'abc', '-5', '1,2345', '1.000.000.000.000,00', '12a', ',5'])(
    '%j okunamaz', (text) => expect(parseAmount(text)).toBeNull(),
  );
});

describe('fatura tarihi', () => {
  test.each([
    ['18.12.2026', '2026-12-18'], ['18/12/2026', '2026-12-18'], ['2026-12-18', '2026-12-18'],
    ['1.2.2026', '2026-02-01'], ['29.02.2028', '2028-02-29'], ['01.01.2000', '2000-01-01'],
  ])('%s → %s', (text, expected) => expect(parseDate(text)).toBe(expected));

  test.each(['29.02.2027', '31.04.2026', '32.01.2026', '01.13.2026', '01.01.1999', '2026/12/18', ''])(
    '%j geçersiz', (text) => expect(parseDate(text)).toBeNull(),
  );
});
