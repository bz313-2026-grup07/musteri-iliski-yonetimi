const db = require('../../db');
const { ROLES, OFFER_STATUS, OFFER_TRANSITIONS, TIMEZONE } = require('../../constants');
const { notFound, badRequest, forbidden } = require('../../utils/httpError');
const { paginate, containsPattern } = require('../../utils/query');

const CONTENT_COLUMNS = { title: 'title', scope: 'scope', amount: 'amount', currency: 'currency', offerDate: 'offer_date' };

function offerQuery() {
  return db('offers as o')
    .join('customers as c', 'c.id', 'o.customer_id')
    .leftJoin('users as u', 'u.id', 'o.user_id')
    .select(
      'o.id', 'o.customer_id', 'c.name as customer_name', 'c.company as customer_company',
      'o.user_id', 'u.full_name as user_name',
      'o.title', 'o.scope', 'o.amount', 'o.currency',
      // date sütunu Date nesnesine çevrilince saat dilimi yüzünden bir gün kayabiliyor; metin olarak alıyoruz.
      db.raw("to_char(o.offer_date, 'YYYY-MM-DD') AS offer_date"),
      'o.status', 'o.created_at', 'o.updated_at',
    );
}

// pg, decimal sütunu hassasiyet kaybı olmasın diye metin döndürür; 14 basamak Number'a sığdığı için çeviriyoruz.
const toOffer = (row) => row && { ...row, amount: Number(row.amount) };

function applyFilters(query, filters, currentUserId) {
  if (filters.q) {
    const pattern = containsPattern(filters.q);
    query.where((w) => w.whereILike('o.title', pattern).orWhereILike('c.name', pattern).orWhereILike('c.company', pattern));
  }
  if (filters.customerId) query.where('o.customer_id', filters.customerId);
  if (filters.userId) query.where('o.user_id', filters.userId === 'me' ? currentUserId : filters.userId);
  if (filters.status) query.whereIn('o.status', filters.status);
  if (filters.from) query.where('o.offer_date', '>=', filters.from);
  if (filters.to) query.where('o.offer_date', '<=', filters.to);
}

async function listOffers(filters, pagination, currentUserId) {
  const query = offerQuery();
  applyFilters(query, filters, currentUserId);
  query.orderBy('o.offer_date', 'desc').orderBy('o.id', 'desc');
  const result = await paginate(query, pagination);
  return { ...result, data: result.data.map(toOffer) };
}

async function getOffer(id) {
  const offer = await offerQuery().where('o.id', id).first();
  if (!offer) throw notFound('Teklif bulunamadı');
  return toOffer(offer);
}

async function createOffer(input, currentUserId) {
  const customer = await db('customers').where({ id: input.customerId }).first('id');
  if (!customer) throw badRequest('Müşteri bulunamadı');

  const row = {
    customer_id: input.customerId,
    user_id: currentUserId,
    title: input.title,
    scope: input.scope ?? null,
    amount: input.amount,
    currency: input.currency,
    // Sunucu UTC'de çalışsa bile "bugün" İstanbul gününe göre olmalı.
    offer_date: input.offerDate ?? db.raw(`(now() AT TIME ZONE '${TIMEZONE}')::date`),
    status: OFFER_STATUS.DRAFT,
  };
  const [{ id }] = await db('offers').insert(row).returning('id');
  return getOffer(id);
}

// Teklifi hazırlayan temsilci sorumludur; başkasının teklifini yalnızca yönetim değiştirebilir.
function assertCanModify(offer, user) {
  if (user.role !== ROLES.ADMIN && offer.user_id !== user.id) {
    throw forbidden('Yalnızca kendi teklifinizi değiştirebilirsiniz');
  }
}

function assertTransition(from, to) {
  if (from === to) return;
  if (!OFFER_TRANSITIONS[from].includes(to)) {
    throw badRequest(`Teklif "${from}" durumundan "${to}" durumuna geçemez`);
  }
}

async function updateOffer(id, input, user) {
  const current = await getOffer(id);
  assertCanModify(current, user);

  const contentChanges = Object.keys(input).filter((k) => k in CONTENT_COLUMNS);
  // Müşteriye sunulmuş teklifin içeriği değişirse müşterinin elindeki belgeyle kayıt uyuşmaz.
  if (contentChanges.length && current.status !== OFFER_STATUS.DRAFT) {
    throw badRequest('Yalnızca "hazırlandı" durumundaki teklifin içeriği değiştirilebilir');
  }
  if (input.status) assertTransition(current.status, input.status);

  const update = { updated_at: db.fn.now() };
  for (const key of contentChanges) update[CONTENT_COLUMNS[key]] = input[key];
  if (input.status) update.status = input.status;

  await db('offers').where({ id }).update(update);
  const updated = await getOffer(id);
  const changes = { fields: contentChanges };
  if (input.status && input.status !== current.status) changes.status = { from: current.status, to: input.status };
  return { offer: updated, changes };
}

async function deleteOffer(id, user) {
  const current = await getOffer(id);
  assertCanModify(current, user);
  // Sunulmuş teklif müşteriyle yapılan yazışmanın parçasıdır; iz kaybolmasın diye silinmez.
  if (current.status !== OFFER_STATUS.DRAFT) {
    throw badRequest('Yalnızca "hazırlandı" durumundaki teklif silinebilir');
  }
  await db('offers').where({ id }).del();
  return current;
}

module.exports = { listOffers, getOffer, createOffer, updateOffer, deleteOffer, assertTransition };
