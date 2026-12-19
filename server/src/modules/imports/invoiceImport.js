// e-Fatura / muhasebe programından alınan fatura listesinin aktarımı.
// Fatura numarasıyla eşleştirilir: kayıtlıysa güncellenir, değilse eklenir; müşteri eski sistem numarasıyla bulunur.
const { readTable, collectRows, runJob, BATCH_SIZE } = require('./imports.service');
const { COLUMN_ALIASES, mapHeader, parseInvoiceRow } = require('./invoiceFormat');

const MAX_LISTED_UNKNOWN = 20;
const SET_COLUMNS = ['customer_id', 'issue_date', 'due_date', 'amount', 'currency', 'status', 'paid_at', 'payment_ref'];
const TYPES = {
  invoice_no: 'text', customer_id: 'int', issue_date: 'date', due_date: 'date', amount: 'numeric',
  currency: 'text', status: 'text', paid_at: 'date', payment_ref: 'text',
};

// Değişmeyen faturaya dokunulmaz; eklenen, güncellenen ve değişmeyen ayrı sayılır.
async function upsertInvoices(trx, records) {
  const columns = ['invoice_no', ...SET_COLUMNS];
  const sql = `
    INSERT INTO invoices AS i (${columns.join(', ')}, source)
    SELECT ${columns.join(', ')}, 'aktarim'
      FROM jsonb_to_recordset(?::jsonb) AS r(${columns.map((c) => `${c} ${TYPES[c]}`).join(', ')})
    ON CONFLICT (invoice_no) DO UPDATE
       SET ${SET_COLUMNS.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}, updated_at = now()
     WHERE (${SET_COLUMNS.map((c) => `i.${c}`).join(', ')}) IS DISTINCT FROM (${SET_COLUMNS.map((c) => `EXCLUDED.${c}`).join(', ')})
    RETURNING (xmax = 0) AS inserted`;

  const counts = { inserted: 0, updated: 0, unchanged: 0 };
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);
    const { rows } = await trx.raw(sql, [JSON.stringify(batch)]);
    const inserted = rows.filter((r) => r.inserted).length;
    counts.inserted += inserted;
    counts.updated += rows.length - inserted;
    counts.unchanged += batch.length - rows.length;
  }
  return counts;
}

async function importInvoices(buffer, fileName, userId) {
  const table = readTable(buffer, { mapHeader, aliases: COLUMN_ALIASES });
  const { valid, errors } = collectRows(table, parseInvoiceRow);

  const { job } = await runJob({ type: 'invoices', fileName, userId, totalRows: table.rows.length }, async (trx) => {
    const raws = new Map(table.rows.map((r) => [r.line, r.values]));
    const rawOf = (line) => table.header.map((h, i) => [h, raws.get(line)[i] ?? null]);

    const customers = new Map();
    for (const c of await trx('customers').whereNotNull('source_id').select('id', 'source_id')) customers.set(c.source_id, c.id);

    const records = [];
    const rejected = [];
    const seen = new Map();
    const unknownCustomers = new Set();
    for (const { line, value } of valid) {
      const { customer, ...invoice } = value;
      if (seen.has(invoice.invoice_no)) {
        rejected.push({ row_number: line, reason: `Fatura numarası "${invoice.invoice_no}" daha önce geçti (satır ${seen.get(invoice.invoice_no)})` });
        continue;
      }
      seen.set(invoice.invoice_no, line);
      const customerId = customers.get(customer);
      if (!customerId) {
        // Fatura müşterisiz kaydedilemez; önce müşteri listesinin aktarılması gerekir.
        rejected.push({ row_number: line, reason: `Müşteri numarası "${customer}" kayıtlı bir müşteriyle eşleşmedi` });
        if (unknownCustomers.size < MAX_LISTED_UNKNOWN) unknownCustomers.add(customer);
        continue;
      }
      records.push({ ...invoice, customer_id: customerId });
    }

    const counts = await upsertInvoices(trx, records);
    const allErrors = [...errors, ...rejected.map((r) => ({ ...r, raw: rawOf(r.row_number) }))]
      .sort((a, b) => a.row_number - b.row_number);
    return {
      successRows: counts.inserted + counts.updated,
      errors: allErrors,
      summary: { ...counts, unknownCustomers: [...unknownCustomers] },
    };
  });
  return job;
}

module.exports = { importInvoices };
