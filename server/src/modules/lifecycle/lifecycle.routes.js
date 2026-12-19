const express = require('express');
const { z } = require('zod');
const { ROLES } = require('../../constants');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { getLifecycle, STAGES } = require('./lifecycle.service');

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  stage: z.enum(STAGES, { error: `Aşama ${STAGES.join(', ')} olmalı` }).optional(),
  owner: z.union([z.literal('me'), z.coerce.number().int().positive()], { error: 'Temsilci "me" veya kullanıcı numarası olmalı' }).optional(),
});

const router = express.Router();
// Satış hunisi satış ekibinin ve yönetimin ekranıdır.
router.use(requireAuth, requireRole(ROLES.SALES));

router.get('/', async (req, res) => {
  const filters = validate(listSchema, req.query);
  res.json(await getLifecycle(filters, getPagination(req.query), req.user.id));
});

module.exports = router;
