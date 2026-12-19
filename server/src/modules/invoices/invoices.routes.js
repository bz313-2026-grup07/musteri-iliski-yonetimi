const express = require('express');
const { ROLES } = require('../../constants');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { audit } = require('../../utils/audit');
const { notFound } = require('../../utils/httpError');
const { createInvoiceSchema, updateInvoiceSchema, listInvoicesSchema } = require('./invoices.schemas');
const service = require('./invoices.service');

const router = express.Router();
// Satış temsilcisi müşterisinin ödeme durumunu görür; faturayı yalnızca yönetim (muhasebe) girer ve değiştirir.
router.use(requireAuth, requireRole(ROLES.SALES));

function parseId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Fatura bulunamadı');
  return id;
}

router.get('/', async (req, res) => {
  const filters = validate(listInvoicesSchema, req.query);
  res.json(await service.listInvoices(filters, getPagination(req.query)));
});

router.get('/:id', async (req, res) => {
  res.json({ data: await service.getInvoice(parseId(req)) });
});

router.post('/', requireRole(), async (req, res) => {
  const input = validate(createInvoiceSchema, req.body);
  const invoice = await service.createInvoice(input);
  await audit(req.user.id, 'create', 'invoices', invoice.id, {
    invoice_no: invoice.invoice_no, customer_id: invoice.customer_id, amount: invoice.amount, currency: invoice.currency,
  });
  res.status(201).json({ data: invoice });
});

router.patch('/:id', requireRole(), async (req, res) => {
  const id = parseId(req);
  const input = validate(updateInvoiceSchema, req.body);
  const { invoice, from } = await service.updateInvoice(id, input);
  await audit(req.user.id, 'update', 'invoices', id, {
    fields: Object.keys(input), ...(from !== invoice.status ? { from, to: invoice.status } : {}),
  });
  res.json({ data: invoice });
});

router.delete('/:id', requireRole(), async (req, res) => {
  const id = parseId(req);
  const deleted = await service.deleteInvoice(id);
  await audit(req.user.id, 'delete', 'invoices', id, { invoice_no: deleted.invoice_no, customer_id: deleted.customer_id });
  res.status(204).end();
});

module.exports = router;
