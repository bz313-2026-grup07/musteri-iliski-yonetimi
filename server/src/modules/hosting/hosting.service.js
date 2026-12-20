const db = require('../../db');
const { HOSTING_WARNING_DAYS } = require('../../constants');
const { notFound, badRequest } = require('../../utils/httpError');
const { paginate, containsPattern } = require('../../utils/query');
const { TODAY_SQL, toNumber } = require('../../utils/schemas');

const COLUMNS = {
  kind: 'kind', name: 'name', provider: 'provider', startDate: 'start_date', endDate: 'end_date',
  price: 'price', currency: 'currency', autoRenew: 'auto_renew', notes: 'notes',
};
const DAYS_LEFT = `(h.end_date - ${TODAY_SQL})`;

function hostingQuery() {
  return db('hosting_services as h')
    .join('customers as c', 'c.id', 'h.customer_id')
    .select(
      'h.id', 'h.customer_id', 'c.name as customer_name', 'c.company as customer_company',
      'h.kind', 'h.name', 'h.provider', 'h.price', 'h.currency', 'h.auto_renew', 'h.notes',
      // date sütunları saat dilimi kayması olmasın diye gün metni olarak döner.
      db.raw("to_char(h.start_date, 'YYYY-MM-DD') AS start_date"),
      db.raw("to_char(h.end_date, 'YYYY-MM-DD') AS end_date"),
      db.raw(`${DAYS_LEFT}::int AS days_left`),
      'h.created_at', 'h.updated_at',
    );
}

const toService = (row) => row && { ...row, price: toNumber(row.price) };

function applyState(query, state) {
  if (state === 'expired') query.whereRaw(`${DAYS_LEFT} < 0`);
  if (state === 'soon') query.whereRaw(`${DAYS_LEFT} BETWEEN 0 AND ?`, [HOSTING_WARNING_DAYS]);
  if (state === 'active') query.whereRaw(`${DAYS_LEFT} > ?`, [HOSTING_WARNING_DAYS]);
}

function applyFilters(query, filters) {
  if (filters.q) {
    const pattern = containsPattern(filters.q);
    query.where((w) => w.whereILike('h.name', pattern).orWhereILike('c.name', pattern).orWhereILike('c.company', pattern));
  }
  if (filters.customerId) query.where('h.customer_id', filters.customerId);
  if (filters.kind) query.where('h.kind', filters.kind);
}

async function stateCounts(filters) {
  const query = db('hosting_services as h').join('customers as c', 'c.id', 'h.customer_id');
  applyFilters(query, filters);
  const row = await query.first(
    db.raw(`count(*) FILTER (WHERE ${DAYS_LEFT} < 0)::int AS expired`),
    db.raw(`count(*) FILTER (WHERE ${DAYS_LEFT} BETWEEN 0 AND ?)::int AS soon`, [HOSTING_WARNING_DAYS]),
    db.raw(`count(*) FILTER (WHERE ${DAYS_LEFT} > ?)::int AS active`, [HOSTING_WARNING_DAYS]),
  );
  return row;
}

async function listHosting(filters, pagination) {
  const query = hostingQuery();
  applyFilters(query, filters);
  applyState(query, filters.state);
  // Süresi en yakın olan (veya en çok geçmiş olan) en üstte.
  query.orderBy('h.end_date', 'asc').orderBy('h.id', 'asc');
  const [result, counts] = await Promise.all([paginate(query, pagination), stateCounts(filters)]);
  return {
    data: result.data.map(toService),
    meta: { ...result.meta, counts, warningDays: HOSTING_WARNING_DAYS },
  };
}

async function getHosting(id) {
  const row = await hostingQuery().where('h.id', id).first();
  if (!row) throw notFound('Hizmet bulunamadı');
  return toService(row);
}

function toRow(input) {
  const row = {};
  for (const [field, column] of Object.entries(COLUMNS)) {
    if (input[field] !== undefined) row[column] = input[field];
  }
  return row;
}

async function createHosting(input) {
  const customer = await db('customers').where({ id: input.customerId }).first('id');
  if (!customer) throw badRequest('Müşteri bulunamadı');
  const [{ id }] = await db('hosting_services')
    .insert({ customer_id: input.customerId, ...toRow(input) })
    .returning('id');
  return getHosting(id);
}

async function updateHosting(id, input) {
  const current = await getHosting(id);
  // Yalnızca biri değiştiğinde de iki tarihin sırası kayıttaki diğer değere göre korunmalı.
  const start = input.startDate === undefined ? current.start_date : input.startDate;
  const end = input.endDate ?? current.end_date;
  if (start && start > end) throw badRequest('Bitiş tarihi başlangıçtan önce olamaz');
  await db('hosting_services').where({ id }).update({ ...toRow(input), updated_at: db.fn.now() });
  return getHosting(id);
}

async function deleteHosting(id) {
  const current = await getHosting(id);
  await db('hosting_services').where({ id }).del();
  return current;
}

module.exports = { listHosting, getHosting, createHosting, updateHosting, deleteHosting };
