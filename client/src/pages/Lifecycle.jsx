import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LIFECYCLE_STAGES, byValue } from '../constants';
import { formatDateTime } from '../utils/format';
import useApiList, { useDebounced } from '../hooks/useApiList';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import Pagination from '../components/Pagination';
import PrototypeNote from '../components/extra/PrototypeNote';

const PAGE_SIZE = 25;
const STAGE = byValue(LIFECYCLE_STAGES);

export default function Lifecycle() {
  const [stage, setStage] = useState('');
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState('');
  const debouncedQ = useDebounced(q.trim());
  const [page, setPage] = useState(1);
  const list = useApiList('/lifecycle', {
    stage: stage || undefined, owner: mine ? 'me' : undefined, q: debouncedQ || undefined, page, pageSize: PAGE_SIZE,
  });
  const counts = list.meta.counts ?? {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader title="Müşteri Yaşam Döngüsü (MYD)" subtitle="Müşterilerin satış sürecinde hangi aşamada olduğu" />
      <PrototypeNote>
        "MYD" menü adı Müşteri Yaşam Döngüsü olarak yorumlanmıştır. Aşamalar ayrıca girilmez; teklif, fatura, görüşme,
        bilet ve çağrı kayıtlarından otomatik hesaplanır.
      </PrototypeNote>

      <ol className="row g-2 list-unstyled mb-3" aria-label="Aşamalar">
        {LIFECYCLE_STAGES.map((s) => (
          <li className="col-6 col-md" key={s.value}>
            <button type="button" className={`panel w-100 h-100 text-start p-3 border-0${stage === s.value ? ' shadow' : ''}`}
              aria-pressed={stage === s.value} title={s.help}
              onClick={() => { setStage(stage === s.value ? '' : s.value); setPage(1); }}>
              <div className="small text-body-secondary"><i className={`bi bi-${s.icon} me-1`} aria-hidden="true" />{s.label}</div>
              <div className="fs-4 fw-semibold">{(counts[s.value] ?? 0).toLocaleString('tr-TR')}</div>
              <div className="small text-body-secondary">{all ? `%${Math.round(((counts[s.value] ?? 0) / all) * 100)}` : '—'}</div>
            </button>
          </li>
        ))}
      </ol>

      <Panel title={stage ? STAGE[stage].label : 'Tüm müşteriler'} icon="diagram-3" color="blue" flush>
        <div className="d-flex flex-wrap gap-3 align-items-end px-3 pt-3">
          <div style={{ minWidth: 220, flex: '1 1 220px' }}>
            <label htmlFor="myd-search" className="form-label small mb-1">Ara</label>
            <input id="myd-search" type="search" className="form-control form-control-sm" placeholder="Müşteri adı veya firma"
              value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
          <div className="form-check mb-1">
            <input id="myd-mine" type="checkbox" className="form-check-input" checked={mine}
              onChange={(e) => { setMine(e.target.checked); setPage(1); }} />
            <label htmlFor="myd-mine" className="form-check-label small">Yalnızca benim müşterilerim</label>
          </div>
          {stage && <p className="small text-body-secondary mb-1">{STAGE[stage].help}</p>}
        </div>

        {list.error && <div className="alert alert-danger m-3" role="alert">{list.error}</div>}
        <div className="table-responsive mt-2">
          <table className="table table-hover align-middle mb-0">
            <caption className="visually-hidden">Müşteri aşamaları, {list.meta.total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Müşteri</th>
                <th scope="col">Aşama</th>
                <th scope="col" className="num">Teklif</th>
                <th scope="col">Temsilci</th>
                <th scope="col">Son hareket</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/musteriler/${c.id}`} className="fw-medium">{c.name}</Link>
                    {c.company && <div className="small text-body-secondary">{c.company}</div>}
                  </td>
                  <td><span className={`chip ${STAGE[c.stage].chip}`}>{STAGE[c.stage].label}</span></td>
                  <td className="num">{c.offer_count > 0 ? `${c.accepted_offer_count} / ${c.offer_count} onaylı` : '—'}</td>
                  <td>{c.owner_name ?? <span className="text-body-secondary">Atanmadı</span>}</td>
                  <td className="small text-nowrap">{c.last_activity_at ? formatDateTime(c.last_activity_at) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.loading && list.data.length === 0 && <div className="empty">Bu aşamada müşteri yok.</div>}
        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta.total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
