// e-Fatura / muhasebe programından dışa aktarılan fatura listesinin biçimi.
// Prasoft'un kullandığı e-Fatura platformu henüz belli değil (görüşme tutanağı, açık konular);
// gerçek dosyada sütun adları farklıysa yalnızca COLUMN_ALIASES listesine eklemek yeterlidir.
const { normalizeHeader } = require('./callFormat');
const { CURRENCIES, INVOICE_STATUS } = require('../../constants');
const { MAX_AMOUNT } = require('../../utils/schemas');

const COLUMN_ALIASES = Object.freeze({
  invoiceNo: ['faturano', 'faturanumarasi', 'belgeno', 'ettn', 'invoiceno'],
  customer: ['musterino', 'musterikodu', 'carikod', 'carikodu', 'alicikodu'],
  issueDate: ['faturatarihi', 'tarih', 'belgetarihi', 'duzenlemetarihi'],
  dueDate: ['vadetarihi', 'vade', 'sonodemetarihi'],
  amount: ['tutar', 'toplamtutar', 'odenecektutar', 'geneltoplam'],
  currency: ['parabirimi', 'doviz', 'dovizcinsi'],
  status: ['durum', 'odemedurumu'],
  paidAt: ['odemetarihi', 'tahsilattarihi'],
  paymentRef: ['dekontno', 'dekontnumarasi', 'odemereferansi'],
});
const REQUIRED_FIELDS = ['invoiceNo', 'customer', 'issueDate', 'amount'];

const STATUS_WORDS = Object.freeze({
  bekliyor: INVOICE_STATUS.PENDING, odenmedi: INVOICE_STATUS.PENDING, acik: INVOICE_STATUS.PENDING,
  odendi: INVOICE_STATUS.PAID, tahsiledildi: INVOICE_STATUS.PAID, kapali: INVOICE_STATUS.PAID,
  iptal: INVOICE_STATUS.CANCELLED, iptaledildi: INVOICE_STATUS.CANCELLED,
});
const CURRENCY_WORDS = Object.freeze({ tl: 'TRY', try: 'TRY', usd: 'USD', dolar: 'USD', eur: 'EUR', euro: 'EUR', avro: 'EUR' });

function mapHeader(header) {
  const columns = {};
  header.forEach((name, index) => {
    const key = normalizeHeader(name);
    const field = Object.keys(COLUMN_ALIASES).find((f) => COLUMN_ALIASES[f].includes(key));
    if (field && columns[field] === undefined) columns[field] = index;
  });
  return { columns, missing: REQUIRED_FIELDS.filter((f) => columns[f] === undefined) };
}

/** "18.12.2026", "18/12/2026" veya "2026-12-18" → "2026-12-18"; takvimde olmayan gün null döner. */
function parseDate(value) {
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  let parts = m && { y: +m[1], m: +m[2], d: +m[3] };
  if (!parts) {
    m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(value);
    parts = m && { y: +m[3], m: +m[2], d: +m[1] };
  }
  if (!parts || parts.y < 2000) return null;
  const date = new Date(Date.UTC(parts.y, parts.m - 1, parts.d));
  if (date.getUTCMonth() !== parts.m - 1 || date.getUTCDate() !== parts.d) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${parts.y}-${pad(parts.m)}-${pad(parts.d)}`;
}

/**
 * Türkçe ("1.234,56"), İngilizce ("1,234.56") ve düz ("1234.5") tutar yazımlarını okur.
 * Son ayraç ondalık ayracı sayılır; yalnızca nokta varsa ve ardından tam 3 hane geliyorsa binlik ayracıdır.
 */
function parseAmount(value) {
  const text = value.replace(/\s|TL|₺/gi, '');
  if (!/^\d[\d.,]*$/.test(text)) return null;
  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  let normalized;
  if (lastComma > lastDot) normalized = text.replace(/\./g, '').replace(',', '.');
  else if (lastComma >= 0) normalized = text.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3})+$/.test(text)) normalized = text.replace(/\./g, '');
  else normalized = text;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return amount <= MAX_AMOUNT ? amount : null;
}

/**
 * Bir fatura satırını doğrular. Müşteri eşleştirmesi veritabanında yapılır.
 * @returns {{ ok: true, value: object } | { ok: false, reason: string }}
 */
function parseInvoiceRow(values, columns) {
  const get = (field) => (columns[field] === undefined ? undefined : String(values[columns[field]] ?? '').trim());
  const errors = [];

  const invoiceNo = get('invoiceNo');
  if (!invoiceNo || invoiceNo.length < 3) errors.push('Fatura numarası en az 3 karakter olmalı');
  else if (invoiceNo.length > 40) errors.push('Fatura numarası en fazla 40 karakter olabilir');

  const customer = get('customer');
  if (!customer) errors.push('Müşteri numarası boş');

  const issueDate = parseDate(get('issueDate'));
  if (!issueDate) errors.push(`Geçersiz fatura tarihi: "${get('issueDate')}"`);

  const rawDue = get('dueDate');
  const dueDate = rawDue ? parseDate(rawDue) : null;
  if (rawDue && !dueDate) errors.push(`Geçersiz vade tarihi: "${rawDue}"`);
  else if (dueDate && issueDate && dueDate < issueDate) errors.push('Vade tarihi fatura tarihinden önce olamaz');

  const amount = parseAmount(get('amount'));
  if (amount === null) errors.push(`Geçersiz tutar: "${get('amount')}"`);

  const rawCurrency = get('currency');
  const currency = rawCurrency ? CURRENCY_WORDS[normalizeHeader(rawCurrency)] ?? rawCurrency.toUpperCase() : 'TRY';
  if (!CURRENCIES.includes(currency)) errors.push(`Geçersiz para birimi: "${rawCurrency}"`);

  const rawStatus = get('status');
  const status = rawStatus ? STATUS_WORDS[normalizeHeader(rawStatus)] : INVOICE_STATUS.PENDING;
  if (!status) errors.push(`Geçersiz durum: "${rawStatus}" (bekliyor, ödendi veya iptal olmalı)`);

  const rawPaid = get('paidAt');
  const paidAt = rawPaid ? parseDate(rawPaid) : null;
  if (rawPaid && !paidAt) errors.push(`Geçersiz ödeme tarihi: "${rawPaid}"`);
  const paymentRef = get('paymentRef') || null;
  if (paymentRef && paymentRef.length > 60) errors.push('Dekont numarası en fazla 60 karakter olabilir');

  if (errors.length) return { ok: false, reason: errors.join('; ') };

  const paid = status === INVOICE_STATUS.PAID;
  return {
    ok: true,
    value: {
      invoice_no: invoiceNo, customer, issue_date: issueDate, due_date: dueDate, amount, currency, status,
      // Ödeme bilgisi yalnızca ödenmiş faturada tutulur; tarih yoksa fatura tarihi kullanılır.
      paid_at: paid ? paidAt ?? issueDate : null,
      payment_ref: paid ? paymentRef : null,
    },
  };
}

module.exports = { COLUMN_ALIASES, REQUIRED_FIELDS, mapHeader, parseDate, parseAmount, parseInvoiceRow };
