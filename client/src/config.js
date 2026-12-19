import { ROLES } from './constants';

export const APP_NAME = 'PRACRM';
export const COMPANY_NAME = 'Prasoft Yazılım';

export const MENU = [
  {
    group: 'Genel',
    items: [
      { to: '/', label: 'Günün Analizi', icon: 'activity', tone: 'calls', end: true },
      { to: '/bildirimler', label: 'Bildirimler', icon: 'bell', tone: 'system' },
    ],
  },
  {
    group: 'Müşteri ilişkileri',
    items: [
      { to: '/musteriler', label: 'Müşteriler', icon: 'person-vcard', tone: 'customers' },
      { to: '/teklifler', label: 'Teklif Listesi', icon: 'file-earmark-text', tone: 'offers' },
    ],
  },
  {
    group: 'Destek',
    items: [
      { to: '/biletler', label: 'Ticket Listesi', icon: 'ticket-perforated', tone: 'tickets' },
    ],
  },
  {
    group: 'Yönetim',
    items: [
      { to: '/kullanicilar', label: 'Kullanıcılar', icon: 'people', tone: 'system', roles: [ROLES.ADMIN] },
      { to: '/aktarim', label: 'Veri Aktarımı', icon: 'cloud-arrow-up', tone: 'system', roles: [ROLES.SUPPORT] },
    ],
  },
];

export const MENU_ITEMS = MENU.flatMap((g) => g.items);
