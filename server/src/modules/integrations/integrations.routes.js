// Eski sistemle sürekli eşitleme (#22). Kullanıcı oturumu değil, .env'deki INTEGRATION_API_KEY ile korunur.
const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../../config');
const { requireApiKey } = require('../../middleware/auth');
const { validate } = require('../../utils/validate');
const { audit } = require('../../utils/audit');
const { syncCustomersSchema } = require('./integrations.schemas');
const { syncCustomers } = require('../imports/customerImport');

const REQUESTS_PER_MINUTE = 60;

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: REQUESTS_PER_MINUTE,
  skip: () => config.env === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Çok fazla istek. Lütfen bir dakika sonra tekrar deneyin.' },
});

const router = express.Router();
router.use(limiter, requireApiKey);

router.post('/customers', async (req, res) => {
  const { customers } = validate(syncCustomersSchema, req.body);
  const { job, rejected } = await syncCustomers(customers);
  await audit(null, 'import', 'import_jobs', job.id, {
    type: job.type, source: 'api', total: job.total_rows, success: job.success_rows, failed: job.failed_rows,
  });
  const { inserted = 0, updated = 0, unchanged = 0 } = job.summary ?? {};
  res.json({
    data: { jobId: job.id, total: job.total_rows, inserted, updated, unchanged, rejected },
  });
});

module.exports = router;
