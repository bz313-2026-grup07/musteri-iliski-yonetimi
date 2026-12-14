const { z } = require('zod');

const IMPORT_TYPES = ['customers', 'calls'];

const listJobsSchema = z.object({
  type: z.enum(IMPORT_TYPES, { error: `Aktarım türü ${IMPORT_TYPES.join(' veya ')} olmalı` }).optional(),
});

module.exports = { listJobsSchema, IMPORT_TYPES };
