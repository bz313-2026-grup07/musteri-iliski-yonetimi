import { useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { formatBytes } from '../../utils/format';

// İndirme uç noktası token istediği için düz <a href> çalışmaz; dosya istemciyle çekilip tarayıcıya verilir.
export default function AttachmentButton({ file, onError }) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const res = await api.get(`/attachments/${file.id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = Object.assign(document.createElement('a'), { href: url, download: file.original_name });
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      onError?.(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const icon = file.mime_type.startsWith('image/') ? 'file-earmark-image' : 'file-earmark-arrow-down';
  return (
    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={download} disabled={busy}
      aria-label={`${file.original_name} dosyasını indir (${formatBytes(file.size_bytes)})`}>
      <i className={`bi bi-${icon} me-1`} aria-hidden="true" />
      {file.original_name} <span className="text-body-secondary">({formatBytes(file.size_bytes)})</span>
    </button>
  );
}
