import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { INTERACTION_CHANNELS, ROLES, TICKET_CATEGORIES } from '../constants';
import { announceNotificationsChanged } from '../notifications';
import { formatDate, formatDateTime, formatMoney, formatTime } from '../utils/format';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';

const CHANNEL = Object.fromEntries(INTERACTION_CHANNELS.map((c) => [c.value, c.label]));
const CATEGORY = Object.fromEntries(TICKET_CATEGORIES.map((c) => [c.value, c.label]));

const FOLLOW_UP_GROUPS = [
  { key: 'overdue', title: 'Gecikmiş', chip: 'chip-late', when: (at) => formatDateTime(at) },
  { key: 'today', title: 'Bugün', chip: 'chip-open', when: (at) => `Bugün ${formatTime(at)}` },
  { key: 'upcoming', title: 'Yaklaşan', chip: 'chip-done', when: (at) => formatDateTime(at) },
];

function Empty({ icon, children }) {
  return (
    <div className="empty">
      <i className={`bi bi-${icon} d-block fs-2 mb-2`} aria-hidden="true" />
      <p className="mb-0">{children}</p>
    </div>
  );
}

function FollowUpItem({ item, group, busy, onDone }) {
  const summary = item.outcome || item.note;
  return (
    <li className="notice-item">
      <div className="notice-main">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className={`chip ${group.chip}`}>{group.when(item.follow_up_at)}</span>
          <Link to={`/musteriler/${item.customer_id}`} className="fw-semibold">{item.customer_name}</Link>
          {item.customer_company && <span className="small text-body-secondary">{item.customer_company}</span>}
        </div>
        <p className="notice-text">
          {CHANNEL[item.channel] ?? item.channel} görüşmesi, {formatDateTime(item.occurred_at)}
          {summary && <> · {summary}</>}
          {item.customer_phone && <> · <span className="text-nowrap">{item.customer_phone}</span></>}
        </p>
      </div>
      <button
        type="button"
        className="btn btn-sm btn-outline-success"
        onClick={() => onDone(item)}
        disabled={busy}
        aria-label={`${item.customer_name} takibini tamamlandı olarak işaretle`}
      >
        <i className="bi bi-check2 me-1" aria-hidden="true" />
        {busy ? 'Kaydediliyor…' : 'Tamamlandı'}
      </button>
    </li>
  );
}

export default function Notifications() {
  const { hasRole } = useAuth();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => api.get('/notifications')
    .then((res) => { setResult(res.data); setError(''); })
    .catch((err) => setError(errorMessage(err))), []);

  useEffect(() => { load(); }, [load]);

  async function markDone(item) {
    setBusyId(item.id);
    setNotice('');
    try {
      await api.patch(`/interactions/${item.id}`, { followUpDone: true });
      setNotice(`${item.customer_name} takibi tamamlandı.`);
      await load();
      announceNotificationsChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  if (!result) {
    return (
      <>
        <PageHeader title="Bildirimler" />
        {error
          ? <div className="alert alert-danger" role="alert">{error}</div>
          : <p className="text-body-secondary" role="status">Yükleniyor…</p>}
      </>
    );
  }

  const { data, meta } = result;
  const { counts } = meta;
  const followUpTotal = data.followUps.overdue.length + data.followUps.today.length + data.followUps.upcoming.length;
  // Bir rolün hiç karşılaşmayacağı boş bölüm gösterilmez (ör. satışçıya bilet atanmaz).
  const showFollowUps = followUpTotal > 0 || hasRole(ROLES.SALES);
  const showTickets = data.tickets.length > 0 || hasRole(ROLES.SUPPORT);
  const showOffers = data.offers.length > 0 || hasRole(ROLES.SALES);
  const half = showTickets && showOffers ? 'col-xl-6' : 'col-12';

  return (
    <>
      <PageHeader
        title="Bildirimler"
        subtitle={counts.total > 0 ? `${counts.total} konu ilginizi bekliyor` : 'Bekleyen işiniz yok'}
      />

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      {showFollowUps && (
        <div className="mb-4">
          <Panel
            title="Takip hatırlatmaları"
            icon="telephone-outbound"
            color={counts.overdue > 0 ? 'red' : 'blue'}
            flush
          >
            {followUpTotal === 0 ? (
              <Empty icon="calendar-check">
                Bekleyen takibiniz yok. Görüşme notu eklerken takip tarihi verdiğinizde burada hatırlatılır.
              </Empty>
            ) : FOLLOW_UP_GROUPS.filter((g) => data.followUps[g.key].length > 0).map((group) => (
              <section key={group.key} aria-labelledby={`fu-${group.key}`}>
                <h3 id={`fu-${group.key}`} className="notice-group-title">
                  {group.title}
                  <span className="notice-count">
                    {group.key === 'upcoming' ? data.followUps.upcoming.length : counts[group.key]}
                  </span>
                  {group.key === 'upcoming' && (
                    <span className="fw-normal text-body-secondary small ms-2">önümüzdeki {meta.upcomingDays} gün</span>
                  )}
                </h3>
                <ul className="notice-list">
                  {data.followUps[group.key].map((item) => (
                    <FollowUpItem key={item.id} item={item} group={group} busy={busyId === item.id} onDone={markDone} />
                  ))}
                </ul>
              </section>
            ))}
          </Panel>
        </div>
      )}

      <div className="row g-4">
        {showTickets && (
          <div className={half}>
            <Panel title="Bana atanan açık biletler" icon="ticket-perforated" color="amber" flush>
              {data.tickets.length === 0 ? (
                <Empty icon="inbox">Size atanmış açık bilet yok.</Empty>
              ) : (
                <ul className="notice-list">
                  {data.tickets.map((t) => (
                    <li key={t.id} className="notice-item">
                      <div className="notice-main">
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <Link to={`/biletler/${t.id}`} className="fw-semibold text-nowrap">{t.ticket_no}</Link>
                          <span>{t.subject}</span>
                        </div>
                        <p className="notice-text">
                          <Link to={`/musteriler/${t.customer_id}`} className="text-reset">{t.customer_name}</Link>
                          {' · '}{CATEGORY[t.category] ?? t.category} · açılış {formatDateTime(t.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        )}

        {showOffers && (
          <div className={half}>
            <Panel title="Yanıt bekleyen tekliflerim" icon="send" color="teal" flush>
              {data.offers.length === 0 ? (
                <Empty icon="hourglass">
                  {meta.offerStaleDays} gün veya daha uzun süredir yanıt bekleyen teklifiniz yok.
                </Empty>
              ) : (
                <ul className="notice-list">
                  {data.offers.map((o) => (
                    <li key={o.id} className="notice-item">
                      <div className="notice-main">
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <Link to={`/teklifler/${o.id}`} className="fw-semibold">{o.title}</Link>
                          <span className="chip chip-sent">{o.waiting_days} gündür bekliyor</span>
                        </div>
                        <p className="notice-text">
                          <Link to={`/musteriler/${o.customer_id}`} className="text-reset">{o.customer_name}</Link>
                          {' · '}{formatMoney(o.amount, o.currency)} · sunuldu {formatDate(o.offer_date)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}
