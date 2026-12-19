const path = require('path');
const express = require('express');
const { ROLES } = require('../../constants');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { csvUpload } = require('../../middleware/upload');
const { validate } = require('../../utils/validate');
const { getPagination } = require('../../utils/query');
const { audit } = require('../../utils/audit');
const { badRequest, notFound } = require('../../utils/httpError');
const { listJobsSchema } = require('./imports.schemas');
const imports = require('./imports.service');
const { importCalls } = require('./callImport');
const { importCustomers } = require('./customerImport');
const { importInvoices } = require('./invoiceImport');

const router = express.Router();
// Veri aktarımı teknik ekibin işi; yönetim requireRole içinde her zaman geçer.
router.use(requireAuth, requireRole(ROLES.SUPPORT));

function parseId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Aktarım bulunamadı');
  return id;
}

router.get('/', async (req, res) => {
  const filters = validate(listJobsSchema, req.query);
  res.json(await imports.listJobs(filters, getPagination(req.query), req.user));
});

router.get('/:id', async (req, res) => {
  res.json({ data: await imports.getJob(parseId(req), req.user) });
});

router.get('/:id/errors', async (req, res) => {
  res.json(await imports.listErrors(parseId(req), getPagination(req.query), req.user));
});

// Multer dosya adını latin1 olarak okur; Türkçe karakterli adlar için UTF-8'e çevriliyor.
function uploadedCsv(req) {
  if (!req.file) throw badRequest('CSV dosyası seçin (form alanı: file)');
  const fileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  if (!['.csv', '.txt'].includes(path.extname(fileName).toLowerCase())) {
    throw badRequest('Yalnızca .csv veya .txt uzantılı dosya yüklenebilir');
  }
  return { buffer: req.file.buffer, fileName };
}

async function respondWithJob(req, res, job) {
  await audit(req.user.id, 'import', 'import_jobs', job.id, {
    type: job.type, total: job.total_rows, success: job.success_rows, failed: job.failed_rows,
  });
  res.status(201).json({ data: job });
}

router.post('/calls', csvUpload.single('file'), async (req, res) => {
  const { buffer, fileName } = uploadedCsv(req);
  await respondWithJob(req, res, await importCalls(buffer, fileName, req.user.id));
});

router.post('/customers', csvUpload.single('file'), async (req, res) => {
  const { buffer, fileName } = uploadedCsv(req);
  await respondWithJob(req, res, await importCustomers(buffer, fileName, req.user.id));
});

// Fatura listesi muhasebe verisidir; yalnızca yönetim aktarabilir.
router.post('/invoices', requireRole(), csvUpload.single('file'), async (req, res) => {
  const { buffer, fileName } = uploadedCsv(req);
  await respondWithJob(req, res, await importInvoices(buffer, fileName, req.user.id));
});

module.exports = router;
