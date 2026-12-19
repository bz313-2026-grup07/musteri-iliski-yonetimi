import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { ROLES, CURRENCIES, HOSTING_KINDS, byValue } from '../constants';
import { formatDate, formatMoney, todayIstanbul } from '../utils/format';
import { fieldErrors, parseAmount } from '../utils/fieldErrors';
import useApiList, { useDebounced } from '../hooks/useApiList';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import Pagination from '../components/Pagination';
import CustomerPicker from '../components/CustomerPicker';
import Field from '../components/extra/Field';
import { control } from '../utils/control';
import PrototypeNote from '../components/extra/PrototypeNote';

const PAGE_SIZE = 25;
const KIND = byValue(HOSTING_KINDS);
const STATES = [
  { value: '', label: 'Tümü' },
  { value: 'expired', label: 'Süresi dolmuş', chip: 'chip-rejected' },
  { value: 'soon', label: 'Yenileme yaklaşıyor', chip: 'chip-waiting' },
  { value: 'active', label: 'Aktif', chip: 'chip-in' },
];

function addYear(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y + 1, m - 1, d));
  if (date.getUTCMonth() !== m - 1) date.setUTCDate(0); // 29 Şubat → 28 Şubat
  return date.toISOString().slice(0, 10);
}

function DaysLeft({ days, warningDays }) {
  if (days < 0) return <span className="chip chip-rejected">{-days} gün önce doldu</span>;
  if (days === 0) return <span className="chip chip-late">Bugün doluyor</span>;
  if (days <= warningDays) return <span className="chip chip-waiting">{days} gün kaldı</span>;
  return <span className="chip chip-in">{days} gün kaldı</span>;
}

const emptyForm = (s) => ({
  kind: s?.kind ?? 'hosting', name: s?.name ?? '', provider: s?.provider ?? '',
  startDate: s?.start_date ?? '', endDate: s?.end_date ?? '',
  price: s?.price != null ? String(s.price).replace('.', ',') : '', currency: s?.currency ?? 'TRY',
  autoRenew: s?.auto_renew ?? false, notes: s?.notes ?? '',
});

function HostingForm({ service, onSaved, onCancel }) {
  const [form, setForm] = useState(() => emptyForm(service));
  const [customer, setCustomer] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const price = form.price.trim() ? parseAmount(form.price) : null;
    const local = {};
    if (Number.isNaN(price)) local.price = 'Ücreti sayı olarak girin, ör. 2400,50';
    if (!service && !customer) local.customerId = 'Müşteri seçin';
    if (Object.keys(local).length) { setErrors(local); return; }

    const payload = {
      kind: form.kind, name: form.name, provider: form.provider, startDate: form.startDate || null,
      endDate: form.endDate, price, currency: form.currency, autoRenew: form.autoRenew, notes: form.notes,
    };
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      const res = service
        ? await api.patch(`/hosting/${service.id}`, payload)
        : await api.post('/hosting', { ...payload, customerId: customer.id });
      onSaved(res.data.data);
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label={service ? 'Hizmeti düzenle' : 'Yeni hizmet'}>
      {formError && <div className="alert alert-danger py-2" role="alert">{formError}</div>}
      <div className="row g-3">
        {!service && (
          <div className="col-12">
            <CustomerPicker value={customer} onChange={setCustomer} invalid={Boolean(errors.customerId)} />
            {errors.customerId && <div className="invalid-feedback d-block">{errors.customerId}</div>}
          </div>
        )}
        <Field id="h-kind" label="Tür" className="col-sm-4" error={errors.kind}>
          <select {...control('h-kind', errors.kind, 'form-select')} value={form.kind} onChange={set('kind')}>
            {HOSTING_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </Field>
        <Field id="h-name" label="Hizmet adı *" className="col-sm-8" error={errors.name}>
          <input {...control('h-name', errors.name)} maxLength={200} placeholder="ör. ornekfirma.com.tr hosting"
            value={form.name} onChange={set('name')} />
        </Field>
        <Field id="h-provider" label="Sağlayıcı" className="col-sm-4" error={errors.provider}>
          <input {...control('h-provider', errors.provider)} maxLength={100} placeholder="ör. Natro" value={form.provider} onChange={set('provider')} />
        </Field>
        <Field id="h-start" label="Başlangıç" className="col-sm-4" error={errors.startDate}>
          <input {...control('h-start', errors.startDate)} type="date" value={form.startDate} onChange={set('startDate')} />
        </Field>
        <Field id="h-end" label="Bitiş *" className="col-sm-4" error={errors.endDate}>
          <input {...control('h-end', errors.endDate)} type="date" value={form.endDate} onChange={set('endDate')} />
        </Field>
        <Field id="h-price" label="Yıllık ücret" className="col-sm-4" error={errors.price}>
          <input {...control('h-price', errors.price)} inputMode="decimal" placeholder="ör. 2400,50" value={form.price} onChange={set('price')} />
        </Field>
        <Field id="h-currency" label="Para birimi" className="col-sm-3" error={errors.currency}>
          <select {...control('h-currency', errors.currency, 'form-select')} value={form.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <div className="col-sm-5 d-flex align-items-end">
          <div className="form-check mb-2">
            <input id="h-auto" type="checkbox" className="form-check-input" checked={form.autoRenew} onChange={set('autoRenew')} />
            <label htmlFor="h-auto" className="form-check-label">Otomatik yenileniyor</label>
          </div>
        </div>
        <Field id="h-notes" label="Notlar" error={errors.notes}>
          <textarea {...control('h-notes', errors.notes)} rows={2} maxLength={5000} value={form.notes} onChange={set('notes')} />
        </Field>
      </div>
      <div className="d-flex gap-2 mt-3">
        <button type="submit" className="btn btn-success" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>Vazgeç</button>
      </div>
    </form>
  );
}

export default function Hosting() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(ROLES.SUPPORT);
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q.trim());
  const [state, setState] = useState('');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null: kapalı, 'new': yeni, nesne: düzenlenen
  const [actionError, setActionError] = useState('');
  const list = useApiList('/hosting', {
    q: debouncedQ || undefined, state: state || undefined, kind: kind || undefined, page, pageSize: PAGE_SIZE,
  });
  const counts = list.meta.counts ?? {};
  const warningDays = list.meta.warningDays ?? 30;

  async function renew(s) {
    setActionError('');
    // Süresi dolmuş hizmet bugünden, dolmamış hizmet mevcut bitişten bir yıl uzatılır.
    const base = s.days_left < 0 ? todayIstanbul() : s.end_date;
    try {
      await api.patch(`/hosting/${s.id}`, { endDate: addYear(base) });
      list.reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  const saved = () => { setEditing(null); list.reload(); };

  return (
    <>
      <PageHeader title="Hosting Takibi" subtitle="Müşterilere sağlanan hosting, alan adı, SSL ve e-posta hizmetlerinin yenileme tarihleri">
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={() => setEditing(editing ? null : 'new')} aria-expanded={Boolean(editing)}>
            <i className={`bi bi-${editing ? 'x-lg' : 'plus-lg'} me-1`} aria-hidden="true" />
            {editing ? 'Formu kapat' : 'Yeni hizmet'}
          </button>
        )}
      </PageHeader>
      <PrototypeNote>Bitişine {warningDays} gün veya daha az kalan hizmetler "yenileme yaklaşıyor" olarak işaretlenir.</PrototypeNote>

      {editing && (
        <Panel title={editing === 'new' ? 'Yeni hizmet' : `Düzenle: ${editing.name}`} icon="hdd-network" color="amber">
          <HostingForm key={editing === 'new' ? 'new' : editing.id} service={editing === 'new' ? null : editing}
            onSaved={saved} onCancel={() => setEditing(null)} />
        </Panel>
      )}

      <div className="btn-group mb-3 flex-wrap" role="group" aria-label="Hizmet durumu">
        {STATES.map((s) => (
          <button key={s.value} type="button" aria-pressed={state === s.value}
            className={`btn btn-sm ${state === s.value ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => { setState(s.value); setPage(1); }}>
            {s.label}
            {s.value && <span className="badge text-bg-light ms-1">{counts[s.value] ?? 0}</span>}
          </button>
        ))}
      </div>

      <Panel title="Hizmetler" icon="hdd-network" color="amber" flush>
        <div className="d-flex flex-wrap gap-3 align-items-end px-3 pt-3">
          <div style={{ minWidth: 220, flex: '1 1 220px' }}>
            <label htmlFor="h-search" className="form-label small mb-1">Ara</label>
            <input id="h-search" type="search" className="form-control form-control-sm" placeholder="Hizmet, müşteri veya firma"
              value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="h-kind-filter" className="form-label small mb-1">Tür</label>
            <select id="h-kind-filter" className="form-select form-select-sm" value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }}>
              <option value="">Tümü</option>
              {HOSTING_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
          </div>
        </div>

        {(list.error || actionError) && <div className="alert alert-danger m-3" role="alert">{list.error || actionError}</div>}
        <div className="table-responsive mt-2">
          <table className="table table-hover align-middle mb-0">
            <caption className="visually-hidden">Hosting hizmetleri, {list.meta.total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Hizmet</th>
                <th scope="col">Müşteri</th>
                <th scope="col">Bitiş</th>
                <th scope="col">Kalan</th>
                <th scope="col" className="num">Ücret</th>
                {canEdit && <th scope="col"><span className="visually-hidden">İşlemler</span></th>}
              </tr>
            </thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id}>
                  <td>
                    <i className={`bi bi-${KIND[s.kind].icon} me-2 text-body-secondary`} aria-hidden="true" />
                    <span className="fw-medium">{s.name}</span>
                    <div className="small text-body-secondary">
                      {KIND[s.kind].label}{s.provider && ` · ${s.provider}`}{s.auto_renew && ' · otomatik yenileme'}
                    </div>
                  </td>
                  <td>
                    <Link to={`/musteriler/${s.customer_id}`} className="text-body">{s.customer_name}</Link>
                    {s.customer_company && <div className="small text-body-secondary">{s.customer_company}</div>}
                  </td>
                  <td className="text-nowrap">{formatDate(s.end_date)}</td>
                  <td><DaysLeft days={s.days_left} warningDays={warningDays} /></td>
                  <td className="num">{s.price != null ? formatMoney(s.price, s.currency) : '—'}</td>
                  {canEdit && (
                    <td className="text-end text-nowrap">
                      <button type="button" className="btn btn-sm btn-outline-success me-1" onClick={() => renew(s)}
                        aria-label={`${s.name} hizmetini 1 yıl uzat`}>1 yıl uzat</button>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(s)}
                        aria-label={`${s.name} hizmetini düzenle`}><i className="bi bi-pencil" aria-hidden="true" /></button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.loading && list.data.length === 0 && <div className="empty">Bu filtrelere uyan hizmet yok.</div>}
        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta.total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
