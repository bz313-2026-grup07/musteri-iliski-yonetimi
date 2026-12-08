import { useRef, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { TICKET_STATUSES, UPLOAD_LIMITS } from '../../constants';
import { formatBytes } from '../../utils/format';

const WAITING = TICKET_STATUSES[1].value;

const ALLOWED_EXTENSIONS = UPLOAD_LIMITS.accept.split(',');
const extensionOf = (name) => (name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '');

// Sunucu da kontrol ediyor; burada önceden bakılmasının nedeni, yanıt kaydedildikten sonra dosyanın reddedilip
// yarım bir gönderim kalmasını önlemek.
function checkFiles(files) {
  if (files.length > UPLOAD_LIMITS.maxFiles) return `En fazla ${UPLOAD_LIMITS.maxFiles} dosya seçebilirsiniz.`;
  const wrongType = files.find((f) => !ALLOWED_EXTENSIONS.includes(extensionOf(f.name)));
  if (wrongType) return `"${wrongType.name}" türündeki dosyalar eklenemez.`;
  const big = files.find((f) => f.size > UPLOAD_LIMITS.maxBytes);
  if (big) return `"${big.name}" ${formatBytes(UPLOAD_LIMITS.maxBytes)} sınırını aşıyor.`;
  return '';
}

export default function ReplyForm({ ticket, canManage, onSent }) {
  const [body, setBody] = useState('');
  const [files, setFiles] = useState([]);
  const [markWaiting, setMarkWaiting] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef(null);

  function onPickFiles(e) {
    const picked = [...e.target.files];
    setError(checkFiles(picked));
    setFiles(picked);
  }

  function reset() {
    setBody('');
    setFiles([]);
    setMarkWaiting(false);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function onSubmit(e) {
    e.preventDefault();
    const text = body.trim();
    if (!text && files.length === 0) { setError('Bir yanıt yazın veya dosya seçin.'); return; }
    const fileError = checkFiles(files);
    if (fileError) { setError(fileError); return; }

    setBusy(true);
    setError('');
    let messageSaved = false;
    try {
      let messageId;
      if (text) {
        const res = await api.post(`/tickets/${ticket.id}/messages`, { body: text });
        messageId = res.data.data.id;
        messageSaved = true;
      }
      if (files.length) {
        const form = new FormData();
        if (messageId) form.append('messageId', messageId);
        files.forEach((f) => form.append('files', f));
        await api.post(`/tickets/${ticket.id}/attachments`, form);
      }
      if (markWaiting && ticket.status !== WAITING) {
        await api.patch(`/tickets/${ticket.id}`, { status: WAITING });
      }
      reset();
      onSent?.();
    } catch (err) {
      // Mesaj kaydedildiyse tekrar gönderilip çift mesaj oluşmasın; kullanıcıya yalnızca kalan adımı söyle.
      if (messageSaved) {
        setBody('');
        setError(`Yanıt kaydedildi ancak sonraki adım tamamlanamadı: ${errorMessage(err)}`);
        onSent?.();
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Bilete yanıt yaz">
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      <label htmlFor="reply-body" className="form-label fw-medium">Yanıtınız</label>
      <textarea id="reply-body" className="form-control" rows={4} maxLength={10000}
        value={body} onChange={(e) => setBody(e.target.value)} />

      <div className="mt-3">
        <label htmlFor="reply-files" className="form-label">Dosya ekle</label>
        <input id="reply-files" ref={fileInput} type="file" multiple className="form-control"
          accept={UPLOAD_LIMITS.accept} onChange={onPickFiles} aria-describedby="reply-files-help" />
        <div id="reply-files-help" className="form-text">
          En fazla {UPLOAD_LIMITS.maxFiles} dosya, her biri en fazla {formatBytes(UPLOAD_LIMITS.maxBytes)}. Görsel, PDF, TXT, CSV, DOCX, XLSX veya ZIP.
        </div>
        {files.length > 0 && (
          <ul className="small mb-0 mt-2">
            {files.map((f) => <li key={f.name + f.size}>{f.name} ({formatBytes(f.size)})</li>)}
          </ul>
        )}
      </div>

      {canManage && ticket.status !== WAITING && (
        <div className="form-check mt-3">
          <input id="reply-waiting" type="checkbox" className="form-check-input"
            checked={markWaiting} onChange={(e) => setMarkWaiting(e.target.checked)} />
          <label htmlFor="reply-waiting" className="form-check-label">Gönderince durumu “Cevap bekleniyor” yap</label>
        </div>
      )}

      <button type="submit" className="btn btn-primary mt-3" disabled={busy}>
        <i className="bi bi-send me-1" aria-hidden="true" />{busy ? 'Gönderiliyor…' : 'Gönder'}
      </button>
    </form>
  );
}
