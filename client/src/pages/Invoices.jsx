import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { CURRENCIES, INVOICE_STATUSES, byValue } from '../constants';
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
const STATUS = byValue(INVOICE_STATUSES);
const CARDS = [
  { key: 'bekliyor', label: 'Ödeme bekleyen', icon: 'hourglass-split', filter: { status: 'bekliyor', overdue: 'false' } },
  { key: 'gecikmis', label: 'Vadesi geçmiş', icon: 'exclamation-triangle', filter: { overdue: 'true' }, tone: 'text-danger' },
  { key: 'odendi', label: 'Ödenmiş', icon: 'check2-circle', filter: { status: 'odendi' } },
];

const totalsText = (bucket) => (bucket && Object.keys(bucket.totals).length
  ? Object.entries(bucket.totals).map(([cur, sum]) => formatMoney(sum, cur)).join(' + ')
  : formatMoney(0));

function InvoiceForm({ onSaved, onCancel }) {
  const [customer, setCustomer] = useState(null);
  const [form, setForm] = useState({ invoiceNo: '', issueDate: todayIstanbul(), dueDate: '', amount: '', currency: 'TRY', notes: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const amount = parseAmount(form.amount);
    const local = {};
    if (!customer) local.customerId = 'Müşteri seçin';
    if (Number.isNaN(amount)) local.amount = 'Tutarı sayı olarak girin, ör. 45250,50';
    if (Object.keys(local).length) { setErrors(local); return; }
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await api.post('/invoices', { ...form, dueDate: form.dueDate || null, amount, customerId: customer.id });
      onSaved();
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Yeni fatura">
      {formError && <div className="alert alert-danger py-2" role="alert">{formError}</div>}
      <div className="row g-3">
        <div className="col-md-6">
          <CustomerPicker value={customer} onChange={setCustomer} invalid={Boolean(errors.customerId)} />
          {errors.customerId && <div className="invalid-feedback d-block">{errors.customerId}</div>}
        </div>
        <Field id="inv-no" label="Fatura numarası *" className="col-md-6" error={errors.invoiceNo}>
          <input {...control('inv-no', errors.invoiceNo)} maxLength={40} placeholder="ör. PRA2026000000101" value={form.invoiceNo} onChange={set('invoiceNo')} />
        </Field>
        <Field id="inv-issue" label="Fatura tarihi *" className="col-sm-3" error={errors.issueDate}>
          <input {...control('inv-issue', errors.issueDate)} type="date" value={form.issueDate} onChange={set('issueDate')} />
        </Field>
        <Field id="inv-due" label="Vade tarihi" className="col-sm-3" error={errors.dueDate}>
          <input {...control('inv-due', errors.dueDate)} type="date" value={form.dueDate} onChange={set('dueDate')} />
        </Field>
        <Field id="inv-amount" label="Tutar *" className="col-sm-4" error={errors.amount}>
          <input {...control('inv-amount', errors.amount)} inputMode="decimal" placeholder="ör. 45250,50" value={form.amount} onChange={set('amount')} />
        </Field>
        <Field id="inv-currency" label="Para birimi" className="col-sm-2" error={errors.currency}>
          <select {...control('inv-currency', errors.currency, 'form-select')} value={form.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field id="inv-notes" label="Not" error={errors.notes}>
          <input {...control('inv-notes', errors.notes)} maxLength={5000} value={form.notes} onChange={set('notes')} />
        </Field>
      </div>
      <div className="d-flex gap-2 mt-3">
        <button type="submit" className="btn btn-success" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Faturayı kaydet'}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>Vazgeç</button>
      </div>
    </form>
  );
}

// Ödemeyi dekont numarasıyla işaretleyen satır içi form.
function PaymentForm({ invoice, onDone, onCancel }) {
  const [paymentRef, setPaymentRef] = useState('');
  const [paidAt, setPaidAt] = useState(todayIstanbul());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.patch(`/invoices/${invoice.id}`, { status: 'odendi', paidAt, paymentRef });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="d-flex flex-wrap gap-2 align-items-end" aria-label={`${invoice.invoice_no} ödemesini kaydet`}>
      <div>
        <label htmlFor={`pay-ref-${invoice.id}`} className="form-label small mb-1">Dekont numarası</label>
        <input id={`pay-ref-${invoice.id}`} className="form-control form-control-sm" maxLength={60} value={paymentRef}
          onChange={(e) => setPaymentRef(e.target.value)} />
      </div>
      <div>
        <label htmlFor={`pay-date-${invoice.id}`} className="form-label small mb-1">Ödeme tarihi</label>
        <input id={`pay-date-${invoice.id}`} type="date" className="form-control form-control-sm" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
      </div>
      <button type="submit" className="btn btn-sm btn-success" disabled={busy}>Ödendi olarak kaydet</button>
      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onCancel}>Vazgeç</button>
      {error && <div className="text-danger small w-100" role="alert">{error}</div>}
    </form>
  );
}

export default function Invoices() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole();
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q.trim());
  const [filter, setFilter] = useState({});
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [paying, setPaying] = useState(null);
  const [actionError, setActionError] = useState('');
  const list = useApiList('/invoices', { q: debouncedQ || undefined, ...filter, page, pageSize: PAGE_SIZE });
  const summary = list.meta.summary ?? {};
  const choose = (f) => { setFilter(f); setPage(1); };
  const columns = isAdmin ? 7 : 6;

  async function setStatus(inv, status) {
    setActionError('');
    try {
      await api.patch(`/invoices/${inv.id}`, { status });
      list.reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="Dekont / Fatura" subtitle="Müşteri faturaları, vadeleri ve ödeme dekontları">
        {isAdmin && (
          <>
            <Link to="/aktarim?tur=fatura" className="btn btn-outline-primary">
              <i className="bi bi-cloud-arrow-up me-1" aria-hidden="true" />e-Fatura dosyası yükle
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}>
              <i className={`bi bi-${showForm ? 'x-lg' : 'plus-lg'} me-1`} aria-hidden="true" />
              {showForm ? 'Formu kapat' : 'Yeni fatura'}
            </button>
          </>
        )}
      </PageHeader>
      <PrototypeNote>
        Görüşmede istenen e-Fatura aktarımı için hazırlandı; Prasoft'un kullandığı e-Fatura platformu netleşince dosya biçimi ona göre güncellenecek.
        {!isAdmin && ' Faturaları yalnızca yönetim girebilir; siz müşterilerinizin ödeme durumunu görebilirsiniz.'}
      </PrototypeNote>

      {showForm && (
        <Panel title="Yeni fatura" icon="receipt" color="teal">
          <InvoiceForm onSaved={() => { setShowForm(false); list.reload(); }} onCancel={() => setShowForm(false)} />
        </Panel>
      )}

      <div className="row g-3 mb-3">
        {CARDS.map((c) => (
          <div className="col-md-4" key={c.key}>
            <button type="button" className="panel w-100 text-start p-3 border-0" aria-pressed={JSON.stringify(filter) === JSON.stringify(c.filter)}
              onClick={() => choose(JSON.stringify(filter) === JSON.stringify(c.filter) ? {} : c.filter)}>
              <div className="small text-body-secondary"><i className={`bi bi-${c.icon} me-1`} aria-hidden="true" />{c.label}</div>
              <div className={`fs-5 fw-semibold ${c.tone ?? ''}`}>{totalsText(summary[c.key])}</div>
              <div className="small text-body-secondary">{summary[c.key]?.count ?? 0} fatura</div>
            </button>
          </div>
        ))}
      </div>

      <Panel title="Faturalar" icon="receipt" color="teal" flush>
        <div className="d-flex flex-wrap gap-3 align-items-end px-3 pt-3">
          <div style={{ minWidth: 220, flex: '1 1 220px' }}>
            <label htmlFor="inv-search" className="form-label small mb-1">Ara</label>
            <input id="inv-search" type="search" className="form-control form-control-sm" placeholder="Fatura no, müşteri, firma veya dekont no"
              value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="inv-status" className="form-label small mb-1">Durum</label>
            <select id="inv-status" className="form-select form-select-sm" value={filter.status ?? ''}
              onChange={(e) => choose(e.target.value ? { status: e.target.value } : {})}>
              <option value="">Tümü</option>
              {INVOICE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>

        {(list.error || actionError) && <div className="alert alert-danger m-3" role="alert">{list.error || actionError}</div>}
        <div className="table-responsive mt-2">
          <table className="table table-hover align-middle mb-0">
            <caption className="visually-hidden">Faturalar, {list.meta.total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Fatura no</th>
                <th scope="col">Müşteri</th>
                <th scope="col">Tarih</th>
                <th scope="col">Vade</th>
                <th scope="col" className="num">Tutar</th>
                <th scope="col">Durum</th>
                {isAdmin && <th scope="col"><span className="visually-hidden">İşlemler</span></th>}
              </tr>
            </thead>
            <tbody>
              {list.data.map((inv) => (
                <Fragment key={inv.id}>
                  <tr>
                    <td>
                      <span className="fw-medium">{inv.invoice_no}</span>
                      {inv.source === 'aktarim' && <div className="small text-body-secondary">e-Fatura aktarımı</div>}
                    </td>
                    <td>
                      <Link to={`/musteriler/${inv.customer_id}`} className="text-body">{inv.customer_name}</Link>
                      {inv.offer_title && <div className="small"><Link to={`/teklifler/${inv.offer_id}`}>{inv.offer_title}</Link></div>}
                    </td>
                    <td className="text-nowrap">{formatDate(inv.issue_date)}</td>
                    <td className="text-nowrap">
                      {inv.due_date ? formatDate(inv.due_date) : '—'}
                      {inv.overdue && <div><span className="chip chip-late">Vadesi geçti</span></div>}
                    </td>
                    <td className="num">{formatMoney(inv.amount, inv.currency)}</td>
                    <td>
                      <span className={`chip ${STATUS[inv.status].chip}`}>{STATUS[inv.status].label}</span>
                      {inv.status === 'odendi' && (
                        <div className="small text-body-secondary">{formatDate(inv.paid_at)}{inv.payment_ref && ` · ${inv.payment_ref}`}</div>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="text-end text-nowrap">
                        {inv.status === 'bekliyor' && (
                          <>
                            <button type="button" className="btn btn-sm btn-outline-success me-1" onClick={() => setPaying(inv.id)}
                              aria-expanded={paying === inv.id}>Ödendi</button>
                            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setStatus(inv, 'iptal')}>İptal</button>
                          </>
                        )}
                        {inv.status !== 'bekliyor' && (
                          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setStatus(inv, 'bekliyor')}>
                            Geri al
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                  {paying === inv.id && (
                    <tr>
                      <td colSpan={columns} className="bg-body-tertiary">
                        <PaymentForm invoice={inv} onDone={() => { setPaying(null); list.reload(); }} onCancel={() => setPaying(null)} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {!list.loading && list.data.length === 0 && <div className="empty">Bu filtrelere uyan fatura yok.</div>}
        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta.total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
