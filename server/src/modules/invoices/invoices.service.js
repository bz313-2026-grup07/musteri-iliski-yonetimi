const db = require('../../db');
const { INVOICE_STATUS } = require('../../constants');
const { notFound, badRequest, conflict } = require('../../utils/httpError');
const { paginate, containsPattern } = require('../../utils/query');
const { TODAY_SQL, toNumber } = require('../../utils/schemas');

const COLUMNS = {
  invoiceNo: 'invoice_no', offerId: 'offer_id', issueDate: 'issue_date', dueDate: 'due_date',
  amount: 'amount', currency: 'currency', notes: 'notes', status: 'status', paidAt: 'paid_at', paymentRef: 'payment_ref',
};
const IS_OVERDUE = `(i.status = 'bekliyor' AND i.due_date < ${TODAY_SQL})`;

function invoiceQuery() {
  return db('invoices as i')
    .join('customers as c', 'c.id', 'i.customer_id')
    .leftJoin('offers as o', 'o.id', 'i.offer_id')
    .select(
      'i.id', 'i.invoice_no', 'i.customer_id', 'c.name as customer_name', 'c.company as customer_company',
      'i.offer_id', 'o.title as offer_title', 'i.amount', 'i.currency', 'i.status', 'i.payment_ref', 'i.notes', 'i.source',
      // date sütunları saat dilimi kayması olmasın diye gün metni olarak döner.
      db.raw("to_char(i.issue_date, 'YYYY-MM-DD') AS issue_date"),
      db.raw("to_char(i.due_date, 'YYYY-MM-DD') AS due_date"),
      db.raw("to_char(i.paid_at, 'YYYY-MM-DD') AS paid_at"),
      db.raw(`${IS_OVERDUE} AS overdue`),
      'i.created_at', 'i.updated_at',
    );
}

const toInvoice = (row) => row && { ...row, amount: toNumber(row.amount) };

function applyFilters(query, filters) {
  if (filters.q) {
    const pattern = containsPattern(filters.q);
    query.where((w) => w.whereILike('i.invoice_no', pattern).orWhereILike('c.name', pattern).orWhereILike('c.company', pattern)
      .orWhereILike('i.payment_ref', pattern));
  }
  if (filters.customerId) query.where('i.customer_id', filters.customerId);
  if (filters.status) query.whereIn('i.status', filters.status);
  if (filters.overdue === true) query.whereRaw(IS_OVERDUE);
  if (filters.overdue === false) query.whereRaw(`NOT ${IS_OVERDUE}`);
  if (filters.from) query.where('i.issue_date', '>=', filters.from);
  if (filters.to) query.where('i.issue_date', '<=', filters.to);
}

// Filtredeki faturaların durum ve para birimine göre toplamları; farklı para birimleri toplanmaz.
async function summarize(filters) {
  const query = db('invoices as i').join('customers as c', 'c.id', 'i.customer_id');
  applyFilters(query, filters);
  const rows = await query
    .select('i.currency', db.raw(`CASE WHEN ${IS_OVERDUE} THEN 'gecikmis' ELSE i.status END AS bucket`))
    .sum('i.amount as total').count('* as n')
    .groupBy('i.currency', 'bucket');
  const summary = {};
  for (const r of rows) {
    summary[r.bucket] ??= { count: 0, totals: {} };
    summary[r.bucket].count += Number(r.n);
    summary[r.bucket].totals[r.currency] = toNumber(r.total);
  }
  return summary;
}

async function listInvoices(filters, pagination) {
  const query = invoiceQuery();
  applyFilters(query, filters);
  query.orderBy('i.issue_date', 'desc').orderBy('i.id', 'desc');
  const [result, summary] = await Promise.all([paginate(query, pagination), summarize(filters)]);
  return { data: result.data.map(toInvoice), meta: { ...result.meta, summary } };
}

async function getInvoice(id) {
  const row = await invoiceQuery().where('i.id', id).first();
  if (!row) throw notFound('Fatura bulunamadı');
  return toInvoice(row);
}

async function assertOfferOfCustomer(offerId, customerId) {
  if (!offerId) return;
  const offer = await db('offers').where({ id: offerId }).first('customer_id');
  if (!offer) throw badRequest('Teklif bulunamadı');
  if (offer.customer_id !== customerId) throw badRequest('Teklif bu müşteriye ait değil');
}

/**
 * Ödeme bilgisi durumla tutarlı tutulur: ödendi ise ödeme tarihi (verilmezse bugün) yazılır,
 * ödenmedi veya iptal ise ödeme tarihi ve dekont numarası temizlenir.
 */
function toRow(input, status) {
  const row = {};
  for (const [field, column] of Object.entries(COLUMNS)) {
    if (input[field] !== undefined) row[column] = input[field];
  }
  if (status === INVOICE_STATUS.PAID) {
    if (input.paidAt === undefined || input.paidAt === null) row.paid_at ??= db.raw(TODAY_SQL);
  } else if (status !== undefined) {
    row.paid_at = null;
    row.payment_ref = null;
  }
  return row;
}

async function insertOrConflict(promise) {
  try {
    return await promise;
  } catch (err) {
    if (err.code === '23505') throw conflict('Bu fatura numarası zaten kayıtlı');
    throw err;
  }
}

async function createInvoice(input) {
  const customer = await db('customers').where({ id: input.customerId }).first('id');
  if (!customer) throw badRequest('Müşteri bulunamadı');
  await assertOfferOfCustomer(input.offerId, input.customerId);
  const [{ id }] = await insertOrConflict(db('invoices')
    .insert({ customer_id: input.customerId, ...toRow(input, input.status), source: 'elle' })
    .returning('id'));
  return getInvoice(id);
}

async function updateInvoice(id, input) {
  const current = await getInvoice(id);
  const issue = input.issueDate ?? current.issue_date;
  const due = input.dueDate === undefined ? current.due_date : input.dueDate;
  if (due && due < issue) throw badRequest('Vade tarihi fatura tarihinden önce olamaz');
  if (input.offerId !== undefined) await assertOfferOfCustomer(input.offerId, current.customer_id);

  // Durum değişmiyorsa ödeme alanları da olduğu gibi kalır (ör. yalnızca not güncellemesi).
  const statusChanged = input.status !== undefined && input.status !== current.status;
  const row = toRow(input, statusChanged ? input.status : undefined);
  if (!statusChanged && current.status !== INVOICE_STATUS.PAID && (input.paidAt || input.paymentRef)) {
    throw badRequest('Ödeme bilgisi yalnızca ödendi durumundaki faturaya girilebilir');
  }
  await insertOrConflict(db('invoices').where({ id }).update({ ...row, updated_at: db.fn.now() }));
  return { invoice: await getInvoice(id), from: current.status };
}

// Ödenmiş faturanın kaydı muhasebe açısından silinmez; yanlışsa iptal edilir.
async function deleteInvoice(id) {
  const current = await getInvoice(id);
  if (current.status === INVOICE_STATUS.PAID) throw badRequest('Ödenmiş fatura silinemez; gerekiyorsa iptal edin');
  await db('invoices').where({ id }).del();
  return current;
}

module.exports = { listInvoices, getInvoice, createInvoice, updateInvoice, deleteInvoice };
