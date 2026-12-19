// Santral çağrı dosyasının biçimi (#21).
// Prasoft'tan örnek dosya gelene kadar yaygın santral çıktılarına göre varsayılan bir düzen kullanılıyor.
// Gerçek dosyada sütun adları farklıysa yalnızca COLUMN_ALIASES listesine eklemek yeterlidir.
const crypto = require('crypto');
const { CALL_DIRECTION } = require('../../constants');

const MAX_DURATION_SEC = 24 * 60 * 60;

// Sütun adı karşılaştırması büyük/küçük harf, Türkçe karakter, boşluk ve noktalama farkını yok sayar.
const COLUMN_ALIASES = Object.freeze({
  externalId: ['cagriid', 'cagrino', 'kayitno', 'id', 'uniqueid'],
  callAt: ['tarih', 'tarihsaat', 'zaman', 'cagritarihi', 'baslangic'],
  direction: ['yon', 'cagriyonu', 'tip'],
  duration: ['sure', 'suresn', 'konusmasuresi'],
  extension: ['dahili', 'dahilino', 'temsilcidahili'],
  phone: ['numara', 'telefon', 'karsinumara', 'harici', 'arayan'],
});
const REQUIRED_FIELDS = ['callAt', 'direction', 'duration'];

const TR_CHARS = { ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u' };

function normalizeHeader(name) {
  return String(name)
    .toLocaleLowerCase('tr-TR')
    .replace(/i̇|[çğıöşü]/g, (ch) => TR_CHARS[ch])
    .replace(/[^a-z0-9]/g, '');
}

/** Başlık satırından alan → sütun sırası eşlemesi çıkarır; zorunlu sütun eksikse listesini döner. */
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

const DATE_PATTERNS = [
  { re: /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/, order: ['y', 'm', 'd'] },
  { re: /^(\d{1,2})[./](\d{1,2})[./](\d{4}) (\d{1,2}):(\d{2})(?::(\d{2}))?$/, order: ['d', 'm', 'y'] },
];

/**
 * Santralin yazdığı yerel (İstanbul) saati 'YYYY-AA-GG SS:DD:ss' biçimine çevirir.
 * Saat dilimi dönüşümü veritabanında yapılır; burada yalnızca tarihin gerçekten var olduğu denetlenir.
 */
function parseLocalDateTime(value) {
  for (const { re, order } of DATE_PATTERNS) {
    const m = re.exec(value);
    if (!m) continue;
    const parts = { [order[0]]: +m[1], [order[1]]: +m[2], [order[2]]: +m[3] };
    const [hh, mi, ss] = [+m[4], +m[5], +(m[6] ?? 0)];
    const d = new Date(Date.UTC(parts.y, parts.m - 1, parts.d, hh, mi, ss));
    const valid = d.getUTCFullYear() === parts.y && d.getUTCMonth() === parts.m - 1 && d.getUTCDate() === parts.d
      && d.getUTCHours() === hh && d.getUTCMinutes() === mi && d.getUTCSeconds() === ss;
    if (!valid || parts.y < 2000) return null;
    const pad = (n) => String(n).padStart(2, '0');
    return `${parts.y}-${pad(parts.m)}-${pad(parts.d)} ${pad(hh)}:${pad(mi)}:${pad(ss)}`;
  }
  return null;
}

function parseDirection(value) {
  const v = normalizeHeader(value);
  if (['gelen', 'in', 'inbound', 'incoming', 'cevapsiz'].includes(v)) return CALL_DIRECTION.INBOUND;
  if (['giden', 'out', 'outbound', 'outgoing'].includes(v)) return CALL_DIRECTION.OUTBOUND;
  return null;
}

/** Süre saniye ("185") ya da "dd:ss" / "ss:dd:ss" biçiminde olabilir. */
function parseDuration(value) {
  let seconds = null;
  if (/^\d+$/.test(value)) {
    seconds = Number(value);
  } else {
    const m = /^(\d+):([0-5]\d)(?::([0-5]\d))?$/.exec(value);
    if (m) seconds = m[3] === undefined ? +m[1] * 60 + +m[2] : +m[1] * 3600 + +m[2] * 60 + +m[3];
  }
  return seconds !== null && seconds <= MAX_DURATION_SEC ? seconds : null;
}

/**
 * Telefon numarasını eşleştirme anahtarına çevirir: yalnızca rakamlar, Türkiye numaralarında
 * baştaki 0 veya 90 atılarak son 10 hane. "0532 123 45 67", "+90 532 1234567" aynı anahtarı verir.
 */
function phoneKey(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length < 7) return null;
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * Bir veri satırını doğrular. Başarılıysa çağrı alanlarını, değilse tüm hata nedenlerini döner.
 * @param {string[]} row CSV satırı
 * @param {Record<string, number>} columns mapHeader çıktısı
 */
function parseCallRow(row, columns) {
  const get = (field) => (columns[field] === undefined ? '' : String(row[columns[field]] ?? '').trim());
  const errors = [];

  const callAt = parseLocalDateTime(get('callAt'));
  if (!callAt) errors.push(get('callAt') ? `Geçersiz tarih: "${get('callAt')}"` : 'Tarih boş');

  const direction = parseDirection(get('direction'));
  if (!direction) errors.push(`Geçersiz yön: "${get('direction')}" (gelen veya giden olmalı)`);

  const durationSec = parseDuration(get('duration'));
  if (durationSec === null) errors.push(`Geçersiz süre: "${get('duration')}"`);

  const extension = get('extension');
  if (extension && !/^\d{1,10}$/.test(extension)) errors.push(`Geçersiz dahili numara: "${extension}"`);

  const phone = get('phone');
  if (phone.length > 40) errors.push('Telefon numarası çok uzun');

  const externalId = get('externalId');
  if (externalId.length > 60) errors.push('Çağrı numarası çok uzun');

  if (errors.length) return { ok: false, reason: errors.join('; ') };

  return {
    ok: true,
    value: {
      // Dosyada çağrı numarası yoksa satırın içeriğinden kimlik üretilir; aynı dosya tekrar yüklenince aynı kimlik çıkar.
      externalId: externalId
        ? `id:${externalId}`
        : `h:${crypto.createHash('sha1').update([callAt, direction, durationSec, extension, phoneKey(phone) ?? phone].join('|')).digest('hex')}`,
      callAt,
      direction,
      durationSec,
      extension: extension || null,
      phone: phone || null,
    },
  };
}

module.exports = { COLUMN_ALIASES, REQUIRED_FIELDS, mapHeader, parseCallRow, parseLocalDateTime, parseDuration, phoneKey, normalizeHeader };
