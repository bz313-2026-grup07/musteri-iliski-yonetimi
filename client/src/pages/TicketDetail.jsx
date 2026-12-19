import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { ROLES, ROLE_LABELS, TICKET_STATUSES, TICKET_CATEGORIES } from '../constants';
import { formatDateTime } from '../utils/format';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import AttachmentButton from '../components/tickets/AttachmentButton';
import ReplyForm from '../components/tickets/ReplyForm';
import TicketManageForm from '../components/tickets/TicketManageForm';

const STATUS = Object.fromEntries(TICKET_STATUSES.map((s) => [s.value, s]));
const CATEGORY = Object.fromEntries(TICKET_CATEGORIES.map((c) => [c.value, c.label]));

async function fetchThread(id) {
  const [t, m, a] = await Promise.all([
    api.get(`/tickets/${id}`),
    api.get(`/tickets/${id}/messages`),
    api.get(`/tickets/${id}/attachments`),
  ]);
  return { t: t.data.data, m: m.data.data, a: a.data.data };
}

export default function TicketDetail() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const canManage = hasRole(ROLES.SUPPORT);

  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [looseFiles, setLooseFiles] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');

  const applyThread = useCallback(({ t, m, a }) => {
    setTicket(t);
    setMessages(m);
    // Mesaja bağlı ekler mesajın altında zaten görünüyor; burada yalnızca bilete doğrudan eklenenler kalır.
    setLooseFiles(a.filter((f) => f.message_id == null));
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchThread(id)
      .then((data) => { if (!cancelled) applyThread(data); })
      .catch((err) => { if (!cancelled) setLoadError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [id, applyThread]);

  useEffect(() => {
    if (!canManage) {
      setUsers([]);
      return;
    }
    api.get(`/users/assignable?ticketId=${id}`)
      .then((res) => setUsers(res.data.data))
      .catch(() => setUsers([]));
  }, [canManage, id]);

  const refresh = () => fetchThread(id).then(applyThread).catch((err) => setNotice(errorMessage(err)));

  if (loadError) {
    return (
      <>
        <PageHeader title="Bilet açılamadı" />
        <div className="alert alert-danger" role="alert">{loadError}</div>
        <Link to="/biletler">Ticket listesine dön</Link>
      </>
    );
  }
  if (!ticket) return <p className="text-muted">Yükleniyor…</p>;

  const status = STATUS[ticket.status];

  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/biletler">Ticket Listesi</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{ticket.ticket_no}</li>
        </ol>
      </nav>

      <PageHeader title={ticket.subject} subtitle={`${ticket.ticket_no} · ${CATEGORY[ticket.category]}`}>
        <span className={`chip ${status.chip} fs-6`}>{status.label}</span>
      </PageHeader>

      {notice && (
        <div className="alert alert-warning alert-dismissible" role="alert">
          {notice}
          <button type="button" className="btn-close" aria-label="Uyarıyı kapat" onClick={() => setNotice('')} />
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <Panel title="Yazışma" icon="chat-left-text" color="amber">
            {messages.length === 0 && <p className="text-muted">Henüz mesaj yok. İlk yanıtı aşağıdan yazabilirsiniz.</p>}
            <ol className="thread" aria-label="Mesajlar, eskiden yeniye">
              {messages.map((m) => (
                <li key={m.id} className="thread-item">
                  <div className="d-flex flex-wrap gap-2 align-items-baseline">
                    <strong>{m.user_name ?? 'Silinmiş kullanıcı'}</strong>
                    {m.user_role && <span className="small text-body-secondary">{ROLE_LABELS[m.user_role]}</span>}
                    <time className="small text-body-secondary ms-auto" dateTime={m.created_at}>{formatDateTime(m.created_at)}</time>
                  </div>
                  <p className="thread-body">{m.body}</p>
                  {m.attachments.length > 0 && (
                    <ul className="thread-files" aria-label="Ekler">
                      {m.attachments.map((f) => <li key={f.id}><AttachmentButton file={f} onError={setNotice} /></li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
            <hr />
            <ReplyForm ticket={ticket} canManage={canManage} onSent={refresh} />
          </Panel>
        </div>

        <div className="col-lg-4">
          <Panel title="Bilet bilgileri" icon="info-circle" color="amber">
            <dl className="mb-0">
              <Row label="Müşteri">
                <Link to={`/musteriler/${ticket.customer_id}`}>{ticket.customer_name}</Link>
                {ticket.customer_company && <div className="small text-body-secondary">{ticket.customer_company}</div>}
              </Row>
              <Row label="Açan">{ticket.created_by_name ?? '-'}</Row>
              <Row label="Atanan">{ticket.assigned_to_name ?? 'Atanmamış'}</Row>
              <Row label="Açılış">{formatDateTime(ticket.created_at)}</Row>
              {ticket.closed_at && <Row label="Kapanış">{formatDateTime(ticket.closed_at)}</Row>}
            </dl>
          </Panel>

          {canManage && (
            <div className="mt-4">
              <Panel title="Bileti güncelle" icon="pencil-square">
                <TicketManageForm key={ticket.updated_at} ticket={ticket} users={users}
                  onSaved={(t) => { setTicket(t); setNotice(''); }} />
              </Panel>
            </div>
          )}

          {looseFiles.length > 0 && (
            <div className="mt-4">
              <Panel title="Bilete eklenen dosyalar" icon="paperclip">
                <ul className="thread-files flex-column align-items-start mt-0">
                  {looseFiles.map((f) => <li key={f.id}><AttachmentButton file={f} onError={setNotice} /></li>)}
                </ul>
              </Panel>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Row({ label, children }) {
  return (
    <div className="mb-2">
      <dt className="small text-muted">{label}</dt>
      <dd className="mb-0">{children}</dd>
    </div>
  );
}
