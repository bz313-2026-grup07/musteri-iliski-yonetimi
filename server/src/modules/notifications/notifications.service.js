const db = require('../../db');
const { TIMEZONE, TICKET_STATUS, OFFER_STATUS } = require('../../constants');

// Sunulduktan bu kadar gün sonra hâlâ yanıt gelmemiş teklif hatırlatılır.
const OFFER_STALE_DAYS = 7;
// Henüz zamanı gelmemiş takiplerden bu kadar gün ilerisi "yaklaşan" olarak listelenir.
const UPCOMING_DAYS = 7;
// Her listede en fazla bu kadar kayıt döner; sayılar her zaman tam hesaplanır.
const LIST_LIMIT = 50;

// Gün sınırları İstanbul saatine göre hesaplanır (gece 23:30'daki takip o güne aittir).
const TODAY = `(now() AT TIME ZONE '${TIMEZONE}')::date`;
const dayStart = (offset) => db.raw(`((${TODAY} + ${Number(offset)})::timestamp AT TIME ZONE '${TIMEZONE}')`);

function openFollowUps(userId) {
  return db('interactions as i')
    .where('i.user_id', userId)
    .whereNotNull('i.follow_up_at')
    .whereNull('i.follow_up_done_at');
}

function followUpList(userId, from, to) {
  const query = openFollowUps(userId)
    .join('customers as c', 'c.id', 'i.customer_id')
    .select(
      'i.id', 'i.customer_id', 'c.name as customer_name', 'c.company as customer_company', 'c.phone as customer_phone',
      'i.follow_up_at', 'i.occurred_at', 'i.channel', 'i.outcome', 'i.note',
    )
    .orderBy('i.follow_up_at', 'asc')
    .orderBy('i.id', 'asc')
    .limit(LIST_LIMIT);
  if (from !== null) query.where('i.follow_up_at', '>=', dayStart(from));
  if (to !== null) query.where('i.follow_up_at', '<', dayStart(to));
  return query;
}

function assignedTickets(userId) {
  return db('tickets as t')
    .where('t.assigned_to', userId)
    .where('t.status', TICKET_STATUS.OPEN);
}

function staleOffers(userId) {
  return db('offers as o')
    .where('o.user_id', userId)
    .where('o.status', OFFER_STATUS.SENT)
    .whereRaw(`o.offer_date <= ${TODAY} - ?::int`, [OFFER_STALE_DAYS]);
}

const countOf = async (query) => (await query.clone().count('* as n').first()).n;

// Zildeki sayı: zamanı gelmiş takipler, bana atanmış açık biletler ve yanıt bekleyen tekliflerim.
async function getCounts(userId) {
  const [overdue, today, tickets, offers] = await Promise.all([
    countOf(openFollowUps(userId).where('i.follow_up_at', '<', dayStart(0))),
    countOf(openFollowUps(userId).where('i.follow_up_at', '>=', dayStart(0)).where('i.follow_up_at', '<', dayStart(1))),
    countOf(assignedTickets(userId)),
    countOf(staleOffers(userId)),
  ]);
  const counts = {
    overdue: Number(overdue), today: Number(today), tickets: Number(tickets), offers: Number(offers),
  };
  return { ...counts, total: counts.overdue + counts.today + counts.tickets + counts.offers };
}

async function getNotifications(userId) {
  const [counts, overdue, today, upcoming, tickets, offers] = await Promise.all([
    getCounts(userId),
    followUpList(userId, null, 0),
    followUpList(userId, 0, 1),
    followUpList(userId, 1, 1 + UPCOMING_DAYS),
    assignedTickets(userId)
      .join('customers as c', 'c.id', 't.customer_id')
      .select('t.id', 't.ticket_no', 't.subject', 't.category', 't.created_at', 'c.id as customer_id', 'c.name as customer_name')
      .orderBy('t.created_at', 'asc')
      .limit(LIST_LIMIT),
    staleOffers(userId)
      .join('customers as c', 'c.id', 'o.customer_id')
      .select(
        'o.id', 'o.title', 'o.amount', 'o.currency', 'c.id as customer_id', 'c.name as customer_name',
        // Tarih, saat dilimi kaymasın diye teklif modülündeki gibi gün metni olarak döner.
        db.raw("to_char(o.offer_date, 'YYYY-MM-DD') AS offer_date"),
        db.raw(`(${TODAY} - o.offer_date)::int AS waiting_days`),
      )
      .orderBy('o.offer_date', 'asc')
      .limit(LIST_LIMIT),
  ]);

  return {
    data: {
      followUps: { overdue, today, upcoming },
      tickets,
      offers: offers.map((o) => ({ ...o, amount: Number(o.amount) })),
    },
    meta: { counts, offerStaleDays: OFFER_STALE_DAYS, upcomingDays: UPCOMING_DAYS },
  };
}

module.exports = { getNotifications, getCounts, OFFER_STALE_DAYS, UPCOMING_DAYS };
