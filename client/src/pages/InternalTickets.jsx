import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { INTERNAL_TICKET_STATUSES, INTERNAL_TICKET_CATEGORIES, PRIORITIES, byValue } from '../constants';
import { formatDateTime } from '../utils/format';
import { fieldErrors } from '../utils/fieldErrors';
import useApiList, { useDebounced } from '../hooks/useApiList';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import Pagination from '../components/Pagination';
import Field from '../components/extra/Field';
import { control } from '../utils/control';
import PrototypeNote from '../components/extra/PrototypeNote';

const PAGE_SIZE = 25;
const STATUS = byValue(INTERNAL_TICKET_STATUSES);
const CATEGORY = byValue(INTERNAL_TICKET_CATEGORIES);
const PRIORITY = byValue(PRIORITIES);
const SCOPES = [
  { value: '', label: 'Tümü' },
  { value: 'createdBy', label: 'Açtıklarım' },
  { value: 'assignedTo', label: 'Bana atananlar' },
];

function NewTicketForm({ onSaved, onCancel }) {
  const [form, setForm] = useState({ subject: '', description: '', category: 'bilgi_islem', priority: 'normal' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      const res = await api.post('/internal-tickets', form);
      onSaved(res.data.data);
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Yeni şirket içi talep">
      {formError && <div className="alert alert-danger py-2" role="alert">{formError}</div>}
      <div className="row g-3">
        <Field id="it-subject" label="Konu *" error={errors.subject}>
          <input {...control('it-subject', errors.subject)} maxLength={200} placeholder="ör. Yazıcı kâğıt sıkıştırıyor"
            value={form.subject} onChange={set('subject')} />
        </Field>
        <Field id="it-category" label="Kategori" error={errors.category} className="col-sm-6">
          <select {...control('it-category', errors.category, 'form-select')} value={form.category} onChange={set('category')}>
            {INTERNAL_TICKET_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        <Field id="it-priority" label="Öncelik" error={errors.priority} className="col-sm-6">
          <select {...control('it-priority', errors.priority, 'form-select')} value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </Field>
        <Field id="it-description" label="Açıklama" error={errors.description}>
          <textarea {...control('it-description', errors.description)} rows={4} maxLength={10000}
            value={form.description} onChange={set('description')} />
        </Field>
      </div>
      <div className="d-flex gap-2 mt-3">
        <button type="submit" className="btn btn-success" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Talebi aç'}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>Vazgeç</button>
      </div>
    </form>
  );
}

export default function InternalTickets() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q.trim());
  const [status, setStatus] = useState('acik,islemde');
  const [category, setCategory] = useState('');
  const [scope, setScope] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const list = useApiList('/internal-tickets', {
    q: debouncedQ || undefined, status: status || undefined, category: category || undefined,
    ...(scope ? { [scope]: 'me' } : {}), page, pageSize: PAGE_SIZE,
  });
  const resetPage = (setter) => (e) => { setter(e.target.value); setPage(1); };

  return (
    <>
      <PageHeader title="Şirket İçi Ticket" subtitle="Çalışanların bilgi işlem, idari işler ve insan kaynakları talepleri">
        <button type="button" className="btn btn-primary" onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}>
          <i className={`bi bi-${showForm ? 'x-lg' : 'plus-lg'} me-1`} aria-hidden="true" />
          {showForm ? 'Formu kapat' : 'Yeni talep'}
        </button>
      </PageHeader>
      <PrototypeNote>Müşteri biletlerinden ayrı tutulur; müşteri bu talepleri görmez.</PrototypeNote>

      {showForm && (
        <Panel title="Yeni talep" icon="plus-circle" color="amber">
          <NewTicketForm onSaved={(t) => navigate(`/sirket-ici-ticket/${t.id}`)} onCancel={() => setShowForm(false)} />
        </Panel>
      )}

      <Panel title="Talepler" icon="building" color="amber" flush>
        <div className="d-flex flex-wrap gap-3 align-items-end px-3 pt-3">
          <div style={{ minWidth: 220, flex: '1 1 220px' }}>
            <label htmlFor="it-search" className="form-label small mb-1">Ara</label>
            <input id="it-search" type="search" className="form-control form-control-sm" placeholder="Konu veya açıklama"
              value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="it-status" className="form-label small mb-1">Durum</label>
            <select id="it-status" className="form-select form-select-sm" value={status} onChange={resetPage(setStatus)}>
              <option value="acik,islemde">Açık işler</option>
              <option value="">Tümü</option>
              {INTERNAL_TICKET_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="it-cat" className="form-label small mb-1">Kategori</label>
            <select id="it-cat" className="form-select form-select-sm" value={category} onChange={resetPage(setCategory)}>
              <option value="">Tümü</option>
              {INTERNAL_TICKET_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="it-scope" className="form-label small mb-1">Göster</label>
            <select id="it-scope" className="form-select form-select-sm" value={scope} onChange={resetPage(setScope)}>
              {SCOPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>

        {list.error && <div className="alert alert-danger m-3" role="alert">{list.error}</div>}
        <div className="table-responsive mt-2">
          <table className="table table-hover align-middle mb-0">
            <caption className="visually-hidden">Şirket içi talepler, {list.meta.total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Konu</th>
                <th scope="col">Kategori</th>
                <th scope="col">Öncelik</th>
                <th scope="col">Durum</th>
                <th scope="col">Açan</th>
                <th scope="col">Atanan</th>
                <th scope="col">Açılış</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link to={`/sirket-ici-ticket/${t.id}`} className="fw-medium">{t.subject}</Link>
                    {t.comment_count > 0 && (
                      <span className="small text-body-secondary ms-2" title="Yorum sayısı">
                        <i className="bi bi-chat-left-text me-1" aria-hidden="true" />{t.comment_count}
                        <span className="visually-hidden"> yorum</span>
                      </span>
                    )}
                  </td>
                  <td>{CATEGORY[t.category]?.label}</td>
                  <td><span className={`chip ${PRIORITY[t.priority].chip}`}>{PRIORITY[t.priority].label}</span></td>
                  <td><span className={`chip ${STATUS[t.status].chip}`}>{STATUS[t.status].label}</span></td>
                  <td>{t.created_by_name ?? '—'}</td>
                  <td>{t.assigned_to_name ?? <span className="text-body-secondary">Atanmadı</span>}</td>
                  <td className="text-nowrap small">{formatDateTime(t.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.loading && list.data.length === 0 && <div className="empty">Bu filtrelere uyan talep yok.</div>}
        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta.total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
