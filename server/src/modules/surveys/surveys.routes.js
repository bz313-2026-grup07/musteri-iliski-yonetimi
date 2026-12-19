const express = require('express');
const { ROLES } = require('../../constants');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { audit } = require('../../utils/audit');
const { notFound } = require('../../utils/httpError');
const { createSurveySchema, listSurveysSchema } = require('./surveys.schemas');
const service = require('./surveys.service');

const router = express.Router();
router.use(requireAuth);

function parseId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Anket sonucu bulunamadı');
  return id;
}

// Müşteriyle görüşen her çalışan (satış veya teknik) memnuniyet puanını kaydedebilir.
router.get('/', async (req, res) => {
  const filters = validate(listSurveysSchema, req.query);
  res.json(await service.listSurveys(filters, getPagination(req.query)));
});

router.get('/:id', async (req, res) => {
  res.json({ data: await service.getSurvey(parseId(req)) });
});

router.post('/', async (req, res) => {
  const input = validate(createSurveySchema, req.body);
  const survey = await service.createSurvey(input, req.user.id);
  await audit(req.user.id, 'create', 'surveys', survey.id, { customer_id: survey.customer_id, score: survey.score });
  res.status(201).json({ data: survey });
});

// Ölçümün güvenilir kalması için sonuçlar düzenlenemez; yanlış girilen kaydı yalnızca yönetim siler.
router.delete('/:id', requireRole(ROLES.ADMIN), async (req, res) => {
  const id = parseId(req);
  const deleted = await service.deleteSurvey(id);
  await audit(req.user.id, 'delete', 'surveys', id, { customer_id: deleted.customer_id, score: deleted.score });
  res.status(204).end();
});

module.exports = router;
