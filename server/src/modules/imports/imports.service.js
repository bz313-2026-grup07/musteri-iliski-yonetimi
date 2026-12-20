// Aktarım türlerinin (çağrı, müşteri) ortak altyapısı: dosya okuma, aktarım kaydı, hatalı satırlar, geçmiş.
const db = require('../../db');
const { ROLES } = require('../../constants');
const { badRequest, notFound } = require('../../utils/httpError');
const { paginate } = require('../../utils/query');
const { readCsv } = require('./csv');

const BATCH_SIZE = 1000;

const JOB_COLUMNS = [
  'j.id', 'j.type', 'j.file_name', 'j.status', 'j.total_rows', 'j.success_rows', 'j.failed_rows',
  'j.summary', 'j.started_by', 'u.full_name as started_by_name', 'j.started_at', 'j.finished_at',
];

function jobQuery() {
  return db('import_jobs as j').leftJoin('users as u', 'u.id', 'j.started_by').select(JOB_COLUMNS);
}

// Fatura aktarımları muhasebe verisi içerir; yalnızca yönetim görür.
const ADMIN_ONLY_TYPES = ['invoices'];
const hiddenFrom = (viewer) => (viewer && viewer.role !== ROLES.ADMIN ? ADMIN_ONLY_TYPES : []);

async function getJob(id, viewer) {
  const job = await jobQuery().where('j.id', id).first();
  if (!job || hiddenFrom(viewer).includes(job.type)) throw notFound('Aktarım bulunamadı');
  return job;
}

function listJobs(filters, pagination, viewer) {
  const query = jobQuery().orderBy('j.started_at', 'desc').orderBy('j.id', 'desc');
  if (filters.type) query.where('j.type', filters.type);
  const hidden = hiddenFrom(viewer);
  if (hidden.length) query.whereNotIn('j.type', hidden);
  return paginate(query, pagination);
}

async function listErrors(jobId, pagination, viewer) {
  await getJob(jobId, viewer);
  const query = db('import_errors').select('id', 'row_number', 'raw', 'reason').where({ job_id: jobId }).orderBy('row_number');
  return paginate(query, pagination);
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
 * CSV dosyasını okur ve başlığı ilgili biçimle eşler. Dosya bütünüyle kullanılamazsa
 * (okunamıyor, zorunlu sütun yok) aktarım kaydı açılmadan 400 fırlatılır.
 * @param {{ mapHeader: Function, aliases: Record<string, string[]> }} format
 */
function readTable(buffer, format) {
  const { header, rows } = readCsv(buffer);
  const { columns, missing } = format.mapHeader(header);
  if (missing.length) {
    throw badRequest('Dosyada zorunlu sütunlar bulunamadı', missing.map((field) => ({
      field,
      message: `Beklenen sütun adlarından biri: ${format.aliases[field].join(', ')}`,
    })));
  }
  return { header, rows, columns };
}

/** Satırları doğrular; geçerlileri ve satır numarasıyla birlikte hatalıları ayırır. */
function collectRows({ header, rows, columns }, parseRow) {
  const valid = [];
  const errors = [];
  for (const { line, values } of rows) {
    const parsed = values.length === header.length
      ? parseRow(values, columns)
      : { ok: false, reason: `Sütun sayısı başlıkla uyuşmuyor (${header.length} yerine ${values.length})` };
    if (parsed.ok) valid.push({ line, value: parsed.value });
    else errors.push({ row_number: line, raw: rawRow(header, values), reason: parsed.reason });
  }
  return { valid, errors };
}

/**
 * Bir aktarımı kayıt altına alarak çalıştırır. work(trx) tek bir veritabanı işlemi içinde çalışır;
 * beklenmeyen bir hatada yaptığı her şey geri alınır ve aktarım "failed" olarak işaretlenir.
 * @param {(trx) => Promise<{ successRows: number, errors: object[], summary: object }>} work
 */
async function runJob({ type, fileName, userId, totalRows }, work) {
  const [{ id: jobId }] = await db('import_jobs')
    .insert({ type, file_name: fileName?.slice(0, 255), status: 'running', total_rows: totalRows, started_by: userId ?? null })
    .returning('id');

  let errors;
  try {
    const result = await db.transaction(async (trx) => {
      const out = await work(trx, jobId);
      errors = out.errors;
      await insertInBatches(trx, 'import_errors', errors.map((e) => ({ ...e, job_id: jobId, raw: JSON.stringify(e.raw) })));
      return { success_rows: out.successRows, failed_rows: errors.length, summary: JSON.stringify(out.summary) };
    });
    await db('import_jobs').where({ id: jobId }).update({ ...result, status: 'completed', finished_at: db.fn.now() });
  } catch (err) {
    // Veriler geri alındı; aktarım kaydı yine de "başarısız" olarak kalsın ki ekranda görünsün.
    await db('import_jobs').where({ id: jobId }).update({ status: 'failed', finished_at: db.fn.now() });
    throw err;
  }

  return { job: await getJob(jobId), errors };
}

module.exports = { listJobs, getJob, listErrors, insertInBatches, readTable, collectRows, runJob, BATCH_SIZE };
