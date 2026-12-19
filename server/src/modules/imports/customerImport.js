// Eski sistemdeki müşterilerin toplu (CSV) ve sürekli (API) aktarımı (#22).
// Her müşteri eski sistemdeki numarasıyla (source_id) eşleştirilir: varsa güncellenir, yoksa eklenir.
const { readTable, collectRows, runJob, BATCH_SIZE } = require('./imports.service');
const { COLUMN_ALIASES, mapHeader, parseCustomer, parseCustomerRow } = require('./customerFormat');

const MAX_LISTED_UNKNOWN = 20;
const DB_COLUMNS = Object.freeze({
  name: 'name', company: 'company', email: 'email', phone: 'phone', city: 'city',
  address: 'address', description: 'description', ownerId: 'owner_id',
});

// Temsilci e-posta adresiyle ya da dahili numarasıyla belirtilebilir.
async function loadOwners(trx) {
  const owners = new Map();
  for (const u of await trx('users').select('id', 'email', 'extension')) {
    owners.set(u.email.toLowerCase(), u.id);
    if (u.extension) owners.set(u.extension, u.id);
  }
  return owners;
}

/**
 * Aynı alan kümesine sahip kayıtları tek sorguda ekler veya günceller.
 * Değişmeyen kayıtlara dokunulmaz (updated_at da değişmez); böylece eklenen, güncellenen ve değişmeyen ayrı sayılır.
 * Temsilci eşleşmediğinde veya boş geldiğinde mevcut temsilci korunur.
 */
async function upsertGroup(trx, records, fields) {
  const setColumns = fields.map((f) => DB_COLUMNS[f]);
  const columns = ['source_id', ...setColumns];
  const newValue = (c) => (c === 'owner_id' ? 'COALESCE(EXCLUDED.owner_id, c.owner_id)' : `EXCLUDED.${c}`);
  const sql = `
    INSERT INTO customers AS c (${columns.join(', ')})
    SELECT ${columns.join(', ')}
      FROM jsonb_to_recordset(?::jsonb) AS r(${columns.map((c) => `${c} ${c === 'owner_id' ? 'int' : 'text'}`).join(', ')})
    ON CONFLICT (source_id) DO UPDATE
       SET ${setColumns.map((c) => `${c} = ${newValue(c)}`).join(', ')}, updated_at = now()
     WHERE (${setColumns.map((c) => `c.${c}`).join(', ')}) IS DISTINCT FROM (${setColumns.map(newValue).join(', ')})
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

/**
 * Doğrulanmış kayıtları yazar. items: [{ ref, value }] (ref: satır numarası veya API'deki sıra).
 * Aynı müşteri numarası ikinci kez geçerse o kayıt reddedilir; hangisinin doğru olduğu bilinemez.
 */
async function writeCustomers(trx, items, refLabel) {
  const owners = await loadOwners(trx);
  const groups = new Map();
  const seen = new Map();
  const rejected = [];
  const unknownOwners = new Set();
  let unmatchedOwners = 0;

  for (const { ref, value } of items) {
    if (seen.has(value.sourceId)) {
      rejected.push({ ref, reason: `Müşteri numarası "${value.sourceId}" daha önce geçti (${seen.get(value.sourceId)})` });
      continue;
    }
    seen.set(value.sourceId, refLabel(ref));

    const record = { source_id: value.sourceId };
    for (const [field, v] of Object.entries(value.fields)) record[DB_COLUMNS[field]] = v;
    if ('owner' in value) {
      record.owner_id = value.owner ? owners.get(value.owner.toLowerCase()) ?? null : null;
      if (value.owner && !record.owner_id) {
        unmatchedOwners += 1;
        if (unknownOwners.size < MAX_LISTED_UNKNOWN) unknownOwners.add(value.owner);
      }
    }

    const fields = [...Object.keys(value.fields), ...('owner' in value ? ['ownerId'] : [])];
    const key = fields.join(',');
    if (!groups.has(key)) groups.set(key, { fields, records: [] });
    groups.get(key).records.push(record);
  }

  const counts = { inserted: 0, updated: 0, unchanged: 0 };
  for (const { fields, records } of groups.values()) {
    const c = await upsertGroup(trx, records, fields);
    counts.inserted += c.inserted;
    counts.updated += c.updated;
    counts.unchanged += c.unchanged;
  }
  return { counts, rejected, unmatchedOwners, unknownOwners: [...unknownOwners] };
}

/** Toplu aktarım: eski sistemden alınan CSV dosyası. */
async function importCustomers(buffer, fileName, userId) {
  const table = readTable(buffer, { mapHeader, aliases: COLUMN_ALIASES });
  const { valid, errors } = collectRows(table, parseCustomerRow);

  const { job } = await runJob({ type: 'customers', fileName, userId, totalRows: table.rows.length }, async (trx) => {
    const raws = new Map(table.rows.map((r) => [r.line, r.values]));
    const { counts, rejected, unmatchedOwners, unknownOwners } = await writeCustomers(
      trx, valid.map(({ line, value }) => ({ ref: line, value })), (ref) => `satır ${ref}`,
    );
    const allErrors = [
      ...errors,
      ...rejected.map(({ ref, reason }) => ({
        row_number: ref, reason, raw: table.header.map((h, i) => [h, raws.get(ref)[i] ?? null]),
      })),
    ].sort((a, b) => a.row_number - b.row_number);

    return {
      successRows: counts.inserted + counts.updated,
      errors: allErrors,
      summary: { ...counts, unmatchedOwners, unknownOwners },
    };
  });
  return job;
}

/**
 * Sürekli aktarım: eski sistem yeni veya değişen müşterileri JSON olarak gönderir.
 * Her istek de bir aktarım kaydı açar; reddedilen kayıtlar yanıtta sıralarıyla döner.
 */
async function syncCustomers(records) {
  const valid = [];
  const errors = [];
  records.forEach((record, index) => {
    const parsed = parseCustomer(record);
    if (parsed.ok) valid.push({ ref: index + 1, value: parsed.value });
    else errors.push({ row_number: index + 1, raw: record, reason: parsed.reason });
  });

  const { job, errors: allErrors } = await runJob(
    { type: 'customers', fileName: 'API (sürekli aktarım)', userId: null, totalRows: records.length },
    async (trx) => {
      const { counts, rejected, unmatchedOwners, unknownOwners } = await writeCustomers(trx, valid, (ref) => `${ref}. kayıt`);
      const merged = [
        ...errors,
        ...rejected.map(({ ref, reason }) => ({ row_number: ref, raw: records[ref - 1], reason })),
      ].sort((a, b) => a.row_number - b.row_number);
      return { successRows: counts.inserted + counts.updated, errors: merged, summary: { ...counts, unmatchedOwners, unknownOwners } };
    },
  );

  return {
    job,
    rejected: allErrors.map((e) => ({ index: e.row_number - 1, sourceId: e.raw?.sourceId ?? null, reason: e.reason })),
  };
}

module.exports = { importCustomers, syncCustomers };
