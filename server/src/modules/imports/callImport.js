// Santral çağrı dosyasının aktarımı (#21).
const { TIMEZONE } = require('../../constants');
const { readTable, collectRows, runJob, insertInBatches } = require('./imports.service');
const { COLUMN_ALIASES, mapHeader, parseCallRow, phoneKey } = require('./callFormat');

const MAX_LISTED_UNKNOWN = 20;

// Eşleştirme tabloları her aktarımda bir kez belleğe alınır; 16.000 müşteri için satır başına sorgudan çok daha hızlı.
async function loadMatchers(trx) {
  const agents = new Map();
  for (const u of await trx('users').select('id', 'extension').whereNotNull('extension')) agents.set(u.extension, u.id);

  // Aynı numara birden fazla müşteride kayıtlıysa hangisinin aradığı bilinemez; bu numaralar eşleştirilmez.
  const customers = new Map();
  for (const c of await trx('customers').select('id', 'phone').whereNotNull('phone')) {
    const key = phoneKey(c.phone);
    if (key) customers.set(key, customers.has(key) ? null : c.id);
  }
  return { agents, customers };
}

/** Hatalı satırlar aktarımı durdurmaz; aynı çağrı external_id sayesinde bir kez eklenir. */
async function importCalls(buffer, fileName, userId) {
  const table = readTable(buffer, { mapHeader, aliases: COLUMN_ALIASES });
  const { valid, errors } = collectRows(table, parseCallRow);

  const { job } = await runJob({ type: 'calls', fileName, userId, totalRows: table.rows.length }, async (trx, jobId) => {
    const { agents, customers } = await loadMatchers(trx);
    const unknownExtensions = new Set();
    let unmatchedAgents = 0;
    let unmatchedCustomers = 0;

    const calls = valid.map(({ value: c }) => {
      // Eşleşmeyen temsilci veya müşteri hata sayılmaz: çağrı yine kaydedilir, panelde "atanmamış" görünür.
      const agentId = c.extension ? agents.get(c.extension) ?? null : null;
      if (c.extension && !agentId) {
        unmatchedAgents += 1;
        if (unknownExtensions.size < MAX_LISTED_UNKNOWN) unknownExtensions.add(c.extension);
      }
      const customerId = c.phone ? customers.get(phoneKey(c.phone)) ?? null : null;
      if (c.phone && !customerId) unmatchedCustomers += 1;

      return {
        external_id: c.externalId,
        call_at: trx.raw('?::timestamp AT TIME ZONE ?', [c.callAt, TIMEZONE]),
        direction: c.direction,
        duration_sec: c.durationSec,
        agent_id: agentId,
        customer_id: customerId,
        phone: c.phone,
        import_job_id: jobId,
      };
    });

    // Aynı çağrı daha önce (veya aynı dosyada) aktarıldıysa external_id çakışır ve satır sessizce atlanır.
    const inserted = await insertInBatches(trx, 'calls', calls, 'external_id');
    return {
      successRows: inserted,
      errors,
      summary: { duplicates: calls.length - inserted, unmatchedAgents, unmatchedCustomers, unknownExtensions: [...unknownExtensions] },
    };
  });
  return job;
}

module.exports = { importCalls };
