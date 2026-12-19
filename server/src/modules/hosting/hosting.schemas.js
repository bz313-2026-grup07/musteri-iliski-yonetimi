const { z } = require('zod');
const { HOSTING_KIND } = require('../../constants');
const { isoDate, money, currency, optionalText, id } = require('../../utils/schemas');

const KINDS = Object.values(HOSTING_KIND);

const fields = {
  kind: z.enum(KINDS, { error: 'Hizmet türü hosting, alan_adi, ssl veya eposta olmalı' }),
  name: z.string({ error: 'Hizmet adı gerekli' }).trim().min(2, 'Hizmet adı en az 2 karakter olmalı').max(200),
  provider: optionalText(100),
  startDate: isoDate.nullish(),
  endDate: isoDate,
  price: money.nullish(),
  currency,
  autoRenew: z.boolean({ error: 'Otomatik yenileme true veya false olmalı' }),
  notes: optionalText(5000),
};

const datesInOrder = (input) => !input.startDate || !input.endDate || input.startDate <= input.endDate;
const datesRule = { message: 'Bitiş tarihi başlangıçtan önce olamaz', path: ['endDate'] };

const createHostingSchema = z.object({
  customerId: id('Müşteri seçin'),
  ...fields,
  kind: fields.kind.default(HOSTING_KIND.HOSTING),
  currency: fields.currency.default('TRY'),
  autoRenew: fields.autoRenew.default(false),
}).refine(datesInOrder, datesRule);

const updateHostingSchema = z.object(fields).partial()
  .refine((input) => Object.keys(input).length > 0, 'Değiştirilecek en az bir alan gönderin')
  .refine(datesInOrder, datesRule);

const listHostingSchema = z.object({
  q: z.string().trim().max(100).optional(),
  customerId: z.coerce.number().int().positive().optional(),
  kind: z.enum(KINDS).optional(),
  // expired: süresi dolmuş, soon: 30 gün içinde dolacak, active: 30 günden fazla var
  state: z.enum(['expired', 'soon', 'active']).optional(),
});

module.exports = { createHostingSchema, updateHostingSchema, listHostingSchema };
