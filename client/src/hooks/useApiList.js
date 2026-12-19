import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';

/**
 * Sayfalı liste uç noktasını çağırır. params değiştikçe (JSON karşılaştırmasıyla) yeniden yükler;
 * reload() kayıt eklendikten veya değiştikten sonra aynı parametrelerle tazeler.
 */
export default function useApiList(url, params) {
  const [result, setResult] = useState({ data: [], meta: { total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const key = JSON.stringify(params);

  useEffect(() => {
    let cancelled = false;
    api.get(url, { params: JSON.parse(key) })
      .then((res) => { if (!cancelled) { setResult(res.data); setError(''); } })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [url, key, reloadKey]);

  return { ...result, loading, error, reload: () => setReloadKey((k) => k + 1) };
}

/** Yazarken her tuşta istek gitmesin diye arama metnini geciktirir. */
export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
