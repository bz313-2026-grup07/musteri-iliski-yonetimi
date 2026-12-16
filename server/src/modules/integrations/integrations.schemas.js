const { z } = require('zod');

const MAX_RECORDS_PER_REQUEST = 1000;

// Kayıtların alanları tek tek customerFormat.parseCustomer ile doğrulanır; hatalı kayıt tüm isteği reddettirmez.
const syncCustomersSchema = z.object({
  customers: z.array(z.record(z.string(), z.unknown()), { error: 'customers bir dizi olmalı' })
    .min(1, 'En az bir müşteri gönderin')
    .max(MAX_RECORDS_PER_REQUEST, `Bir istekte en fazla ${MAX_RECORDS_PER_REQUEST} müşteri gönderilebilir`),
});

module.exports = { syncCustomersSchema, MAX_RECORDS_PER_REQUEST };
