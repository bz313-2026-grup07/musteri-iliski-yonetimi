import { useState } from 'react';
import api, { errorMessage } from '../api/client';
import { INTERACTION_CHANNELS, CALL_DIRECTIONS } from '../constants';

// datetime-local alanı saat dilimi taşımaz; tarayıcının yerel saatini (İstanbul) "YYYY-AA-GGTSS:DD" olarak ister.
function toLocalInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const toIso = (local) => (local ? new Date(local).toISOString() : null);

const emptyForm = () => ({
  occurredAt: toLocalInput(new Date()),
  channel: 'telefon',
  direction: '',
  durationMin: '',
  outcome: '',
  note: '',
  followUpAt: '',
});

export default function InteractionForm({ customerId, onSaved, onCancel }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/interactions', {
        customerId,
        occurredAt: toIso(form.occurredAt),
        channel: form.channel,
        direction: form.direction || null,
        durationSec: form.durationMin === '' ? null : Math.round(Number(form.durationMin) * 60),
        outcome: form.outcome,
        note: form.note,
        followUpAt: toIso(form.followUpAt),
      });
      setForm(emptyForm());
      onSaved?.(res.data.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="border rounded p-3 mb-3" aria-label="Görüşme notu ekle">
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      <div className="row g-3">
        <div className="col-md-4">
          <label htmlFor="if-occurredAt" className="form-label">Tarih ve saat</label>
          <input id="if-occurredAt" type="datetime-local" className="form-control" value={form.occurredAt} onChange={set('occurredAt')} />
        </div>
        <div className="col-md-3">
          <label htmlFor="if-channel" className="form-label">Kanal</label>
          <select id="if-channel" className="form-select" value={form.channel} onChange={set('channel')}>
            {INTERACTION_CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label htmlFor="if-direction" className="form-label">Yön</label>
          <select id="if-direction" className="form-select" value={form.direction} onChange={set('direction')}>
            <option value="">Belirtilmedi</option>
            {CALL_DIRECTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
        <div className="col-md-2">
          <label htmlFor="if-duration" className="form-label">Süre (dk)</label>
          <input id="if-duration" type="number" min="0" step="1" inputMode="numeric" className="form-control" value={form.durationMin} onChange={set('durationMin')} />
        </div>
        <div className="col-md-8">
          <label htmlFor="if-outcome" className="form-label">Sonuç</label>
          <input id="if-outcome" type="text" className="form-control" maxLength={200} placeholder="ör. Teklif istendi" value={form.outcome} onChange={set('outcome')} />
        </div>
        <div className="col-md-4">
          <label htmlFor="if-followUpAt" className="form-label">Takip tarihi</label>
          <input id="if-followUpAt" type="datetime-local" className="form-control" value={form.followUpAt} onChange={set('followUpAt')} />
        </div>
        <div className="col-12">
          <label htmlFor="if-note" className="form-label">Görüşme notu *</label>
          <textarea id="if-note" className="form-control" rows={3} required value={form.note} onChange={set('note')} />
        </div>
      </div>
      <div className="d-flex gap-2 mt-3">
        <button type="submit" className="btn btn-success" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>Vazgeç</button>
      </div>
    </form>
  );
}
