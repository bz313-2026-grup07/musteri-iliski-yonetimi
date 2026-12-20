const db = require('../../db');
const { ROLES, INTERNAL_TICKET_STATUS } = require('../../constants');
const { notFound, badRequest, forbidden } = require('../../utils/httpError');
const { paginate, containsPattern } = require('../../utils/query');

const COLUMNS = { subject: 'subject', description: 'description', category: 'category', priority: 'priority', assignedTo: 'assigned_to' };
const PRIORITY_ORDER = "CASE t.priority WHEN 'yuksek' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END";

function ticketQuery() {
  return db('internal_tickets as t')
    .leftJoin('users as creator', 'creator.id', 't.created_by')
    .leftJoin('users as assignee', 'assignee.id', 't.assigned_to')
    .select(
      't.id', 't.subject', 't.description', 't.category', 't.priority', 't.status',
      't.created_by', 'creator.full_name as created_by_name',
      't.assigned_to', 'assignee.full_name as assigned_to_name',
      't.created_at', 't.updated_at', 't.closed_at',
      db.raw('(SELECT count(*)::int FROM internal_ticket_comments c WHERE c.ticket_id = t.id) AS comment_count'),
    );
}

function listInternalTickets(filters, pagination, currentUserId) {
  const query = ticketQuery();
  if (filters.q) {
    const pattern = containsPattern(filters.q);
    query.where((w) => w.whereILike('t.subject', pattern).orWhereILike('t.description', pattern));
  }
  if (filters.status) query.whereIn('t.status', filters.status);
  if (filters.category) query.where('t.category', filters.category);
  if (filters.priority) query.where('t.priority', filters.priority);
  if (filters.assignedTo === 'me') query.where('t.assigned_to', currentUserId);
  else if (filters.assignedTo === 'none') query.whereNull('t.assigned_to');
  else if (filters.assignedTo) query.where('t.assigned_to', filters.assignedTo);
  if (filters.createdBy) query.where('t.created_by', filters.createdBy === 'me' ? currentUserId : filters.createdBy);

  // Açık işler önce, aynı durumda yüksek öncelik önce, sonra en yeni.
  query.orderByRaw(`CASE t.status WHEN 'acik' THEN 0 WHEN 'islemde' THEN 1 ELSE 2 END, ${PRIORITY_ORDER}`)
    .orderBy('t.created_at', 'desc').orderBy('t.id', 'desc');
  return paginate(query, pagination);
}

async function getInternalTicket(id) {
  const ticket = await ticketQuery().where('t.id', id).first();
  if (!ticket) throw notFound('Talep bulunamadı');
  const comments = await db('internal_ticket_comments as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .select('c.id', 'c.body', 'c.created_at', 'c.user_id', 'u.full_name as user_name')
    .where('c.ticket_id', id)
    .orderBy('c.created_at', 'asc').orderBy('c.id', 'asc');
  return { ...ticket, comments };
}

async function assertActiveUser(userId) {
  if (!userId) return;
  const user = await db('users').where({ id: userId }).first('is_active');
  if (!user) throw badRequest('Atanacak kullanıcı bulunamadı');
  if (!user.is_active) throw badRequest('Pasif kullanıcıya talep atanamaz');
}

function toRow(input) {
  const row = {};
  for (const [field, column] of Object.entries(COLUMNS)) {
    if (input[field] !== undefined) row[column] = input[field];
  }
  return row;
}

async function createInternalTicket(input, currentUserId) {
  await assertActiveUser(input.assignedTo);
  const [{ id }] = await db('internal_tickets')
    .insert({ ...toRow(input), created_by: currentUserId })
    .returning('id');
  return getInternalTicket(id);
}

// Talebi açan, talebe atanan ve yönetim değiştirebilir; diğer çalışanlar yalnızca yorum yazar.
function assertCanModify(ticket, user) {
  if (user.role !== ROLES.ADMIN && ticket.created_by !== user.id && ticket.assigned_to !== user.id) {
    throw forbidden('Bu talebi yalnızca açan kişi, atanan kişi veya yönetim değiştirebilir');
  }
}

async function updateInternalTicket(id, input, user) {
  const current = await getInternalTicket(id);
  assertCanModify(current, user);
  if (input.assignedTo !== undefined) await assertActiveUser(input.assignedTo);

  const row = toRow(input);
  if (input.status !== undefined && input.status !== current.status) {
    row.status = input.status;
    row.closed_at = input.status === INTERNAL_TICKET_STATUS.DONE ? db.fn.now() : null;
  }
  await db('internal_tickets').where({ id }).update({ ...row, updated_at: db.fn.now() });

  const changes = Object.fromEntries(Object.keys(input)
    .filter((k) => k !== 'description')
    .map((k) => [k, { from: current[COLUMNS[k] ?? k], to: input[k] }]));
  return { ticket: await getInternalTicket(id), changes };
}

async function addComment(id, body, currentUserId) {
  await getInternalTicket(id);
  const [comment] = await db('internal_ticket_comments')
    .insert({ ticket_id: id, user_id: currentUserId, body })
    .returning(['id', 'body', 'created_at', 'user_id']);
  await db('internal_tickets').where({ id }).update({ updated_at: db.fn.now() });
  return comment;
}

function listAssignees() {
  return db('users').where({ is_active: true }).select('id', 'full_name', 'role').orderBy('full_name');
}

module.exports = { listAssignees, listInternalTickets, getInternalTicket, createInternalTicket, updateInternalTicket, addComment };
