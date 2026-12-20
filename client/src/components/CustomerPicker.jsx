import { useEffect, useId, useRef, useState } from 'react';
import api from '../api/client';
import { pickerKeyAction } from '../utils/pickerKeys';

const SEARCH_DELAY_MS = 300;

// Aranarak müşteri seçen alan. 16.000 müşteri bir açılır listeye sığmayacağı için sunucuda aranır.
export default function CustomerPicker({ value, onChange, label = 'Müşteri *', invalid }) {
  const id = useId();
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const text = q.trim();
    if (value || text.length < 2) return undefined;
    let cancelled = false;
    const t = setTimeout(() => {
      setSearching(true);
      api.get('/customers', { params: { q: text, pageSize: 8 } })
        .then((res) => { if (!cancelled) setResults(res.data.data); })
        .catch(() => { if (!cancelled) setResults([]); })
        .finally(() => { if (!cancelled) setSearching(false); });
    }, SEARCH_DELAY_MS);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, value]);

  if (value) {
    return (
      <div>
        <span className="form-label d-block" id={`${id}-label`}>{label}</span>
        <div className="d-flex align-items-center gap-2 border rounded px-3 py-2" aria-labelledby={`${id}-label`}>
          <span className="me-auto">
            <strong>{value.name}</strong>
            {value.company && <span className="small text-body-secondary ms-2">{value.company}</span>}
          </span>
          <button type="button" className="btn btn-sm btn-outline-secondary"
            onClick={() => { onChange(null); setQ(''); setResults([]); }}>
            Değiştir
          </button>
        </div>
      </div>
    );
  }

  const text = q.trim();
  const visible = text.length >= 2 ? results : [];

  function handleKey(e, index) {
    const action = pickerKeyAction(e.key, visible.length, index);
    if (!action) return;
    e.preventDefault();
    if (action.select !== undefined) onChange(visible[action.select]);
    else if (action.focus === -1) inputRef.current?.focus();
    else if (action.focus !== null && action.focus !== undefined) listRef.current?.querySelectorAll('button')[action.focus]?.focus();
  }

  return (
    <div>
      <label htmlFor={`${id}-q`} className="form-label">{label}</label>
      <input id={`${id}-q`} type="search" className={`form-control${invalid ? ' is-invalid' : ''}`} autoComplete="off"
        placeholder="Ad, firma veya telefonla arayın (en az 2 harf)" value={q} onChange={(e) => setQ(e.target.value)}
        ref={inputRef} onKeyDown={(e) => handleKey(e, -1)} aria-describedby={`${id}-status`} />
      <div id={`${id}-status`} className="form-text" aria-live="polite">
        {searching && 'Aranıyor…'}
        {!searching && text.length >= 2 && results.length === 0 && 'Eşleşen müşteri yok.'}
        {!searching && results.length > 0 && `${results.length} sonuç; seçmek için tıklayın ya da aşağı okla gelip Enter'a basın.`}
      </div>
      {text.length >= 2 && results.length > 0 && (
        <ul className="list-group mt-1" ref={listRef}>
          {results.map((c, i) => (
            <li key={c.id} className="list-group-item p-0">
              <button type="button" className="btn btn-link text-start w-100 text-decoration-none px-3 py-2" onClick={() => onChange(c)} onKeyDown={(e) => handleKey(e, i)}>
                <span className="fw-medium text-body">{c.name}</span>
                {c.company && <span className="small text-body-secondary ms-2">{c.company}</span>}
                {c.city && <span className="small text-body-secondary ms-2">· {c.city}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
