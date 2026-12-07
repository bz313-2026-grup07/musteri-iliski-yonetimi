import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { ROLES, OFFER_STATUSES } from '../constants';
import { formatMoney, formatDate } from '../utils/format';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import Pagination from '../components/Pagination';
import OfferForm from '../components/OfferForm';

const PAGE_SIZE = 25;
const SEARCH_DELAY_MS = 300;
const STATUS = Object.fromEntries(OFFER_STATUSES.map((s) => [s.value, s]));

export default function Offers() {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('');
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], meta: { total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (q === debouncedQ) return undefined;
    const t = setTimeout(() => { setDebouncedQ(q); setPage(1); }, SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [q, debouncedQ]);

  useEffect(() => {
    let cancelled = false;
    const params = { q: debouncedQ || undefined, status: status || undefined, userId: mine ? 'me' : undefined, page, pageSize: PAGE_SIZE };
    api.get('/offers', { params })
      .then((res) => { if (!cancelled) { setResult(res.data); setError(''); } })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [debouncedQ, status, mine, page]);

  const total = result.meta.total;
  const filtered = Boolean(debouncedQ || status || mine);

  return (
    <>
      <PageHeader title="Teklif Listesi" subtitle={loading ? 'Yükleniyor…' : `${total.toLocaleString('tr-TR')} teklif`}>
        {hasRole(ROLES.SALES) && (
          <button type="button" className="btn btn-primary" onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}>
            <i className={`bi bi-${showForm ? 'x-lg' : 'plus-lg'} me-1`} aria-hidden="true" />
            {showForm ? 'Formu kapat' : 'Yeni teklif'}
          </button>
        )}
      </PageHeader>

      {showForm && (
        <Panel title="Yeni teklif" icon="file-earmark-plus" color="teal">
          <OfferForm onSaved={(o) => navigate(`/teklifler/${o.id}`)} onCancel={() => setShowForm(false)} />
        </Panel>
      )}

      <Panel title="Teklifler" icon="file-earmark-text" color="teal" flush>
        <div className="d-flex flex-wrap gap-3 align-items-end px-3 pt-3">
          <div style={{ minWidth: 240, flex: '1 1 240px' }}>
            <label htmlFor="offer-search" className="form-label small mb-1">Ara</label>
            <input id="offer-search" type="search" className="form-control form-control-sm"
              placeholder="Başlık, müşteri adı veya firma" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div>
            <label htmlFor="offer-status" className="form-label small mb-1">Durum</label>
            <select id="offer-status" className="form-select form-select-sm" value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">Tümü</option>
              <option value="hazirlandi,sunuldu">Açık (hazırlandı + sunuldu)</option>
              {OFFER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div className="form-check mb-1">
            <input id="offer-mine" type="checkbox" className="form-check-input" checked={mine}
              onChange={(e) => { setMine(e.target.checked); setPage(1); }} />
            <label htmlFor="offer-mine" className="form-check-label small">Yalnızca benim tekliflerim</label>
          </div>
        </div>

        {error && <div className="alert alert-danger m-3" role="alert">{error}</div>}

        <div className="table-responsive mt-2">
          <table className="table table-hover align-middle mb-0">
            <caption className="visually-hidden">Teklif listesi, {total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Tarih</th>
                <th scope="col">Başlık</th>
                <th scope="col">Müşteri</th>
                <th scope="col" className="num">Tutar</th>
                <th scope="col">Durum</th>
                <th scope="col">Hazırlayan</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((o) => (
                <tr key={o.id}>
                  <td className="text-nowrap">{formatDate(o.offer_date)}</td>
                  <td><Link to={`/teklifler/${o.id}`} className="fw-medium">{o.title}</Link></td>
                  <td>
                    <Link to={`/musteriler/${o.customer_id}`} className="text-body">{o.customer_name}</Link>
                    {o.customer_company && <div className="small text-body-secondary">{o.customer_company}</div>}
                  </td>
                  <td className="num">{formatMoney(o.amount, o.currency)}</td>
                  <td><span className={`chip ${STATUS[o.status].chip}`}>{STATUS[o.status].label}</span></td>
                  <td>{o.user_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && result.data.length === 0 && (
          <div className="empty">{filtered ? 'Bu filtrelere uyan teklif yok.' : 'Henüz teklif yok.'}</div>
        )}

        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
