const { z } = require('zod');
const { INVOICE_STATUS } = require('../../constants');
const { isoDate, money, currency, optionalText, id, enumList } = require('../../utils/schemas');

const STATUSES = Object.values(INVOICE_STATUS);

const invoiceNo = z.string({ error: 'Fatura numarası gerekli' }).trim()
  .min(3, 'Fatura numarası en az 3 karakter olmalı').max(40, 'Fatura numarası en fazla 40 karakter olabilir');

const fields = {
  invoiceNo,
  offerId: id('Geçersiz teklif').nullish(),
  issueDate: isoDate,
  dueDate: isoDate.nullish(),
  amount: money,
  currency,
  notes: optionalText(5000),
  status: z.enum(STATUSES, { error: 'Durum bekliyor, odendi veya iptal olmalı' }),
  paidAt: isoDate.nullish(),
  paymentRef: optionalText(60),
};

const dueAfterIssue = (input) => !input.issueDate || !input.dueDate || input.dueDate >= input.issueDate;
const dueRule = { message: 'Vade tarihi fatura tarihinden önce olamaz', path: ['dueDate'] };

const createInvoiceSchema = z.object({
  customerId: id('Müşteri seçin'),
  ...fields,
  currency: fields.currency.default('TRY'),
  status: fields.status.default(INVOICE_STATUS.PENDING),
}).refine(dueAfterIssue, dueRule);

const updateInvoiceSchema = z.object(fields).partial()
  .refine((input) => Object.keys(input).length > 0, 'Değiştirilecek en az bir alan gönderin')
  .refine(dueAfterIssue, dueRule);

const listInvoicesSchema = z.object({
  q: z.string().trim().max(100).optional(),
  customerId: z.coerce.number().int().positive().optional(),
  status: enumList(STATUSES).optional(),
  // Vadesi geçmiş ve hâlâ ödenmemiş faturalar
  overdue: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

module.exports = { createInvoiceSchema, updateInvoiceSchema, listInvoicesSchema, STATUSES };
