const { z } = require('zod');
const { INTERNAL_TICKET_STATUS, INTERNAL_TICKET_CATEGORY, PRIORITY } = require('../../constants');
const { optionalText, id, enumList } = require('../../utils/schemas');

const STATUSES = Object.values(INTERNAL_TICKET_STATUS);
const CATEGORIES = Object.values(INTERNAL_TICKET_CATEGORY);
const PRIORITIES = Object.values(PRIORITY);

const fields = {
  subject: z.string({ error: 'Konu gerekli' }).trim().min(3, 'Konu en az 3 karakter olmalı').max(200),
  description: optionalText(10000),
  category: z.enum(CATEGORIES, { error: 'Geçersiz kategori' }),
  priority: z.enum(PRIORITIES, { error: 'Öncelik dusuk, normal veya yuksek olmalı' }),
  assignedTo: id('Geçersiz kullanıcı').nullish(),
};

const createInternalTicketSchema = z.object({
  ...fields,
  category: fields.category.default(INTERNAL_TICKET_CATEGORY.IT),
  priority: fields.priority.default(PRIORITY.NORMAL),
});

const updateInternalTicketSchema = z.object({ ...fields, status: z.enum(STATUSES, { error: 'Geçersiz durum' }) })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Değiştirilecek en az bir alan gönderin');

const listInternalTicketsSchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: enumList(STATUSES).optional(),
  category: z.enum(CATEGORIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  assignedTo: z.union([z.enum(['me', 'none']), z.coerce.number().int().positive()]).optional(),
  createdBy: z.union([z.literal('me'), z.coerce.number().int().positive()]).optional(),
});

const commentSchema = z.object({
  body: z.string({ error: 'Yorum gerekli' }).trim().min(1, 'Yorum boş olamaz').max(5000),
});

module.exports = { createInternalTicketSchema, updateInternalTicketSchema, listInternalTicketsSchema, commentSchema };
