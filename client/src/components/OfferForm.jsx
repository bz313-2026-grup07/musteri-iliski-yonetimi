import { useState } from 'react';
import api, { errorMessage } from '../api/client';
import { CURRENCIES } from '../constants';
import { todayIstanbul } from '../utils/format';
import CustomerPicker from './CustomerPicker';

const fromOffer = (o) => ({
  title: o?.title ?? '',
  scope: o?.scope ?? '',
  amount: o ? String(o.amount).replace('.', ',') : '',
  currency: o?.currency ?? 'TRY',
  offerDate: o?.offer_date ?? todayIstanbul(),
});

// Kullanıcı Türkçe alışkanlıkla "45.250,50" yazabilir; binlik noktaları atıp virgülü ondalık sayıyoruz.
function parseAmount(text) {
  const cleaned = text.trim().replace(/\s/g, '');
  if (!cleaned) return NaN;
  const normalized = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}

/**
 * offer verilirse düzenler; verilmezse yeni teklif açar.
 * customer verilirse müşteri sabittir (müşteri kartı), verilmezse aranarak seçilir (teklif listesi).
 */
export default function OfferForm({ offer, customer, onSaved, onCancel }) {
  const [form, setForm] = useState(() => fromOffer(offer));
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const editing = Boolean(offer);
  const fixedCustomer = customer ?? (editing ? { id: offer.customer_id } : null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const amount = parseAmount(form.amount);
    if (Number.isNaN(amount)) { setError('Tutarı sayı olarak girin, ör. 45250,50'); return; }
    const customerId = fixedCustomer?.id ?? picked?.id;
    if (!customerId) { setError('Teklifin hangi müşteriye verildiğini seçin.'); return; }

    setBusy(true);
    setError('');
    const payload = { title: form.title, scope: form.scope, amount, currency: form.currency, offerDate: form.offerDate };
    try {
      const res = editing
        ? await api.patch(`/offers/${offer.id}`, payload)
        : await api.post('/offers', { ...payload, customerId });
      onSaved?.(res.data.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label={editing ? 'Teklifi düzenle' : 'Yeni teklif'}>
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      <div className="row g-3">
        {!fixedCustomer && (
          <div className="col-12">
            <CustomerPicker value={picked} onChange={setPicked} />
          </div>
        )}
        <div className="col-12">
          <label htmlFor="of-title" className="form-label">Başlık *</label>
          <input id="of-title" type="text" className="form-control" maxLength={200} required
            placeholder="ör. Pazaryeri entegrasyon paketi" value={form.title} onChange={set('title')} />
        </div>
        <div className="col-sm-5">
          <label htmlFor="of-amount" className="form-label">Tutar *</label>
          <input id="of-amount" type="text" inputMode="decimal" className="form-control" required
            placeholder="ör. 45250,50" value={form.amount} onChange={set('amount')} />
        </div>
        <div className="col-sm-3">
          <label htmlFor="of-currency" className="form-label">Para birimi</label>
          <select id="of-currency" className="form-select" value={form.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="col-sm-4">
          <label htmlFor="of-date" className="form-label">Teklif tarihi</label>
          <input id="of-date" type="date" className="form-control" value={form.offerDate} onChange={set('offerDate')} />
        </div>
        <div className="col-12">
          <label htmlFor="of-scope" className="form-label">Kapsam</label>
          <textarea id="of-scope" className="form-control" rows={4} maxLength={10000}
            placeholder="Teklife dahil olan işler, süre, koşullar" value={form.scope} onChange={set('scope')} />
        </div>
      </div>
      <div className="d-flex gap-2 mt-3">
        <button type="submit" className="btn btn-success" disabled={busy}>
          {busy ? 'Kaydediliyor…' : editing ? 'Değişiklikleri kaydet' : 'Teklifi kaydet'}
        </button>
        {onCancel && <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>Vazgeç</button>}
      </div>
    </form>
  );
}
