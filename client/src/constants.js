export const ROLES = Object.freeze({
  ADMIN: 'yonetim',
  SALES: 'satis',
  SUPPORT: 'teknik',
});

export const ROLE_LABELS = {
  [ROLES.ADMIN]: 'Yönetim',
  [ROLES.SALES]: 'Satış',
  [ROLES.SUPPORT]: 'Teknik',
};

// Teklif değerleri ve izin verilen geçişler sunucudaki server/src/constants.js ile aynı olmalı.
export const OFFER_STATUSES = [
  { value: 'hazirlandi', label: 'Hazırlandı', chip: 'chip-draft' },
  { value: 'sunuldu', label: 'Sunuldu', chip: 'chip-sent' },
  { value: 'onaylandi', label: 'Onaylandı', chip: 'chip-accepted' },
  { value: 'reddedildi', label: 'Reddedildi', chip: 'chip-rejected' },
];

export const OFFER_NEXT_STEPS = {
  hazirlandi: [{ to: 'sunuldu', label: 'Müşteriye sunuldu', icon: 'send', cls: 'btn-primary' }],
  sunuldu: [
    { to: 'onaylandi', label: 'Onaylandı', icon: 'check2-circle', cls: 'btn-success' },
    { to: 'reddedildi', label: 'Reddedildi', icon: 'x-circle', cls: 'btn-outline-danger' },
  ],
  onaylandi: [],
  reddedildi: [],
};

export const CURRENCIES = ['TRY', 'USD', 'EUR'];

export const TIMEZONE = 'Europe/Istanbul';

export const INTERACTION_CHANNELS = [
  { value: 'telefon', label: 'Telefon' },
  { value: 'eposta', label: 'E-posta' },
  { value: 'toplanti', label: 'Toplantı' },
  { value: 'diger', label: 'Diğer' },
];

export const CALL_DIRECTIONS = [
  { value: 'gelen', label: 'Gelen' },
  { value: 'giden', label: 'Giden' },
];
