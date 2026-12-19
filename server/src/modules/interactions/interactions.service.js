const db = require('../../db');
const { TIMEZONE, ROLES } = require('../../constants');
const { notFound, badRequest, forbidden } = require('../../utils/httpError');
const { paginate } = require('../../utils/query');

const COLUMN_OF = {
  occurredAt: 'occurred_at',
  channel: 'channel',
  direction: 'direction',
  durationSec: 'duration_sec',
  note: 'note',
  outcome: 'outcome',
  followUpAt: 'follow_up_at',
};

function interactionQuery() {
  return db('interactions as i')
    .join('customers as c', 'c.id', 'i.customer_id')
    .leftJoin('users as u', 'u.id', 'i.user_id')
    .select(
      'i.id', 'i.customer_id', 'c.name as customer_name', 'c.company as customer_company',
      'i.user_id', 'u.full_name as user_name',
      'i.occurred_at', 'i.channel', 'i.direction', 'i.duration_sec',
      'i.note', 'i.outcome', 'i.follow_up_at', 'i.follow_up_done_at', 'i.created_at', 'i.updated_at',
    );
}

function toRow(input) {
  const row = {};
  for (const [field, column] of Object.entries(COLUMN_OF)) {
    if (input[field] !== undefined) row[column] = input[field];
  }
  // Takip tamamlandı olarak işaretlenir ya da geri alınır. Takip tarihi yeniden
  // planlanırsa (followUpDone gönderilmeden) hatırlatma tekrar bekleyen duruma döner.
  if (input.followUpDone !== undefined) {
    row.follow_up_done_at = input.followUpDone ? db.fn.now() : null;
  } else if (input.followUpAt !== undefined) {
    row.follow_up_done_at = null;
  }
  return row;
}

function applyFilters(query, filters, currentUserId) {
  if (filters.customerId) query.where('i.customer_id', filters.customerId);
  if (filters.userId) query.where('i.user_id', filters.userId === 'me' ? currentUserId : filters.userId);
  if (filters.channel) query.where('i.channel', filters.channel);

  // Tarihler İstanbul gününe göre yorumlanır; iki uç da dahil.
  if (filters.from) {
    query.whereRaw(`i.occurred_at >= (?::date)::timestamp AT TIME ZONE '${TIMEZONE}'`, [filters.from]);
  }
  if (filters.to) {
    query.whereRaw(`i.occurred_at < ((?::date) + 1)::timestamp AT TIME ZONE '${TIMEZONE}'`, [filters.to]);
  }

  // Tamamlanan takipler hiçbir takip listesinde görünmez.
  if (filters.followUp) query.whereNull('i.follow_up_done_at');
  if (filters.followUp === 'pending') query.where('i.follow_up_at', '>=', db.fn.now());
  if (filters.followUp === 'overdue') query.where('i.follow_up_at', '<', db.fn.now());
}

function listInteractions(filters, pagination, currentUserId) {
  const query = interactionQuery();
  applyFilters(query, filters, currentUserId);
  // Takip listesinde en yakın tarih üstte olmalı; diğer listelerde en yeni görüşme.
  if (filters.followUp) query.orderBy('i.follow_up_at', 'asc');
  else query.orderBy('i.occurred_at', 'desc');
  query.orderBy('i.id', 'desc');
  return paginate(query, pagination);
}

async function getInteraction(id) {
  const interaction = await interactionQuery().where('i.id', id).first();
  if (!interaction) throw notFound('Görüşme notu bulunamadı');
  return interaction;
}

function assertFollowUpOrder(occurredAt, followUpAt) {
  if (followUpAt && new Date(followUpAt) < new Date(occurredAt)) {
    throw badRequest('Takip tarihi görüşme tarihinden önce olamaz');
  }
}

async function createInteraction(input, currentUserId) {
  const customer = await db('customers').where({ id: input.customerId }).first('id');
  if (!customer) throw badRequest('Müşteri bulunamadı');

  // Tarih verilmezse şema kuralı takip tarihini karşılaştıramaz; o yüzden "şimdi" burada atanır.
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  assertFollowUpOrder(occurredAt, input.followUpAt);

  const [{ id }] = await db('interactions')
    .insert({ customer_id: input.customerId, user_id: currentUserId, ...toRow({ ...input, occurredAt }) })
    .returning('id');
  return getInteraction(id);
}

// Görüşme notu onu yazan temsilcinin kaydıdır; başkasının notunu yalnızca yönetim değiştirebilir.
function assertCanModify(interaction, user) {
  if (user.role !== ROLES.ADMIN && interaction.user_id !== user.id) {
    throw forbidden('Yalnızca kendi görüşme notunuzu değiştirebilirsiniz');
  }
}

async function updateInteraction(id, input, user) {
  const current = await getInteraction(id);
  assertCanModify(current, user);

  // Yalnızca biri değiştiğinde de iki tarihin sırası kayıttaki diğer değere göre korunmalı.
  assertFollowUpOrder(
    input.occurredAt ?? current.occurred_at,
    input.followUpAt === undefined ? current.follow_up_at : input.followUpAt,
  );

  const followUpAt = input.followUpAt === undefined ? current.follow_up_at : input.followUpAt;
  if (input.followUpDone && !followUpAt) {
    throw badRequest('Bu görüşme notunda takip tarihi yok');
  }

  await db('interactions').where({ id }).update({ ...toRow(input), updated_at: db.fn.now() });
  return getInteraction(id);
}

async function deleteInteraction(id, user) {
  const current = await getInteraction(id);
  assertCanModify(current, user);
  await db('interactions').where({ id }).del();
  return current;
}

module.exports = { listInteractions, getInteraction, createInteraction, updateInteraction, deleteInteraction };
