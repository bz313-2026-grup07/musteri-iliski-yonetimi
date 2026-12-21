const { z } = require('zod');
const { OFFER_STATUS, CURRENCIES } = require('../../constants');

const STATUSES = Object.values(OFFER_STATUS);
const MAX_AMOUNT = 999999999999.99; // decimal(14, 2) sütununun sığabileceği en büyük değer

// Takvimde olmayan gün (ör. 2026-02-30) burada reddedilir; veritabanına ulaşıp 500 hatasına yol açmaz.
const { isoDate } = require('../../utils/schemas');

const statusList = z.string()
  .transform((value) => value.split(',').map((s) => s.trim()).filter(Boolean))
  .refine((list) => list.every((s) => STATUSES.includes(s)), 'Geçersiz durum');

const fields = {
  title: z.string({ error: 'Başlık gerekli' }).trim().min(3, 'Başlık en az 3 karakter olmalı').max(200),
  scope: z.string().trim().max(10000).nullish().transform((v) => (v === '' ? null : v)),
  amount: z.number({ error: 'Tutar sayı olmalı' })
    .min(0, 'Tutar negatif olamaz')
    .max(MAX_AMOUNT, 'Tutar çok büyük')
    // Kuruştan küçük basamak para biriminde anlamsız; yuvarlamak yerine kullanıcıya söylüyoruz.
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Tutar en fazla 2 ondalık basamak içerebilir'),
  currency: z.enum(CURRENCIES, { error: `Para birimi ${CURRENCIES.join(', ')} olmalı` }),
  offerDate: isoDate,
};

const createOfferSchema = z.object({
  customerId: z.number({ error: 'Müşteri seçin' }).int().positive(),
  ...fields,
  scope: fields.scope.optional(),
  currency: fields.currency.default('TRY'),
  offerDate: fields.offerDate.optional(),
});

const updateOfferSchema = z.object({ ...fields, status: z.enum(STATUSES) }).partial()
  .refine((input) => Object.keys(input).length > 0, 'Değiştirilecek en az bir alan gönderin');

const listOffersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  customerId: z.coerce.number().int().positive().optional(),
  userId: z.union([z.literal('me'), z.coerce.number().int().positive()]).optional(),
  status: statusList.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

module.exports = { createOfferSchema, updateOfferSchema, listOffersSchema };
