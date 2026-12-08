import { useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { TICKET_STATUSES, TICKET_CATEGORIES } from '../../constants';

const pick = (t) => ({ status: t.status, category: t.category, assignedTo: t.assigned_to ?? '' });

export default function TicketManageForm({ ticket, users, onSaved }) {
  const [form, setForm] = useState(() => pick(ticket));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const current = pick(ticket);
  const changes = {};
  if (form.status !== current.status) changes.status = form.status;
  if (form.category !== current.category) changes.category = form.category;
  if (String(form.assignedTo) !== String(current.assignedTo)) {
    changes.assignedTo = form.assignedTo === '' ? null : Number(form.assignedTo);
  }
  const dirty = Object.keys(changes).length > 0;

  async function onSubmit(e) {
    e.preventDefault();
    if (!dirty) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.patch(`/tickets/${ticket.id}`, changes);
      onSaved?.(res.data.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Pasif kullanıcıya atama yapılamaz, ama bilet zaten ona atanmışsa listede görünmeye devam etmeli.
  const assignable = users.filter((u) => u.is_active || u.id === ticket.assigned_to);

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Bileti güncelle">
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      <div className="mb-3">
        <label htmlFor="tm-status" className="form-label">Durum</label>
        <select id="tm-status" className="form-select" value={form.status} onChange={set('status')}>
          {TICKET_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      <div className="mb-3">
        <label htmlFor="tm-category" className="form-label">Kategori</label>
        <select id="tm-category" className="form-select" value={form.category} onChange={set('category')}>
          {TICKET_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>
      <div className="mb-3">
        <label htmlFor="tm-assignee" className="form-label">Atanan kişi</label>
        <select id="tm-assignee" className="form-select" value={form.assignedTo} onChange={set('assignedTo')}>
          <option value="">Atanmamış</option>
          {assignable.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
        </select>
      </div>
      <button type="submit" className="btn btn-success w-100" disabled={busy || !dirty}>
        {busy ? 'Kaydediliyor…' : 'Değişiklikleri kaydet'}
      </button>
    </form>
  );
}
