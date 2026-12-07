const express = require('express');
const { ROLES } = require('../../constants');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { audit } = require('../../utils/audit');
const { notFound } = require('../../utils/httpError');
const {
  createInteractionSchema, updateInteractionSchema, listInteractionsSchema,
} = require('./interactions.schemas');
const interactions = require('./interactions.service');

const router = express.Router();
router.use(requireAuth);

function parseId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Görüşme notu bulunamadı');
  return id;
}

// Müşteri kartını herkes gördüğü için iletişim geçmişi de herkese açık; teknik ekip de bilet öncesi görüşmeleri okur.
router.get('/', async (req, res) => {
  const filters = validate(listInteractionsSchema, req.query);
  res.json(await interactions.listInteractions(filters, getPagination(req.query), req.user.id));
});

router.get('/:id', async (req, res) => {
  res.json({ data: await interactions.getInteraction(parseId(req)) });
});

router.post('/', requireRole(ROLES.SALES), async (req, res) => {
  const input = validate(createInteractionSchema, req.body);
  const interaction = await interactions.createInteraction(input, req.user.id);
  await audit(req.user.id, 'create', 'interactions', interaction.id, { customer_id: interaction.customer_id });
  res.status(201).json({ data: interaction });
});

router.patch('/:id', requireRole(ROLES.SALES), async (req, res) => {
  const id = parseId(req);
  const input = validate(updateInteractionSchema, req.body);
  const interaction = await interactions.updateInteraction(id, input, req.user);
  await audit(req.user.id, 'update', 'interactions', id, { fields: Object.keys(input) });
  res.json({ data: interaction });
});

router.delete('/:id', requireRole(ROLES.SALES), async (req, res) => {
  const id = parseId(req);
  const deleted = await interactions.deleteInteraction(id, req.user);
  await audit(req.user.id, 'delete', 'interactions', id, { customer_id: deleted.customer_id });
  res.status(204).end();
});

module.exports = router;
