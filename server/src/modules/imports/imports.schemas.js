const { z } = require('zod');

const IMPORT_TYPES = ['customers', 'calls', 'invoices'];

const listJobsSchema = z.object({
  type: z.enum(IMPORT_TYPES, { error: `Aktarım türü ${IMPORT_TYPES.join(', ')} olmalı` }).optional(),
});

module.exports = { listJobsSchema, IMPORT_TYPES };
