// Birden fazla modülde aynı kuralla doğrulanan alanlar.
const { z } = require('zod');
const { CURRENCIES, TIMEZONE } = require('../constants');

const MAX_AMOUNT = 999999999999.99; // decimal(14, 2) sütununun sığabileceği en büyük değer

// Takvimde gerçekten var olan gün (ör. 2026-02-30 reddedilir).
const isoDate = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih YYYY-AA-GG biçiminde olmalı')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, 'Geçerli bir takvim tarihi girilmeli');

const money = z.number({ error: 'Tutar sayı olmalı' })
  .min(0, 'Tutar negatif olamaz')
  .max(MAX_AMOUNT, 'Tutar çok büyük')
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Tutar en fazla 2 ondalık basamak içerebilir');

const currency = z.enum(CURRENCIES, { error: `Para birimi ${CURRENCIES.join(', ')} olmalı` });

// Boş metin "değer yok" anlamına gelir.
const optionalText = (max) => z.string().trim().max(max, `En fazla ${max} karakter olabilir`)
  .nullish().transform((v) => (v === '' ? null : v));

const id = (message) => z.number({ error: message }).int().positive();

// Virgülle ayrılmış durum listesi: ?status=acik,islemde
const enumList = (values) => z.string()
  .transform((value) => value.split(',').map((s) => s.trim()).filter(Boolean))
  .refine((list) => list.length > 0 && list.every((s) => values.includes(s)), 'Geçersiz değer');

// SQL içinde İstanbul'a göre bugünün tarihi.
const TODAY_SQL = `(now() AT TIME ZONE '${TIMEZONE}')::date`;

// pg decimal sütunları metin döndürür; 14 basamak Number'a sığar.
const toNumber = (value) => (value === null || value === undefined ? value : Number(value));

module.exports = { isoDate, money, currency, optionalText, id, enumList, TODAY_SQL, toNumber, MAX_AMOUNT };
