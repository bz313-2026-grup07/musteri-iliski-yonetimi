const express = require('express');
const { requireAuth } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { audit } = require('../../utils/audit');
const { notFound } = require('../../utils/httpError');
const {
  createInternalTicketSchema, updateInternalTicketSchema, listInternalTicketsSchema, commentSchema,
} = require('./internalTickets.schemas');
const service = require('./internalTickets.service');

const router = express.Router();
// Şirket içi talepleri her çalışan açabilir ve görebilir; değiştirme kuralı serviste.
router.use(requireAuth);

function parseId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Talep bulunamadı');
  return id;
}

router.get('/', async (req, res) => {
  const filters = validate(listInternalTicketsSchema, req.query);
  res.json(await service.listInternalTickets(filters, getPagination(req.query), req.user.id));
});

// Talep her çalışana atanabildiği için aktif çalışanların adı ve rolü listelenir (e-posta gibi bilgiler dönmez).
router.get('/assignees', async (_req, res) => {
  res.json({ data: await service.listAssignees() });
});

router.get('/:id', async (req, res) => {
  res.json({ data: await service.getInternalTicket(parseId(req)) });
});

router.post('/', async (req, res) => {
  const input = validate(createInternalTicketSchema, req.body);
  const ticket = await service.createInternalTicket(input, req.user.id);
  await audit(req.user.id, 'create', 'internal_tickets', ticket.id, { category: ticket.category, priority: ticket.priority });
  res.status(201).json({ data: ticket });
});

router.patch('/:id', async (req, res) => {
  const id = parseId(req);
  const input = validate(updateInternalTicketSchema, req.body);
  const { ticket, changes } = await service.updateInternalTicket(id, input, req.user);
  await audit(req.user.id, 'update', 'internal_tickets', id, changes);
  res.json({ data: ticket });
});

router.post('/:id/comments', async (req, res) => {
  const id = parseId(req);
  const { body } = validate(commentSchema, req.body);
  const comment = await service.addComment(id, body, req.user.id);
  await audit(req.user.id, 'create', 'internal_ticket_comments', comment.id, { ticket_id: id });
  res.status(201).json({ data: comment });
});

module.exports = router;
