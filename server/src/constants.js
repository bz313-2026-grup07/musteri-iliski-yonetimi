const TIMEZONE = 'Europe/Istanbul';

const ROLES = Object.freeze({
  ADMIN: 'yonetim',
  SALES: 'satis',
  SUPPORT: 'teknik',
});

const TICKET_STATUS = Object.freeze({
  OPEN: 'acik',
  WAITING: 'cevap_bekleniyor',
  DONE: 'tamamlandi',
});

const TICKET_CATEGORY = Object.freeze({
  SUPPORT: 'teknik_destek',
  REQUEST: 'talep',
  PROJECT: 'proje',
});

const OFFER_STATUS = Object.freeze({
  DRAFT: 'hazirlandi',
  SENT: 'sunuldu',
  ACCEPTED: 'onaylandi',
  REJECTED: 'reddedildi',
});

// Teklif yalnızca bu sırayla ilerler; onaylanan veya reddedilen teklif kapanmış sayılır.
const OFFER_TRANSITIONS = Object.freeze({
  [OFFER_STATUS.DRAFT]: [OFFER_STATUS.SENT],
  [OFFER_STATUS.SENT]: [OFFER_STATUS.ACCEPTED, OFFER_STATUS.REJECTED],
  [OFFER_STATUS.ACCEPTED]: [],
  [OFFER_STATUS.REJECTED]: [],
});

const CURRENCIES = Object.freeze(['TRY', 'USD', 'EUR']);

const INTERACTION_CHANNEL = Object.freeze({
  PHONE: 'telefon',
  EMAIL: 'eposta',
  MEETING: 'toplanti',
  OTHER: 'diger',
});

const CALL_DIRECTION = Object.freeze({
  INBOUND: 'gelen',
  OUTBOUND: 'giden',
});

module.exports = {
  TIMEZONE,
  ROLES,
  TICKET_STATUS,
  TICKET_CATEGORY,
  OFFER_STATUS,
  OFFER_TRANSITIONS,
  CURRENCIES,
  INTERACTION_CHANNEL,
  CALL_DIRECTION,
};
