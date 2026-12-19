import { useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '../api/client';
import { formatDateTime } from '../utils/format';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import Pagination from '../components/Pagination';
import ImportResult from '../components/imports/ImportResult';

const PAGE_SIZE = 10;
const MAX_BYTES = 50 * 1024 * 1024; // server/src/middleware/upload.js içindeki csvUpload sınırı
const STATUS = {
  running: { label: 'Sürüyor', chip: 'chip-waiting' },
  completed: { label: 'Tamamlandı', chip: 'chip-in' },
  failed: { label: 'Başarısız', chip: 'chip-rejected' },
};

// Varsayılan biçim; Prasoft'un santral dosyası gelince server/src/modules/imports/callFormat.js ile birlikte güncellenir.
const SAMPLE_CSV = [
  'Tarih;Yön;Süre;Dahili;Numara',
  '08.12.2026 09:15:00;gelen;185;101;0532 123 45 67',
  '08.12.2026 09:42:10;giden;01:00;102;0555 111 22 33',
].join('\r\n');

function downloadSample() {
  const url = URL.createObjectURL(new Blob([`﻿${SAMPLE_CSV}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'ornek-cagri-dosyasi.csv' });
  a.click();
  URL.revokeObjectURL(url);
}

export default function DataImport() {
  const fileInput = useRef(null);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState({ data: [], meta: { total: 0 } });
  const [historyError, setHistoryError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api.get('/imports', { params: { type: 'calls', page, pageSize: PAGE_SIZE } })
      .then((res) => { if (!cancelled) { setHistory(res.data); setHistoryError(''); } })
      .catch((err) => { if (!cancelled) setHistoryError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [page, reloadKey]);

  function onFileChange(e) {
    const f = e.target.files[0] ?? null;
    setUploadError('');
    if (f && !/\.(csv|txt)$/i.test(f.name)) setUploadError('Yalnızca .csv veya .txt uzantılı dosya yüklenebilir.');
    else if (f && f.size > MAX_BYTES) setUploadError('Dosya 50 MB sınırını aşıyor; daha küçük parçalara bölün.');
    setFile(f);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!file || uploadError) return;
    setUploading(true);
    setUploadError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post('/imports/calls', form);
      setSelected(res.data.data);
      setFile(null);
      fileInput.current.value = '';
      setPage(1);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setUploadError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <PageHeader title="Veri Aktarımı" subtitle="Santralden alınan çağrı kayıtlarını sisteme yükleyin" />

      <Panel title="Çağrı dosyası yükle" icon="telephone-inbound" color="green">
        <form onSubmit={onSubmit} className="d-flex flex-wrap gap-2 align-items-end" noValidate>
          <div style={{ flex: '1 1 280px' }}>
            <label htmlFor="call-file" className="form-label small mb-1">CSV dosyası</label>
            <input id="call-file" ref={fileInput} type="file" accept=".csv,.txt,text/csv" className="form-control"
              onChange={onFileChange} aria-describedby="call-file-help" aria-invalid={Boolean(uploadError) || undefined} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={!file || uploading || Boolean(uploadError)}>
            {uploading
              ? <><span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />Aktarılıyor…</>
              : <><i className="bi bi-cloud-arrow-up me-1" aria-hidden="true" />Aktar</>}
          </button>
        </form>
        {uploadError && <div className="alert alert-danger mt-3 mb-0" role="alert">{uploadError}</div>}

        <details className="mt-3 small" id="call-file-help">
          <summary>Dosya biçimi</summary>
          <p className="mt-2 mb-2">
            İlk satır sütun adları olmalıdır. Ayraç noktalı virgül veya virgül olabilir; Excel'den &quot;CSV (UTF-8)&quot;
            ya da santralin Türkçe çıktısı kabul edilir.
          </p>
          <ul className="mb-2">
            <li><strong>Tarih</strong> (zorunlu): 08.12.2026 09:15 veya 2026-12-08 09:15, İstanbul saati</li>
            <li><strong>Yön</strong> (zorunlu): gelen / giden</li>
            <li><strong>Süre</strong> (zorunlu): saniye (185) veya dakika:saniye (03:05)</li>
            <li><strong>Dahili</strong>: temsilcinin dahili numarası; kullanıcıya tanımlı numarayla eşleştirilir</li>
            <li><strong>Numara</strong>: karşı tarafın telefonu; müşteri kaydıyla eşleştirilir</li>
            <li><strong>Çağrı ID</strong>: varsa aynı çağrının iki kez eklenmesini önlemek için kullanılır</li>
          </ul>
          <p className="mb-2">
            Hatalı satırlar aktarımı durdurmaz, aşağıda nedeniyle listelenir. Aynı dosyayı tekrar yüklemek kayıtları çoğaltmaz.
          </p>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={downloadSample}>
            <i className="bi bi-download me-1" aria-hidden="true" />Örnek dosya indir
          </button>
        </details>
      </Panel>

      {selected && (
        <Panel
          title={`Aktarım sonucu: ${selected.file_name ?? `#${selected.id}`}`}
          icon="clipboard-check"
          color={selected.status === 'failed' ? 'red' : 'green'}
          actions={<button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSelected(null)}>Kapat</button>}
        >
          <div aria-live="polite">
            <ImportResult key={selected.id} job={selected} />
          </div>
        </Panel>
      )}

      <Panel title="Geçmiş aktarımlar" icon="clock-history" flush>
        {historyError && <div className="alert alert-danger m-3" role="alert">{historyError}</div>}
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <caption className="visually-hidden">Çağrı aktarımları, {history.meta.total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Tarih</th>
                <th scope="col">Dosya</th>
                <th scope="col">Yükleyen</th>
                <th scope="col">Durum</th>
                <th scope="col" className="num">Eklenen</th>
                <th scope="col" className="num">Hatalı</th>
                <th scope="col"><span className="visually-hidden">İşlem</span></th>
              </tr>
            </thead>
            <tbody>
              {history.data.map((j) => (
                <tr key={j.id} className={selected?.id === j.id ? 'table-active' : undefined}>
                  <td className="text-nowrap">{formatDateTime(j.started_at)}</td>
                  <td className="text-break">{j.file_name}</td>
                  <td>{j.started_by_name}</td>
                  <td><span className={`chip ${STATUS[j.status].chip}`}>{STATUS[j.status].label}</span></td>
                  <td className="num">{j.success_rows.toLocaleString('tr-TR')} / {j.total_rows.toLocaleString('tr-TR')}</td>
                  <td className="num">{j.failed_rows.toLocaleString('tr-TR')}</td>
                  <td className="text-end">
                    <button type="button" className="btn btn-sm btn-link" onClick={() => setSelected(j)}>
                      Ayrıntı<span className="visually-hidden">: {j.file_name}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {history.data.length === 0 && !historyError && <div className="empty">Henüz çağrı aktarımı yapılmadı.</div>}
        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={history.meta.total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
