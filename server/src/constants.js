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

// --- Ek modüller (Prasoft onayı bekleyen prototipler; ayrıntı: docs/api/ek-moduller.md) ---

const INTERNAL_TICKET_STATUS = Object.freeze({
  OPEN: 'acik',
  IN_PROGRESS: 'islemde',
  DONE: 'tamamlandi',
});

const INTERNAL_TICKET_CATEGORY = Object.freeze({
  IT: 'bilgi_islem',
  ADMIN: 'idari',
  HR: 'insan_kaynaklari',
  OTHER: 'diger',
});

const PRIORITY = Object.freeze({
  LOW: 'dusuk',
  NORMAL: 'normal',
  HIGH: 'yuksek',
});

const HOSTING_KIND = Object.freeze({
  HOSTING: 'hosting',
  DOMAIN: 'alan_adi',
  SSL: 'ssl',
  EMAIL: 'eposta',
});

// Bitişine bu kadar gün veya daha az kalan hizmet "yenileme yaklaşıyor" sayılır.
const HOSTING_WARNING_DAYS = 30;

const INVOICE_STATUS = Object.freeze({
  PENDING: 'bekliyor',
  PAID: 'odendi',
  CANCELLED: 'iptal',
});

// Müşteri Yaşam Döngüsü (MYD) aşamaları; mevcut kayıtlardan hesaplanır.
const LIFECYCLE_STAGE = Object.freeze({
  NEW: 'yeni',
  CONTACT: 'iletisimde',
  OFFER: 'teklif',
  WON: 'musteri',
  LOST: 'kaybedildi',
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
  INTERNAL_TICKET_STATUS,
  INTERNAL_TICKET_CATEGORY,
  PRIORITY,
  HOSTING_KIND,
  HOSTING_WARNING_DAYS,
  INVOICE_STATUS,
  LIFECYCLE_STAGE,
};
