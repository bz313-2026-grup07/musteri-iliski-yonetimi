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
      { to: '/myd', label: 'MYD', icon: 'diagram-3', tone: 'customers', roles: [ROLES.SALES], title: 'Müşteri Yaşam Döngüsü' },
      { to: '/anketler', label: 'Müşteri Anketleri', icon: 'emoji-smile', tone: 'customers' },
    ],
  },
  {
    group: 'Destek',
    items: [
      { to: '/biletler', label: 'Ticket Listesi', icon: 'ticket-perforated', tone: 'tickets' },
      { to: '/sirket-ici-ticket', label: 'Şirket İçi Ticket', icon: 'building', tone: 'tickets' },
      { to: '/hosting', label: 'Hosting Takibi', icon: 'hdd-network', tone: 'tickets' },
    ],
  },
  {
    group: 'Finans',
    items: [
      { to: '/faturalar', label: 'Dekont / Fatura', icon: 'receipt', tone: 'finance', roles: [ROLES.SALES] },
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
