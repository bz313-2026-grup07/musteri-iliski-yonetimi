// Eski sistemden gelen müşteri kayıtlarının biçimi (#22).
// Prasoft'un dışa aktarım örneği gelene kadar varsayılan sütun adları kullanılıyor;
// gerçek dosyada adlar farklıysa yalnızca COLUMN_ALIASES listesine eklemek yeterlidir.
const { z } = require('zod');
const { normalizeHeader } = require('./callFormat');

const COLUMN_ALIASES = Object.freeze({
  sourceId: ['musterino', 'musterikodu', 'carikod', 'carikodu', 'kayitno', 'eskino', 'id'],
  name: ['adsoyad', 'adsoyadunvan', 'unvan', 'musteriadi', 'musteri', 'ad'],
  company: ['firma', 'firmaadi', 'sirket'],
  email: ['eposta', 'email', 'mail'],
  phone: ['telefon', 'tel', 'gsm', 'ceptelefonu'],
  city: ['sehir', 'il'],
  address: ['adres'],
  description: ['aciklama', 'not', 'notlar'],
  owner: ['temsilci', 'temsilcieposta', 'sorumlu'],
});
const REQUIRED_FIELDS = ['sourceId', 'name'];

// Sınırlar veritabanı sütunlarıyla ve müşteri formundaki kurallarla aynıdır.
const TEXT_FIELDS = Object.freeze({
  company: { label: 'Firma', max: 200 },
  phone: { label: 'Telefon', max: 40 },
  city: { label: 'Şehir', max: 80 },
  address: { label: 'Adres', max: 2000 },
  description: { label: 'Açıklama', max: 5000 },
});
const LABELS = Object.freeze({
  sourceId: 'Müşteri numarası', name: 'Ad/unvan', email: 'E-posta', owner: 'Temsilci',
  ...Object.fromEntries(Object.entries(TEXT_FIELDS).map(([f, { label }]) => [f, label])),
});
const OPTIONAL_FIELDS = ['company', 'email', 'phone', 'city', 'address', 'description', 'owner'];

const emailSchema = z.email();

function mapHeader(header) {
  const columns = {};
  header.forEach((name, index) => {
    const key = normalizeHeader(name);
    const field = Object.keys(COLUMN_ALIASES).find((f) => COLUMN_ALIASES[f].includes(key));
    if (field && columns[field] === undefined) columns[field] = index;
  });
  const missing = REQUIRED_FIELDS.filter((f) => columns[f] === undefined);
  return { columns, missing };
}

/**
 * Bir müşteri kaydını doğrular. Kayıtta bulunan alanlar güncellenir; boş bırakılan alan silinir (null),
 * kayıtta hiç bulunmayan alan (dosyada sütunu olmayan, API'de gönderilmeyen) olduğu gibi kalır.
 * @param {Record<string, unknown>} record alan adı → ham değer
 * @returns {{ ok: true, value: { sourceId: string, fields: Record<string, string|null>, owner?: string|null } } | { ok: false, reason: string }}
 */
function parseCustomer(record) {
  const errors = [];
  const text = (field) => {
    const v = record[field];
    if (v === undefined || v === null) return v;
    if (typeof v === 'number' && field === 'sourceId') return String(v);
    if (typeof v !== 'string') {
      errors.push(`${LABELS[field]} metin olmalı`);
      return undefined;
    }
    return v.trim();
  };

  const sourceId = text('sourceId');
  if (!sourceId) errors.push('Müşteri numarası boş');
  else if (sourceId.length > 64) errors.push('Müşteri numarası en fazla 64 karakter olabilir');

  const name = text('name');
  if (!name || name.length < 2) errors.push('Ad/unvan en az 2 karakter olmalı');
  else if (name.length > 160) errors.push('Ad/unvan en fazla 160 karakter olabilir');

  const fields = { name };
  for (const field of OPTIONAL_FIELDS) {
    if (!(field in record)) continue;
    const v = text(field);
    if (v === undefined) continue;
    fields[field] = v || null;
  }

  for (const [field, { label, max }] of Object.entries(TEXT_FIELDS)) {
    if (fields[field] && fields[field].length > max) errors.push(`${label} en fazla ${max} karakter olabilir`);
  }
  if (fields.email) {
    fields.email = fields.email.toLowerCase();
    if (!emailSchema.safeParse(fields.email).success) errors.push(`Geçersiz e-posta: "${fields.email}"`);
  }

  if (errors.length) return { ok: false, reason: errors.join('; ') };

  const { owner, ...rest } = fields;
  return { ok: true, value: { sourceId, fields: rest, ...('owner' in fields ? { owner } : {}) } };
}

/** CSV satırını alan adlı bir kayda çevirip doğrular. Dosyada sütunu olmayan alanlar kayda girmez. */
function parseCustomerRow(values, columns) {
  const record = {};
  for (const [field, index] of Object.entries(columns)) record[field] = values[index] ?? '';
  return parseCustomer(record);
}

module.exports = { COLUMN_ALIASES, REQUIRED_FIELDS, OPTIONAL_FIELDS, mapHeader, parseCustomer, parseCustomerRow };
