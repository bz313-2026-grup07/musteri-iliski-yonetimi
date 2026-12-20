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

// Bilet değerleri sunucudaki server/src/constants.js ile aynı olmalı.
export const TICKET_STATUSES = [
  { value: 'acik', label: 'Açık', chip: 'chip-open' },
  { value: 'cevap_bekleniyor', label: 'Cevap bekleniyor', chip: 'chip-waiting' },
  { value: 'tamamlandi', label: 'Tamamlandı', chip: 'chip-done' },
];

export const TICKET_CATEGORIES = [
  { value: 'teknik_destek', label: 'Teknik destek' },
  { value: 'talep', label: 'Talep' },
  { value: 'proje', label: 'Proje' },
];

// server/src/middleware/upload.js ile aynı sınırlar; kullanıcı dosyayı göndermeden önce uyarılsın diye.
export const UPLOAD_LIMITS = {
  maxFiles: 5,
  maxBytes: 10 * 1024 * 1024,
  accept: '.png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.docx,.xlsx,.zip',
};

// --- Ek modüller (Prasoft onayı bekleyen prototipler). Değerler server/src/constants.js ile aynı olmalı.

export const INTERNAL_TICKET_STATUSES = [
  { value: 'acik', label: 'Açık', chip: 'chip-open' },
  { value: 'islemde', label: 'İşlemde', chip: 'chip-waiting' },
  { value: 'tamamlandi', label: 'Tamamlandı', chip: 'chip-done' },
];

export const INTERNAL_TICKET_CATEGORIES = [
  { value: 'bilgi_islem', label: 'Bilgi işlem' },
  { value: 'idari', label: 'İdari işler' },
  { value: 'insan_kaynaklari', label: 'İnsan kaynakları' },
  { value: 'diger', label: 'Diğer' },
];

export const PRIORITIES = [
  { value: 'yuksek', label: 'Yüksek', chip: 'chip-late' },
  { value: 'normal', label: 'Normal', chip: 'chip-draft' },
  { value: 'dusuk', label: 'Düşük', chip: 'chip-done' },
];

export const HOSTING_KINDS = [
  { value: 'hosting', label: 'Hosting', icon: 'hdd-network' },
  { value: 'alan_adi', label: 'Alan adı', icon: 'globe2' },
  { value: 'ssl', label: 'SSL sertifikası', icon: 'shield-lock' },
  { value: 'eposta', label: 'Kurumsal e-posta', icon: 'envelope' },
];

export const INVOICE_STATUSES = [
  { value: 'bekliyor', label: 'Ödeme bekliyor', chip: 'chip-waiting' },
  { value: 'odendi', label: 'Ödendi', chip: 'chip-in' },
  { value: 'iptal', label: 'İptal', chip: 'chip-done' },
];

// Müşteri Yaşam Döngüsü aşamaları, satış hunisindeki sırasıyla.
export const LIFECYCLE_STAGES = [
  { value: 'yeni', label: 'Yeni', chip: 'chip-draft', icon: 'person-plus', help: 'Henüz görüşme, bilet, çağrı veya teklif yok' },
  { value: 'iletisimde', label: 'İletişimde', chip: 'chip-out', icon: 'chat-dots', help: 'Görüşme, bilet veya çağrı kaydı var' },
  { value: 'teklif', label: 'Teklif aşamasında', chip: 'chip-sent', icon: 'file-earmark-text', help: 'Cevap bekleyen teklifi var' },
  { value: 'musteri', label: 'Müşteri', chip: 'chip-accepted', icon: 'patch-check', help: 'Onaylanmış teklifi veya faturası var' },
  { value: 'kaybedildi', label: 'Kaybedildi', chip: 'chip-rejected', icon: 'x-octagon', help: 'Teklif verildi, hepsi reddedildi' },
];

export const byValue = (list) => Object.fromEntries(list.map((item) => [item.value, item]));
