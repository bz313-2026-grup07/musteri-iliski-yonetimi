import { useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import Pagination from '../Pagination';

const ERROR_PAGE_SIZE = 20;

function Stat({ label, value, tone }) {
  return (
    <div className="import-stat">
      <div className={`import-stat-value${tone ? ` text-${tone}` : ''}`}>{value.toLocaleString('tr-TR')}</div>
      <div className="import-stat-label">{label}</div>
    </div>
  );
}

// Dosyadan gelen satır [sütun, değer] çiftleri, API'den gelen kayıt ise nesne olarak saklanır.
function formatRaw(raw) {
  const pairs = Array.isArray(raw) ? raw : Object.entries(raw ?? {});
  return pairs.map(([k, v]) => `${k}: ${v ?? ''}`).join(' · ');
}

/** Bir aktarımın sayıları, eşleşme uyarıları ve hatalı satır listesi. */
export default function ImportResult({ job }) {
  const [page, setPage] = useState(1);
  const [errors, setErrors] = useState({ data: [], meta: { total: 0 } });
  const [loadError, setLoadError] = useState('');
  const summary = job.summary ?? {};

  useEffect(() => {
    if (!job.failed_rows) return undefined;
    let cancelled = false;
    api.get(`/imports/${job.id}/errors`, { params: { page, pageSize: ERROR_PAGE_SIZE } })
      .then((res) => { if (!cancelled) { setErrors(res.data); setLoadError(''); } })
      .catch((err) => { if (!cancelled) setLoadError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [job.id, job.failed_rows, page]);

  if (job.status === 'failed') {
    return (
      <div className="alert alert-danger mb-0" role="alert">
        Aktarım beklenmeyen bir hata nedeniyle yarıda kaldı; hiçbir kayıt değiştirilmedi. Dosyayı tekrar yükleyebilirsiniz.
      </div>
    );
  }

  return (
    <>
      <div className="import-stats" role="group" aria-label="Aktarım sonucu">
        <Stat label="Satır" value={job.total_rows} />
        {job.type !== 'calls' ? (
          <>
            <Stat label="Yeni eklenen" value={summary.inserted ?? 0} tone="success" />
            <Stat label="Güncellenen" value={summary.updated ?? 0} tone="primary" />
            <Stat label="Değişmeyen" value={summary.unchanged ?? 0} />
          </>
        ) : (
          <>
            <Stat label="Yeni eklenen" value={job.success_rows} tone="success" />
            <Stat label="Zaten kayıtlı" value={summary.duplicates ?? 0} />
          </>
        )}
        <Stat label={job.type !== 'calls' ? 'Reddedilen' : 'Hatalı'} value={job.failed_rows} tone={job.failed_rows ? 'danger' : undefined} />
      </div>

      {summary.unmatchedOwners > 0 && (
        <div className="alert alert-warning small mt-3 mb-0">
          <strong>{summary.unmatchedOwners.toLocaleString('tr-TR')} müşterinin</strong> temsilcisi hiçbir kullanıcıyla
          eşleşmedi
          {summary.unknownOwners?.length > 0 && <>: {summary.unknownOwners.join(', ')}</>}.
          Yeni müşteriler temsilcisiz eklendi, mevcut müşterilerin temsilcisi değiştirilmedi.
        </div>
      )}

      {summary.unknownCustomers?.length > 0 && (
        <div className="alert alert-warning small mt-3 mb-0">
          Şu müşteri numaraları kayıtlı bir müşteriyle eşleşmedi: {summary.unknownCustomers.join(', ')}.
          Bu faturalar aktarılmadı; önce müşteri listesini aktarıp dosyayı tekrar yükleyin.
        </div>
      )}

      {summary.unmatchedAgents > 0 && (
        <div className="alert alert-warning small mt-3 mb-0">
          <strong>{summary.unmatchedAgents.toLocaleString('tr-TR')} çağrı</strong> hiçbir kullanıcıya tanımlı olmayan
          dahili numaradan geldi ve temsilcisiz kaydedildi
          {summary.unknownExtensions?.length > 0 && <>: {summary.unknownExtensions.join(', ')}</>}.
          Bu numaraları kullanıcıların dahili numarası olarak tanımlayın.
        </div>
      )}
      {summary.unmatchedCustomers > 0 && (
        <p className="small text-body-secondary mt-2 mb-0">
          {summary.unmatchedCustomers.toLocaleString('tr-TR')} çağrının numarası kayıtlı bir müşteriyle eşleşmedi
          (kayıtsız numara veya birden fazla müşteride kayıtlı numara).
        </p>
      )}

      {job.failed_rows > 0 && (
        <div className="mt-3">
          <h3 className="h6">{job.type !== 'calls' ? 'Reddedilen satırlar' : 'Hatalı satırlar'}</h3>
          {loadError && <div className="alert alert-danger" role="alert">{loadError}</div>}
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-2">
              <caption className="visually-hidden">Hatalı satırlar, {errors.meta.total} kayıt</caption>
              <thead>
                <tr>
                  <th scope="col" className="num">Satır</th>
                  <th scope="col">Neden</th>
                  <th scope="col">Dosyadaki değerler</th>
                </tr>
              </thead>
              <tbody>
                {errors.data.map((e) => (
                  <tr key={e.id}>
                    <td className="num">{e.row_number}</td>
                    <td>{e.reason}</td>
                    <td className="small text-body-secondary">
                      {formatRaw(e.raw)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={ERROR_PAGE_SIZE} total={errors.meta.total} onChange={setPage} />
        </div>
      )}
    </>
  );
}
