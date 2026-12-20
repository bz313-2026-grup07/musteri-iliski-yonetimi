import { describe, expect, test } from 'vitest';
import { fieldErrors, parseAmount } from './fieldErrors';

const serverError = (details) => ({ response: { status: 400, data: { error: 'Doğrulama hatası', details } } });

describe('sunucu doğrulama hatasını alanlara dağıtma', () => {
  test('her mesaj ait olduğu alanın adıyla döner', () => {
    expect(fieldErrors(serverError([
      { field: 'subject', message: 'Konu en az 3 karakter olmalı' },
      { field: 'customerId', message: 'Müşteri seçin' },
    ]))).toEqual({ subject: 'Konu en az 3 karakter olmalı', customerId: 'Müşteri seçin' });
  });

  // Regresyon (H-2): bilet formu alan adını `path` içinde arıyordu; sunucu `field` gönderdiği için
  // "Konu en az 3 karakter olmalı" mesajı kutunun altında değil, formun üstünde görünüyordu.
  test('alan adı yalnızca `field` içinden okunur; `path` dikkate alınmaz', () => {
    expect(fieldErrors(serverError([{ path: ['subject'], message: 'Konu en az 3 karakter olmalı' }]))).toEqual({});
  });

  test('alanı olmayan genel hata, ağ hatası ve boş liste boş nesne verir', () => {
    expect(fieldErrors(serverError([{ message: 'Değiştirilecek en az bir alan gönderin' }]))).toEqual({});
    expect(fieldErrors(serverError([]))).toEqual({});
    expect(fieldErrors(serverError(undefined))).toEqual({});
    expect(fieldErrors(new Error('Network Error'))).toEqual({});
  });
});

describe('formdaki tutar yazımı', () => {
  test.each([
    ['45.250,50', 45250.5], ['45250.50', 45250.5], ['45250', 45250], ['0', 0], ['0,01', 0.01],
    [' 1 000 ', 1000], ['1.000.000,99', 1000000.99],
  ])('%j → %d', (text, expected) => expect(parseAmount(text)).toBe(expected));

  test.each(['', '   ', '-1', 'abc', '1,234', '10,555', '12a', null, undefined])(
    '%j sayı değildir', (text) => expect(parseAmount(text)).toBeNaN(),
  );
});
