const express = require('express');
const { ROLES } = require('../../constants');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { audit } = require('../../utils/audit');
const { notFound } = require('../../utils/httpError');
const { createHostingSchema, updateHostingSchema, listHostingSchema } = require('./hosting.schemas');
const service = require('./hosting.service');

const router = express.Router();
router.use(requireAuth);

function parseId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Hizmet bulunamadı');
  return id;
}

// Satış ekibi müşterinin hizmetlerini görebilir; kaydı teknik ekip tutar.
router.get('/', async (req, res) => {
  const filters = validate(listHostingSchema, req.query);
  res.json(await service.listHosting(filters, getPagination(req.query)));
});

router.get('/:id', async (req, res) => {
  res.json({ data: await service.getHosting(parseId(req)) });
});

router.post('/', requireRole(ROLES.SUPPORT), async (req, res) => {
  const input = validate(createHostingSchema, req.body);
  const created = await service.createHosting(input);
  await audit(req.user.id, 'create', 'hosting_services', created.id, { customer_id: created.customer_id, kind: created.kind });
  res.status(201).json({ data: created });
});

router.patch('/:id', requireRole(ROLES.SUPPORT), async (req, res) => {
  const id = parseId(req);
  const input = validate(updateHostingSchema, req.body);
  const updated = await service.updateHosting(id, input);
  await audit(req.user.id, 'update', 'hosting_services', id, { fields: Object.keys(input) });
  res.json({ data: updated });
});

router.delete('/:id', requireRole(ROLES.SUPPORT), async (req, res) => {
  const id = parseId(req);
  const deleted = await service.deleteHosting(id);
  await audit(req.user.id, 'delete', 'hosting_services', id, { customer_id: deleted.customer_id, name: deleted.name });
  res.status(204).end();
});

module.exports = router;
