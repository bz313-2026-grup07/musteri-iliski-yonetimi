const express = require('express');
const { requireAuth } = require('../../middleware/auth');
const { upload } = require('../../middleware/upload');
const { validate } = require('../../utils/validate');
const { audit } = require('../../utils/audit');
const { notFound } = require('../../utils/httpError');
const { getTicket } = require('../tickets/tickets.service');
const { createMessageSchema, uploadAttachmentsSchema } = require('./messages.schemas');
const messages = require('./messages.service');

const MAX_FILES_PER_REQUEST = 5;

// Bileti dosya diske yazılmadan önce buluyoruz; olmayan bilete gelen dosya hiç kaydedilmesin.
async function loadTicket(req, _res, next) {
  req.ticket = await getTicket(req.params.id);
  next();
}

/** /api/tickets/:id/messages ve /api/tickets/:id/attachments */
const ticketRouter = express.Router();
ticketRouter.use(requireAuth);

ticketRouter.get('/:id/messages', loadTicket, async (req, res) => {
  res.json({ data: await messages.listMessages(req.ticket.id) });
});

// Bileti görebilen herkes yanıt yazabilir: satış ekibi de müşteriden gelen bilgiyi bilete ekler.
ticketRouter.post('/:id/messages', loadTicket, async (req, res) => {
  const { body } = validate(createMessageSchema, req.body);
  const message = await messages.createMessage(req.ticket.id, body, req.user.id);
  await audit(req.user.id, 'create', 'ticket_messages', message.id, { ticket_id: req.ticket.id });
  res.status(201).json({ data: message });
});

ticketRouter.get('/:id/attachments', loadTicket, async (req, res) => {
  res.json({ data: await messages.listAttachments(req.ticket.id) });
});

ticketRouter.post(
  '/:id/attachments',
  loadTicket,
  upload.array('files', MAX_FILES_PER_REQUEST),
  async (req, res) => {
    let input;
    try {
      input = validate(uploadAttachmentsSchema, req.body ?? {});
    } catch (err) {
      await messages.removeStoredFiles(req.files ?? []);
      throw err;
    }
    const saved = await messages.saveAttachments(req.ticket.id, req.files, input.messageId, req.user.id);
    await audit(req.user.id, 'create', 'attachments', req.ticket.id, {
      ticket_id: req.ticket.id, attachment_ids: saved.map((a) => a.id),
    });
    res.status(201).json({ data: saved });
  },
);

/** /api/attachments/:id/download */
const attachmentRouter = express.Router();
attachmentRouter.use(requireAuth);

attachmentRouter.get('/:id/download', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Ek bulunamadı');

  const file = await messages.getAttachmentFile(id);
  // KVKK: müşteri dosyalarına kimin eriştiği izlenebilmeli.
  await audit(req.user.id, 'download', 'attachments', file.id, { ticket_id: file.ticket_id });
  res.type(file.mime_type);
  res.download(file.filePath, file.original_name);
});

module.exports = { ticketRouter, attachmentRouter };
