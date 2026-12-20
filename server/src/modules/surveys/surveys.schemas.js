const { z } = require('zod');
const { INTERACTION_CHANNEL } = require('../../constants');
const { isoDate, optionalText, id } = require('../../utils/schemas');

const CHANNELS = Object.values(INTERACTION_CHANNEL);

const createSurveySchema = z.object({
  customerId: id('Müşteri seçin'),
  ticketId: id('Geçersiz bilet').nullish(),
  score: z.number({ error: 'Puan gerekli' }).int('Puan tam sayı olmalı').min(1, 'Puan 1 ile 5 arasında olmalı').max(5, 'Puan 1 ile 5 arasında olmalı'),
  comment: optionalText(5000),
  channel: z.enum(CHANNELS, { error: 'Kanal telefon, eposta, toplanti veya diger olmalı' }).default(INTERACTION_CHANNEL.PHONE),
  collectedAt: z.iso.datetime({ offset: true, error: 'Tarih-saat ISO biçiminde olmalı' }).optional(),
});

const listSurveysSchema = z.object({
  customerId: z.coerce.number().int().positive().optional(),
  score: z.coerce.number().int().min(1).max(5).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

module.exports = { createSurveySchema, listSurveysSchema };
