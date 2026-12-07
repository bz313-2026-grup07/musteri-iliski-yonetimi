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
