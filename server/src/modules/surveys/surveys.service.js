const db = require('../../db');
const { TIMEZONE } = require('../../constants');
const { notFound, badRequest } = require('../../utils/httpError');
const { paginate } = require('../../utils/query');

function surveyQuery() {
  return db('surveys as s')
    .join('customers as c', 'c.id', 's.customer_id')
    .leftJoin('tickets as t', 't.id', 's.ticket_id')
    .leftJoin('users as u', 'u.id', 's.collected_by')
    .select(
      's.id', 's.customer_id', 'c.name as customer_name', 'c.company as customer_company',
      's.ticket_id', 't.ticket_no', 's.score', 's.comment', 's.channel',
      's.collected_by', 'u.full_name as collected_by_name', 's.collected_at',
    );
}

// Tarihler İstanbul gününe göre yorumlanır; iki uç da dahil.
function applyFilters(query, filters, { withScore = true } = {}) {
  if (filters.customerId) query.where('s.customer_id', filters.customerId);
  if (withScore && filters.score) query.where('s.score', filters.score);
  if (filters.from) query.whereRaw(`s.collected_at >= (?::date)::timestamp AT TIME ZONE '${TIMEZONE}'`, [filters.from]);
  if (filters.to) query.whereRaw(`s.collected_at < ((?::date) + 1)::timestamp AT TIME ZONE '${TIMEZONE}'`, [filters.to]);
}

/**
 * Seçilen dönemin memnuniyet özeti. Puan filtresi özete uygulanmaz; dağılımın tamamı görünsün.
 * Memnun: 4-5 puan, memnun değil: 1-2 puan (CSAT yaklaşımı).
 */
async function summarize(filters) {
  const query = db('surveys as s');
  applyFilters(query, filters, { withScore: false });
  const rows = await query.select('s.score').count('* as n').groupBy('s.score');
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of rows) distribution[r.score] = Number(r.n);
  const count = Object.values(distribution).reduce((a, b) => a + b, 0);
  const total = Object.entries(distribution).reduce((sum, [score, n]) => sum + Number(score) * n, 0);
  const satisfied = distribution[4] + distribution[5];
  return {
    count,
    average: count ? Math.round((total / count) * 100) / 100 : null,
    satisfiedPercent: count ? Math.round((satisfied / count) * 100) : null,
    distribution,
  };
}

async function listSurveys(filters, pagination) {
  const query = surveyQuery();
  applyFilters(query, filters);
  query.orderBy('s.collected_at', 'desc').orderBy('s.id', 'desc');
  const [result, summary] = await Promise.all([paginate(query, pagination), summarize(filters)]);
  return { data: result.data, meta: { ...result.meta, summary } };
}

async function getSurvey(id) {
  const row = await surveyQuery().where('s.id', id).first();
  if (!row) throw notFound('Anket sonucu bulunamadı');
  return row;
}

async function createSurvey(input, currentUserId) {
  const customer = await db('customers').where({ id: input.customerId }).first('id');
  if (!customer) throw badRequest('Müşteri bulunamadı');
  if (input.ticketId) {
    const ticket = await db('tickets').where({ id: input.ticketId }).first('customer_id');
    if (!ticket) throw badRequest('Bilet bulunamadı');
    if (ticket.customer_id !== input.customerId) throw badRequest('Bilet bu müşteriye ait değil');
  }
  const [{ id }] = await db('surveys').insert({
    customer_id: input.customerId,
    ticket_id: input.ticketId ?? null,
    score: input.score,
    comment: input.comment ?? null,
    channel: input.channel,
    collected_by: currentUserId,
    ...(input.collectedAt ? { collected_at: input.collectedAt } : {}),
  }).returning('id');
  return getSurvey(id);
}

async function deleteSurvey(id) {
  const current = await getSurvey(id);
  await db('surveys').where({ id }).del();
  return current;
}

module.exports = { listSurveys, getSurvey, createSurvey, deleteSurvey };
