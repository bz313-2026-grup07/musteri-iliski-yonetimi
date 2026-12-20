import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { ROLES, INTERNAL_TICKET_STATUSES, INTERNAL_TICKET_CATEGORIES, PRIORITIES, byValue } from '../constants';
import { formatDateTime } from '../utils/format';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';

const STATUS = byValue(INTERNAL_TICKET_STATUSES);
const CATEGORY = byValue(INTERNAL_TICKET_CATEGORIES);
const PRIORITY = byValue(PRIORITIES);

export default function InternalTicketDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [assignees, setAssignees] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get(`/internal-tickets/${id}`), api.get('/internal-tickets/assignees')])
      .then(([t, a]) => { if (!cancelled) { setTicket(t.data.data); setAssignees(a.data.data); } })
      .catch((err) => { if (!cancelled) setLoadError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [id]);

  if (loadError) {
    return (
      <>
        <PageHeader title="Talep açılamadı" />
        <div className="alert alert-danger" role="alert">{loadError}</div>
        <Link to="/sirket-ici-ticket">Talep listesine dön</Link>
      </>
    );
  }
  if (!ticket) return <p className="text-muted">Yükleniyor…</p>;

  // Sunucu da aynı kuralı uygular; burada yalnızca kullanılamayacak alanları kilitlemek için.
  const canModify = user.role === ROLES.ADMIN || user.id === ticket.created_by || user.id === ticket.assigned_to;

  async function update(changes) {
    setBusy(true);
    setError('');
    try {
      const res = await api.patch(`/internal-tickets/${ticket.id}`, changes);
      setTicket(res.data.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function addComment(e) {
    e.preventDefault();
    if (!comment.trim()) { setCommentError('Yorum boş olamaz'); return; }
    setBusy(true);
    setCommentError('');
    try {
      await api.post(`/internal-tickets/${ticket.id}/comments`, { body: comment });
      const res = await api.get(`/internal-tickets/${ticket.id}`);
      setTicket(res.data.data);
      setComment('');
    } catch (err) {
      setCommentError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/sirket-ici-ticket">Şirket İçi Ticket</Link></li>
          <li className="breadcrumb-item active" aria-current="page">#{ticket.id}</li>
        </ol>
      </nav>
      <PageHeader title={ticket.subject}
        subtitle={`${CATEGORY[ticket.category]?.label} · ${ticket.created_by_name ?? 'Silinmiş kullanıcı'} tarafından ${formatDateTime(ticket.created_at)} tarihinde açıldı`}>
        <span className={`chip ${STATUS[ticket.status].chip} align-self-center`}>{STATUS[ticket.status].label}</span>
      </PageHeader>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <div className="row g-3">
        <div className="col-lg-8">
          <Panel title="Açıklama" icon="card-text">
            {ticket.description
              ? <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{ticket.description}</p>
              : <p className="text-body-secondary mb-0">Açıklama girilmemiş.</p>}
          </Panel>

          <Panel title={`Yorumlar (${ticket.comments.length})`} icon="chat-left-text">
            {ticket.comments.length === 0 && <p className="text-body-secondary">Henüz yorum yok.</p>}
            <ol className="list-unstyled mb-3">
              {ticket.comments.map((c) => (
                <li key={c.id} className="border-bottom py-2">
                  <div className="small text-body-secondary">
                    <strong className="text-body">{c.user_name ?? 'Silinmiş kullanıcı'}</strong> · {formatDateTime(c.created_at)}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div>
                </li>
              ))}
            </ol>
            <form onSubmit={addComment} noValidate aria-label="Yorum ekle">
              <label htmlFor="it-comment" className="form-label">Yorum yaz</label>
              <textarea id="it-comment" className={`form-control${commentError ? ' is-invalid' : ''}`} rows={3} maxLength={5000}
                value={comment} onChange={(e) => setComment(e.target.value)}
                aria-invalid={Boolean(commentError) || undefined} aria-describedby={commentError ? 'it-comment-error' : undefined} />
              {commentError && <div className="invalid-feedback d-block" id="it-comment-error">{commentError}</div>}
              <button type="submit" className="btn btn-primary mt-2" disabled={busy}>Gönder</button>
            </form>
          </Panel>
        </div>

        <div className="col-lg-4">
          <Panel title="Talep yönetimi" icon="sliders" color="amber">
            {!canModify && (
              <p className="small text-body-secondary">Bu talebi yalnızca açan kişi, atanan kişi veya yönetim değiştirebilir. Yorum yazabilirsiniz.</p>
            )}
            <div className="mb-3">
              <label htmlFor="it-d-status" className="form-label">Durum</label>
              <select id="it-d-status" className="form-select" value={ticket.status} disabled={!canModify || busy}
                onChange={(e) => update({ status: e.target.value })}>
                {INTERNAL_TICKET_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div className="mb-3">
              <label htmlFor="it-d-priority" className="form-label">Öncelik</label>
              <select id="it-d-priority" className="form-select" value={ticket.priority} disabled={!canModify || busy}
                onChange={(e) => update({ priority: e.target.value })}>
                {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
            <div className="mb-3">
              <label htmlFor="it-d-assignee" className="form-label">Atanan kişi</label>
              <select id="it-d-assignee" className="form-select" value={ticket.assigned_to ?? ''} disabled={!canModify || busy}
                onChange={(e) => update({ assignedTo: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Atanmadı</option>
                {assignees.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </div>
            <dl className="small mb-0">
              <dt>Öncelik</dt>
              <dd><span className={`chip ${PRIORITY[ticket.priority].chip}`}>{PRIORITY[ticket.priority].label}</span></dd>
              {ticket.closed_at && (<><dt>Tamamlanma</dt><dd>{formatDateTime(ticket.closed_at)}</dd></>)}
              <dt>Son güncelleme</dt>
              <dd className="mb-0">{formatDateTime(ticket.updated_at)}</dd>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
