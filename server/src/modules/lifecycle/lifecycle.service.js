// Müşteri Yaşam Döngüsü (MYD): her müşterinin satış sürecinde hangi aşamada olduğu.
// Ayrı bir tablo tutulmaz; aşama teklif, fatura, görüşme, bilet ve çağrı kayıtlarından hesaplanır.
// Böylece kayıtlar değiştikçe aşama kendiliğinden güncellenir ve elle tutulan bir alan eskimez.
const db = require('../../db');
const { LIFECYCLE_STAGE } = require('../../constants');
const { paginate, containsPattern } = require('../../utils/query');

const STAGES = Object.values(LIFECYCLE_STAGE);

/**
 * Aşama kuralları (yukarıdan aşağıya ilk tutan kural geçerlidir):
 *  musteri     onaylanmış teklifi veya iptal edilmemiş faturası var
 *  teklif      hazırlanan ya da sunulan (cevap bekleyen) teklifi var
 *  kaybedildi  teklif verilmiş ama hepsi reddedilmiş
 *  iletisimde  görüşme notu, bilet veya çağrı kaydı var
 *  yeni        henüz hiçbir kayıt yok
 */
const STAGE_SQL = `
  CASE
    WHEN o.accepted > 0 OR f.active > 0 THEN 'musteri'
    WHEN o.open > 0 THEN 'teklif'
    WHEN o.total > 0 THEN 'kaybedildi'
    WHEN COALESCE(i.n, 0) + COALESCE(t.n, 0) + COALESCE(k.n, 0) > 0 THEN 'iletisimde'
    ELSE 'yeni'
  END`;

// Müşteri başına özetler; her alt sorgu tek bir gruplamayla tüm müşterileri kapsar.
function stagedCustomers() {
  const offers = db('offers').select('customer_id')
    .select(db.raw("count(*) FILTER (WHERE status = 'onaylandi')::int AS accepted"))
    .select(db.raw("count(*) FILTER (WHERE status IN ('hazirlandi', 'sunuldu'))::int AS open"))
    .select(db.raw('count(*)::int AS total'))
    .select(db.raw('max(updated_at) AS last_at'))
    .groupBy('customer_id');
  const invoices = db('invoices').select('customer_id')
    .select(db.raw("count(*) FILTER (WHERE status <> 'iptal')::int AS active"))
    .groupBy('customer_id');
  const interactions = db('interactions').select('customer_id').count('* as n').max('occurred_at as last_at').groupBy('customer_id');
  const tickets = db('tickets').select('customer_id').count('* as n').max('created_at as last_at').groupBy('customer_id');
  const calls = db('calls').whereNotNull('customer_id').select('customer_id').count('* as n').max('call_at as last_at').groupBy('customer_id');

  return db('customers as c')
    .leftJoin(offers.as('o'), 'o.customer_id', 'c.id')
    .leftJoin(invoices.as('f'), 'f.customer_id', 'c.id')
    .leftJoin(interactions.as('i'), 'i.customer_id', 'c.id')
    .leftJoin(tickets.as('t'), 't.customer_id', 'c.id')
    .leftJoin(calls.as('k'), 'k.customer_id', 'c.id')
    .select(
      'c.id', 'c.name', 'c.company', 'c.city', 'c.owner_id', 'c.created_at',
      db.raw(`${STAGE_SQL} AS stage`),
      db.raw('COALESCE(o.total, 0) AS offer_count'),
      db.raw('COALESCE(o.accepted, 0) AS accepted_offer_count'),
      db.raw('GREATEST(o.last_at, i.last_at, t.last_at, k.last_at) AS last_activity_at'),
    );
}

function applyFilters(query, filters, userId) {
  if (filters.q) {
    const pattern = containsPattern(filters.q);
    query.where((w) => w.whereILike('name', pattern).orWhereILike('company', pattern));
  }
  if (filters.owner === 'me') query.where('owner_id', userId);
  else if (filters.owner) query.where('owner_id', filters.owner);
}

async function getLifecycle(filters, pagination, userId) {
  const base = db.queryBuilder().from(stagedCustomers().as('s'));
  applyFilters(base, filters, userId);

  const countRows = await base.clone().select('stage').count('* as n').groupBy('stage');
  const counts = Object.fromEntries(STAGES.map((s) => [s, 0]));
  for (const r of countRows) counts[r.stage] = Number(r.n);

  const list = base.clone()
    .leftJoin('users as u', 'u.id', 's.owner_id')
    .select('s.*', 'u.full_name as owner_name');
  if (filters.stage) list.where('s.stage', filters.stage);
  // En son hareket gören müşteri üstte; hiç hareketi olmayanlar kayıt tarihine göre sonda.
  list.orderByRaw('s.last_activity_at DESC NULLS LAST, s.created_at DESC, s.id DESC');

  const result = await paginate(list, pagination);
  return { data: result.data, meta: { ...result.meta, counts } };
}

module.exports = { getLifecycle, STAGES };
