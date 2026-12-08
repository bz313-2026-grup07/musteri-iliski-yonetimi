const { z } = require('zod');

const createMessageSchema = z.object({
  body: z.string({ error: 'Mesaj metni gerekli' }).trim().min(1, 'Mesaj boş olamaz').max(10000),
});

// multipart alanları metin olarak gelir; bu yüzden sayıya çeviriyoruz.
const uploadAttachmentsSchema = z.object({
  messageId: z.coerce.number().int().positive().optional(),
});

module.exports = { createMessageSchema, uploadAttachmentsSchema };
