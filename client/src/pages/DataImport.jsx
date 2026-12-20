import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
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

// Varsayılan biçimler; Prasoft'un örnek dosyaları gelince server/src/modules/imports altındaki
// callFormat.js ve customerFormat.js ile birlikte güncellenir.
const TYPES = {
  calls: {
    tab: 'Çağrı kayıtları',
    title: 'Çağrı dosyası yükle',
    icon: 'telephone-inbound',
    sampleName: 'ornek-cagri-dosyasi.csv',
    sample: [
      'Tarih;Yön;Süre;Dahili;Numara',
      '08.12.2026 09:15:00;gelen;185;101;0532 123 45 67',
      '08.12.2026 09:42:10;giden;01:00;102;0555 111 22 33',
    ],
    columns: [
      ['Tarih', 'zorunlu', '08.12.2026 09:15 veya 2026-12-08 09:15, İstanbul saati'],
      ['Yön', 'zorunlu', 'gelen / giden'],
      ['Süre', 'zorunlu', 'saniye (185) veya dakika:saniye (03:05)'],
      ['Dahili', null, 'temsilcinin dahili numarası; kullanıcıya tanımlı numarayla eşleştirilir'],
      ['Numara', null, 'karşı tarafın telefonu; müşteri kaydıyla eşleştirilir'],
      ['Çağrı ID', null, 'varsa aynı çağrının iki kez eklenmesini önlemek için kullanılır'],
    ],
    rules: 'Hatalı satırlar aktarımı durdurmaz, aşağıda nedeniyle listelenir. Aynı dosyayı tekrar yüklemek kayıtları çoğaltmaz.',
    empty: 'Henüz çağrı aktarımı yapılmadı.',
  },
  customers: {
    tab: 'Müşteri listesi',
    title: 'Müşteri dosyası yükle',
    icon: 'person-lines-fill',
    sampleName: 'ornek-musteri-dosyasi.csv',
    sample: [
      'Müşteri No;Ad Soyad;Firma;E-posta;Telefon;Şehir;Adres;Temsilci',
      'PRA-00001;Ahmet Yılmaz;Yılmaz Bilişim Ltd. Şti.;ahmet@ornek.test;0532 123 45 67;İstanbul;Atatürk Cad. No:5;satis1@pracrm.test',
      'PRA-00002;Ayşe Kaya;;ayse@ornek.test;0555 111 22 33;Ankara;;102',
    ],
    columns: [
      ['Müşteri No', 'zorunlu', 'eski sistemdeki numara; aynı numara tekrar gelirse kayıt güncellenir'],
      ['Ad Soyad / Unvan', 'zorunlu', 'en az 2 karakter'],
      ['Firma, E-posta, Telefon, Şehir, Adres, Açıklama', null, 'boş hücre o alanı temizler; dosyada olmayan sütun mevcut değeri korur'],
      ['Temsilci', null, 'kullanıcının e-postası veya dahili numarası; eşleşmezse mevcut temsilci korunur'],
    ],
    rules: 'Hatalı satırlar aktarımı durdurmaz. Aynı dosyayı tekrar yüklemek kayıt sayısını değiştirmez; yalnızca değişen müşteriler güncellenir.',
    empty: 'Henüz müşteri aktarımı yapılmadı.',
  },
  invoices: {
    tab: 'Faturalar',
    title: 'Fatura dosyası yükle',
    icon: 'receipt',
    adminOnly: true,
    sampleName: 'ornek-fatura-dosyasi.csv',
    sample: [
      'Fatura No;Müşteri No;Fatura Tarihi;Vade Tarihi;Tutar;Para Birimi;Durum;Ödeme Tarihi;Dekont No',
      'PRA2026000000101;PRA-00001;01.12.2026;31.12.2026;45.250,50;TL;Bekliyor;;',
      'PRA2026000000102;PRA-00002;15.11.2026;15.12.2026;12.000,00;TL;Ödendi;20.11.2026;DK-55871',
    ],
    columns: [
      ['Fatura No', 'zorunlu', 'e-Fatura numarası; aynı numara tekrar gelirse fatura güncellenir'],
      ['Müşteri No', 'zorunlu', 'müşteri aktarımındaki numara; eşleşmeyen satır reddedilir'],
      ['Fatura Tarihi', 'zorunlu', '01.12.2026 veya 2026-12-01'],
      ['Tutar', 'zorunlu', '45.250,50 veya 45250.50'],
      ['Vade Tarihi, Para Birimi', null, 'para birimi boşsa TL kabul edilir'],
      ['Durum, Ödeme Tarihi, Dekont No', null, 'Bekliyor / Ödendi / İptal; ödeme bilgisi yalnızca ödenmiş faturada saklanır'],
    ],
    rules: 'Önce müşteri listesinin aktarılmış olması gerekir. Aynı dosyayı tekrar yüklemek faturaları çoğaltmaz; yalnızca değişenler güncellenir.',
    empty: 'Henüz fatura aktarımı yapılmadı.',
  },
};
const TYPE_PARAMS = { musteri: 'customers', fatura: 'invoices' };
const PARAM_OF = { customers: 'musteri', invoices: 'fatura' };

function downloadSample(config) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${config.sample.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: config.sampleName });
  a.click();
  URL.revokeObjectURL(url);
}

export default function DataImport() {
  const [params, setParams] = useSearchParams();
  const { hasRole } = useAuth();
  const isAdmin = hasRole();
  const requested = TYPE_PARAMS[params.get('tur')] ?? 'calls';
  const type = TYPES[requested].adminOnly && !isAdmin ? 'calls' : requested;
  const config = TYPES[type];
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
    api.get('/imports', { params: { type, page, pageSize: PAGE_SIZE } })
      .then((res) => { if (!cancelled) { setHistory(res.data); setHistoryError(''); } })
      .catch((err) => { if (!cancelled) setHistoryError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [type, page, reloadKey]);

  function switchType(next) {
    if (next === type) return;
    setParams(PARAM_OF[next] ? { tur: PARAM_OF[next] } : {});
    setFile(null);
    setUploadError('');
    setSelected(null);
    setPage(1);
    if (fileInput.current) fileInput.current.value = '';
  }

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
      const res = await api.post(`/imports/${type}`, form);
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
      <PageHeader title="Veri Aktarımı" subtitle="Santral çağrı kayıtlarını, eski sistemdeki müşteri listesini ve e-Fatura listesini sisteme yükleyin" />

      <div className="btn-group mb-3" role="group" aria-label="Aktarım türü">
        {Object.entries(TYPES).filter(([, t]) => isAdmin || !t.adminOnly).map(([key, t]) => (
          <button key={key} type="button" className={`btn ${key === type ? 'btn-primary' : 'btn-outline-primary'}`}
            aria-pressed={key === type} onClick={() => switchType(key)}>
            <i className={`bi bi-${t.icon} me-1`} aria-hidden="true" />{t.tab}
          </button>
        ))}
      </div>

      <Panel title={config.title} icon={config.icon} color="green">
        <form onSubmit={onSubmit} className="d-flex flex-wrap gap-2 align-items-end" noValidate>
          <div style={{ flex: '1 1 280px' }}>
            <label htmlFor="import-file" className="form-label small mb-1">CSV dosyası</label>
            <input id="import-file" ref={fileInput} type="file" accept=".csv,.txt,text/csv" className="form-control"
              onChange={onFileChange} aria-describedby="import-file-help" aria-invalid={Boolean(uploadError) || undefined} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={!file || uploading || Boolean(uploadError)}>
            {uploading
              ? <><span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />Aktarılıyor…</>
              : <><i className="bi bi-cloud-arrow-up me-1" aria-hidden="true" />Aktar</>}
          </button>
        </form>
        {uploadError && <div className="alert alert-danger mt-3 mb-0" role="alert">{uploadError}</div>}

        <details className="mt-3 small" id="import-file-help">
          <summary>Dosya biçimi</summary>
          <p className="mt-2 mb-2">
            İlk satır sütun adları olmalıdır. Ayraç noktalı virgül veya virgül olabilir; Excel'den &quot;CSV (UTF-8)&quot;
            ya da Windows Türkçe çıktısı kabul edilir.
          </p>
          <ul className="mb-2">
            {config.columns.map(([name, required, text]) => (
              <li key={name}><strong>{name}</strong>{required && ` (${required})`}: {text}</li>
            ))}
          </ul>
          <p className="mb-2">{config.rules}</p>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => downloadSample(config)}>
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
            <caption className="visually-hidden">{config.tab} aktarımları, {history.meta.total} kayıt</caption>
            <thead>
              <tr>
                <th scope="col">Tarih</th>
                <th scope="col">Dosya</th>
                <th scope="col">Yükleyen</th>
                <th scope="col">Durum</th>
                <th scope="col" className="num">{type === 'customers' ? 'Eklenen + güncellenen' : 'Eklenen'}</th>
                <th scope="col" className="num">{type === 'customers' ? 'Reddedilen' : 'Hatalı'}</th>
                <th scope="col"><span className="visually-hidden">İşlem</span></th>
              </tr>
            </thead>
            <tbody>
              {history.data.map((j) => (
                <tr key={j.id} className={selected?.id === j.id ? 'table-active' : undefined}>
                  <td className="text-nowrap">{formatDateTime(j.started_at)}</td>
                  <td className="text-break">{j.file_name}</td>
                  <td>{j.started_by_name ?? 'Eski sistem (otomatik)'}</td>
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
        {history.data.length === 0 && !historyError && <div className="empty">{config.empty}</div>}
        <div className="px-3 py-2 border-top">
          <Pagination page={page} pageSize={PAGE_SIZE} total={history.meta.total} onChange={setPage} />
        </div>
      </Panel>
    </>
  );
}
