// Sunucunun doğrulama hatasını alan adına göre mesajlara çevirir: { subject: 'Konu en az 3 karakter olmalı' }
export function fieldErrors(err) {
  const details = err.response?.data?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.filter((d) => d.field).map((d) => [d.field, d.message]));
}

// Türkçe yazımla girilen tutar: "45.250,50" veya "45250.50"
export function parseAmount(text) {
  const cleaned = String(text ?? '').trim().replace(/\s/g, '');
  if (!cleaned) return NaN;
  const normalized = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
  return /^\d+(\.\d{1,2})?$/.test(normalized) ? Number(normalized) : NaN;
}
