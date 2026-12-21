const { z } = require('zod');
const { INTERACTION_CHANNEL, CALL_DIRECTION } = require('../../constants');

const CHANNELS = Object.values(INTERACTION_CHANNEL);
const DIRECTIONS = Object.values(CALL_DIRECTION);

// Takvimde olmayan gün (ör. 2026-02-30) burada reddedilir; veritabanına ulaşıp 500 hatasına yol açmaz.
const { isoDate } = require('../../utils/schemas');
// Arayüz new Date().toISOString() gönderir; saat dilimi bilgisi olmayan değer hangi güne ait olduğu belirsiz kalır.
const dateTime = z.iso.datetime({ offset: true, error: 'Tarih-saat ISO biçiminde olmalı (ör. 2026-12-07T09:30:00Z)' });
const optionalText = (max) => z.string().trim().max(max).nullish().transform((v) => (v === '' ? null : v));

const fields = {
  occurredAt: dateTime,
  channel: z.enum(CHANNELS, { error: 'Kanal telefon, eposta, toplanti veya diger olmalı' }),
  direction: z.enum(DIRECTIONS).nullish(),
  // 12 saati aşan bir görüşme büyük olasılıkla yanlış girilmiş süredir.
  durationSec: z.number().int().min(0).max(12 * 3600, 'Süre en fazla 12 saat olabilir').nullish(),
  note: z.string({ error: 'Görüşme notu gerekli' }).trim().min(1, 'Görüşme notu boş olamaz').max(10000),
  outcome: optionalText(200),
  followUpAt: dateTime.nullish(),
};

function followUpAfterOccurred(input) {
  if (!input.followUpAt || !input.occurredAt) return true;
  return new Date(input.followUpAt) >= new Date(input.occurredAt);
}
const followUpRule = { message: 'Takip tarihi görüşme tarihinden önce olamaz', path: ['followUpAt'] };

const createInteractionSchema = z.object({
  customerId: z.number({ error: 'Müşteri seçin' }).int().positive(),
  ...fields,
  occurredAt: fields.occurredAt.optional(),
  channel: fields.channel.default(INTERACTION_CHANNEL.PHONE),
}).refine(followUpAfterOccurred, followUpRule);

const updateInteractionSchema = z.object({
  ...fields,
  // Yalnızca güncellemede: takip hatırlatmasını kapatır (true) veya yeniden açar (false).
  followUpDone: z.boolean({ error: 'followUpDone true veya false olmalı' }),
}).partial()
  .refine((input) => Object.keys(input).length > 0, 'Değiştirilecek en az bir alan gönderin')
  .refine(followUpAfterOccurred, followUpRule);

const listInteractionsSchema = z.object({
  customerId: z.coerce.number().int().positive().optional(),
  userId: z.union([z.literal('me'), z.coerce.number().int().positive()]).optional(),
  channel: z.enum(CHANNELS).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  // pending: takip tarihi gelmemiş, overdue: takip tarihi geçmiş ve hâlâ duruyor
  followUp: z.enum(['pending', 'overdue']).optional(),
});

module.exports = { createInteractionSchema, updateInteractionSchema, listInteractionsSchema };
