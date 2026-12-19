const db = require('../../db');
const { TIMEZONE } = require('../../constants');
const { badRequest, notFound } = require('../../utils/httpError');
const { paginate } = require('../../utils/query');
const { readCsv } = require('./csv');
const { COLUMN_ALIASES, mapHeader, parseCallRow, phoneKey } = require('./callFormat');

const BATCH_SIZE = 1000;
const MAX_LISTED_UNKNOWN = 20;

const JOB_COLUMNS = [
  'j.id', 'j.type', 'j.file_name', 'j.status', 'j.total_rows', 'j.success_rows', 'j.failed_rows',
  'j.summary', 'j.started_by', 'u.full_name as started_by_name', 'j.started_at', 'j.finished_at',
];

function jobQuery() {
  return db('import_jobs as j').leftJoin('users as u', 'u.id', 'j.started_by').select(JOB_COLUMNS);
}

async function getJob(id) {
  const job = await jobQuery().where('j.id', id).first();
  if (!job) throw notFound('Aktarım bulunamadı');
  return job;
}

function listJobs(filters, pagination) {
  const query = jobQuery().orderBy('j.started_at', 'desc').orderBy('j.id', 'desc');
  if (filters.type) query.where('j.type', filters.type);
  return paginate(query, pagination);
}

async function listErrors(jobId, pagination) {
  await getJob(jobId);
  const query = db('import_errors').select('id', 'row_number', 'raw', 'reason').where({ job_id: jobId }).orderBy('row_number');
  return paginate(query, pagination);
}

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

async function insertInBatches(trx, table, rows, onConflict) {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    let q = trx(table).insert(rows.slice(i, i + BATCH_SIZE));
    if (onConflict) q = q.onConflict(onConflict).ignore();
    inserted += (await q.returning('id')).length;
  }
  return inserted;
}

// Satır, dosyadaki sütun sırası korunsun diye [sütun adı, değer] çiftleri olarak saklanır
// (jsonb nesnelerinde anahtar sırası korunmaz).
function rawRow(header, values) {
  const raw = header.map((name, i) => [name || `Sütun ${i + 1}`, values[i] ?? null]);
  values.slice(header.length).forEach((v) => raw.push(['(fazla)', v]));
  return raw;
}

/**
 * Santral çağrı dosyasını aktarır. Hatalı satırlar aktarımı durdurmaz, import_errors tablosuna yazılır.
 * Dosya biçimi tümden yanlışsa (okunamıyor, zorunlu sütun yok) aktarım kaydı açılmadan 400 döner.
 */
async function importCalls(buffer, fileName, userId) {
  const { header, rows } = readCsv(buffer);
  const { columns, missing } = mapHeader(header);
  if (missing.length) {
    throw badRequest('Dosyada zorunlu sütunlar bulunamadı', missing.map((field) => ({
      field,
      message: `Beklenen sütun adlarından biri: ${COLUMN_ALIASES[field].join(', ')}`,
    })));
  }

  const [{ id: jobId }] = await db('import_jobs')
    .insert({ type: 'calls', file_name: fileName?.slice(0, 255), status: 'running', total_rows: rows.length, started_by: userId })
    .returning('id');

  try {
    const result = await db.transaction(async (trx) => {
      const { agents, customers } = await loadMatchers(trx);
      const calls = [];
      const errors = [];
      const unknownExtensions = new Set();
      let unmatchedAgents = 0;
      let unmatchedCustomers = 0;

      for (const { line, values } of rows) {
        const parsed = values.length === header.length
          ? parseCallRow(values, columns)
          : { ok: false, reason: `Sütun sayısı başlıkla uyuşmuyor (${header.length} yerine ${values.length})` };
        if (!parsed.ok) {
          errors.push({ job_id: jobId, row_number: line, raw: JSON.stringify(rawRow(header, values)), reason: parsed.reason });
          continue;
        }
        const c = parsed.value;
        // Eşleşmeyen temsilci veya müşteri hata sayılmaz: çağrı yine kaydedilir, panelde "atanmamış" görünür.
        const agentId = c.extension ? agents.get(c.extension) ?? null : null;
        if (c.extension && !agentId) {
          unmatchedAgents += 1;
          if (unknownExtensions.size < MAX_LISTED_UNKNOWN) unknownExtensions.add(c.extension);
        }
        const customerId = c.phone ? customers.get(phoneKey(c.phone)) ?? null : null;
        if (c.phone && !customerId) unmatchedCustomers += 1;

        calls.push({
          external_id: c.externalId,
          call_at: trx.raw('?::timestamp AT TIME ZONE ?', [c.callAt, TIMEZONE]),
          direction: c.direction,
          duration_sec: c.durationSec,
          agent_id: agentId,
          customer_id: customerId,
          phone: c.phone,
          import_job_id: jobId,
        });
      }

      // Aynı çağrı daha önce (veya aynı dosyada) aktarıldıysa external_id çakışır ve satır sessizce atlanır.
      const inserted = await insertInBatches(trx, 'calls', calls, 'external_id');
      await insertInBatches(trx, 'import_errors', errors);

      return {
        success_rows: inserted,
        failed_rows: errors.length,
        summary: JSON.stringify({
          duplicates: calls.length - inserted,
          unmatchedAgents,
          unmatchedCustomers,
          unknownExtensions: [...unknownExtensions],
        }),
      };
    });

    await db('import_jobs').where({ id: jobId }).update({ ...result, status: 'completed', finished_at: db.fn.now() });
  } catch (err) {
    // Çağrılar geri alındı; aktarım kaydı yine de "başarısız" olarak kalsın ki ekranda görünsün.
    await db('import_jobs').where({ id: jobId }).update({ status: 'failed', finished_at: db.fn.now() });
    throw err;
  }

  return getJob(jobId);
}

module.exports = { importCalls, listJobs, getJob, listErrors };
