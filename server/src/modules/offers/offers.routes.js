const express = require('express');
const { ROLES } = require('../../constants');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { audit } = require('../../utils/audit');
const { notFound } = require('../../utils/httpError');
const { createOfferSchema, updateOfferSchema, listOffersSchema } = require('./offers.schemas');
const offers = require('./offers.service');

const router = express.Router();
router.use(requireAuth);

function parseId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Teklif bulunamadı');
  return id;
}

// Teklifler müşteri kartında da göründüğü için okumak herkese açık; değiştirmek satış ekibinin işi.
router.get('/', async (req, res) => {
  const filters = validate(listOffersSchema, req.query);
  res.json(await offers.listOffers(filters, getPagination(req.query), req.user.id));
});

router.get('/:id', async (req, res) => {
  res.json({ data: await offers.getOffer(parseId(req)) });
});

router.post('/', requireRole(ROLES.SALES), async (req, res) => {
  const input = validate(createOfferSchema, req.body);
  const offer = await offers.createOffer(input, req.user.id);
  await audit(req.user.id, 'create', 'offers', offer.id, { customer_id: offer.customer_id, amount: offer.amount, currency: offer.currency });
  res.status(201).json({ data: offer });
});

router.patch('/:id', requireRole(ROLES.SALES), async (req, res) => {
  const id = parseId(req);
  const input = validate(updateOfferSchema, req.body);
  const { offer, changes } = await offers.updateOffer(id, input, req.user);
  await audit(req.user.id, 'update', 'offers', id, changes);
  res.json({ data: offer });
});

router.delete('/:id', requireRole(ROLES.SALES), async (req, res) => {
  const id = parseId(req);
  const deleted = await offers.deleteOffer(id, req.user);
  await audit(req.user.id, 'delete', 'offers', id, { customer_id: deleted.customer_id, title: deleted.title });
  res.status(204).end();
});

module.exports = router;
