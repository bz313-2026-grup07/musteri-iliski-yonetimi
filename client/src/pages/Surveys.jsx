import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { INTERACTION_CHANNELS, byValue } from '../constants';
import { formatDateTime } from '../utils/format';
import { fieldErrors } from '../utils/fieldErrors';
import useApiList from '../hooks/useApiList';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import Pagination from '../components/Pagination';
import CustomerPicker from '../components/CustomerPicker';
import Field from '../components/extra/Field';
import { control } from '../utils/control';
import PrototypeNote from '../components/extra/PrototypeNote';

const PAGE_SIZE = 25;
const CHANNEL = byValue(INTERACTION_CHANNELS);
const SCORE_LABELS = { 1: 'Hiç memnun değil', 2: 'Memnun değil', 3: 'Kararsız', 4: 'Memnun', 5: 'Çok memnun' };

function Stars({ score }) {
  return (
    <span title={`${score} / 5`}>
      <span aria-hidden="true" className="text-warning">{'★'.repeat(score)}</span>
      <span aria-hidden="true" className="text-body-tertiary">{'★'.repeat(5 - score)}</span>
      <span className="visually-hidden">{score} / 5</span>
    </span>
  );
}

function SurveyForm({ onSaved, onCancel }) {
  const [customer, setCustomer] = useState(null);
  const [score, setScore] = useState(null);
  const [channel, setChannel] = useState('telefon');
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    const local = {};
    if (!customer) local.customerId = 'Müşteri seçin';
    if (!score) local.score = 'Puan seçin';
    if (Object.keys(local).length) { setErrors(local); return; }
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await api.post('/surveys', { customerId: customer.id, score, channel, comment });
      onSaved();
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Anket sonucu ekle">
      {formError && <div className="alert alert-danger py-2" role="alert">{formError}</div>}
      <div className="row g-3">
        <div className="col-md-6">
          <CustomerPicker value={customer} onChange={setCustomer} invalid={Boolean(errors.customerId)} />
          {errors.customerId && <div className="invalid-feedback d-block">{errors.customerId}</div>}
        </div>
        <Field id="sv-channel" label="Kanal" className="col-md-6" error={errors.channel}>
          <select {...control('sv-channel', errors.channel, 'form-select')} value={channel} onChange={(e) => setChannel(e.target.value)}>
            {INTERACTION_CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        <fieldset className="col-12">
          <legend className="form-label fs-6 mb-1">Memnuniyet puanı *</legend>
          <div className="btn-group flex-wrap" role="radiogroup" aria-describedby={errors.score ? 'sv-score-error' : undefined}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={score === n}
                className={`btn btn-sm ${score === n ? 'btn-warning' : 'btn-outline-secondary'}`} onClick={() => setScore(n)}>
                {n} · {SCORE_LABELS[n]}
              </button>
            ))}
          </div>
          {errors.score && <div className="invalid-feedback d-block" id="sv-score-error">{errors.score}</div>}
        </fieldset>
        <Field id="sv-comment" label="Müşterinin yorumu" error={errors.comment}>
          <textarea {...control('sv-comment', errors.comment)} rows={2} maxLength={5000} value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
      </div>
      <div className="d-flex gap-2 mt-3">
        <button type="submit" className="btn btn-success" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>Vazgeç</button>
      </div>
    </form>
  );
}

export default function Surveys() {
  const { hasRole } = useAuth();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [score, setScore] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [actionError, setActionError] = useState('');
  const list = useApiList('/surveys', {
    from: from || undefined, to: to || undefined, score: score || undefined, page, pageSize: PAGE_SIZE,
  });
  const summary = list.meta.summary;
  const maxCount = summary ? Math.max(1, ...Object.values(summary.distribution)) : 1;

  async function remove(s) {
    setActionError('');
    try {
      await api.delete(`/surveys/${s.id}`);
      list.reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="Müşteri Anketleri" subtitle="Görüşme ve destek sonrası alınan memnuniyet puanları">
        <button type="button" className="btn btn-primary" onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}>
          <i className={`bi bi-${showForm ? 'x-lg' : 'plus-lg'} me-1`} aria-hidden="true" />
          {showForm ? 'Formu kapat' : 'Sonuç ekle'}
        </button>
      </PageHeader>
      <PrototypeNote>
        Görüşme tutanağındaki "müşteri memnuniyetinin artması" başarı ölçütünü izlemek için hazırlandı.
        Puan 1-5 arasıdır; 4 ve 5 memnun sayılır.
      </PrototypeNote>

      {showForm && (
        <Panel title="Anket sonucu ekle" icon="emoji-smile" color="blue">
          <SurveyForm onSaved={() => { setShowForm(false); setPage(1); list.reload(); }} onCancel={() => setShowForm(false)} />
        </Panel>
      )}

      <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
        <div>
          <label htmlFor="sv-from" className="form-label small mb-1">Başlangıç</label>
          <input id="sv-from" type="date" className="form-control form-control-sm" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        </div>
        <div>
          <label htmlFor="sv-to" className="form-label small mb-1">Bitiş</label>
          <input id="sv-to" type="date" className="form-control form-control-sm" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </div>
      </div>

      {summary && (
        <div className="row g-3 mb-3">
          <div className="col-md-4">
            <Panel title="Özet" icon="bar-chart" color="blue">
              <div className="display-6 fw-semibold">{summary.average ?? '—'}<span className="fs-6 text-body-secondary"> / 5</span></div>
              <div className="text-body-secondary small mb-2">ortalama puan, {summary.count} yanıt</div>
              <div className="fs-5 fw-semibold">%{summary.satisfiedPercent ?? '—'}</div>
              <div className="text-body-secondary small">memnun (4-5 puan)</div>
            </Panel>
          </div>
          <div className="col-md-8">
            <Panel title="Puan dağılımı" icon="list-ol" color="blue">
              <ul className="list-unstyled mb-0" aria-label="Puan dağılımı">
                {[5, 4, 3, 2, 1].map((n) => (
                  <li key={n} className="d-flex align-items-center gap-2 mb-1">
                    <button type="button" className={`btn btn-sm p-0 border-0 text-start ${String(n) === score ? 'fw-bold' : ''}`}
                      style={{ width: 150 }} aria-pressed={String(n) === score}
                      onClick={() => { setScore(String(n) === score ? '' : String(n)); setPage(1); }}>
                      {n} · {SCORE_LABELS[n]}
                    </button>
                    <div className="flex-grow-1 bg-body-tertiary rounded" style={{ height: 10 }}>
                      <div className="bg-warning rounded" style={{ height: 10, width: `${(summary.distribution[n] / maxCount) * 100}%` }} />
                    </div>
                    <span className="num" style={{ width: 40 }}>{summary.distribution[n]}</span>
                  </li>
                ))}
              </ul>
              <p className="small text-body-secondary mt-2 mb-0">Bir puana tıklayarak listeyi o puana göre süzebilirsiniz.</p>
            </Panel>
          </div>
        </div>
      )}

      <Panel title={score ? `${score} puanlı yanıtlar` : 'Yanıtlar'} icon="chat-square-quote" color="blue" flush>
        {(list.error || actionError) && <div className="alert alert-danger m-3" role="alert">{list.error || actionError}</div>}
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <caption className="visually-hidden">Anket yanıtları, {list.meta.total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Tarih</th>
                <th scope="col">Müşteri</th>
                <th scope="col">Puan</th>
                <th scope="col">Yorum</th>
                <th scope="col">Kanal</th>
                <th scope="col">Kaydeden</th>
                {hasRole() && <th scope="col"><span className="visually-hidden">İşlemler</span></th>}
              </tr>
            </thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id}>
                  <td className="text-nowrap small">{formatDateTime(s.collected_at)}</td>
                  <td>
                    <Link to={`/musteriler/${s.customer_id}`} className="text-body">{s.customer_name}</Link>
                    {s.ticket_no && <div className="small"><Link to={`/biletler/${s.ticket_id}`}>{s.ticket_no}</Link></div>}
                  </td>
                  <td className="text-nowrap"><Stars score={s.score} /></td>
                  <td>{s.comment ?? <span className="text-body-secondary">—</span>}</td>
                  <td>{CHANNEL[s.channel]?.label}</td>
                  <td>{s.collected_by_name ?? '—'}</td>
                  {hasRole() && (
                    <td className="text-end">
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remove(s)}
                        aria-label={`${s.customer_name} anket sonucunu sil`}><i className="bi bi-trash" aria-hidden="true" /></button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.loading && list.data.length === 0 && <div className="empty">Bu dönemde anket sonucu yok.</div>}
        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta.total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
