import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { ROLES, OFFER_STATUSES, OFFER_NEXT_STEPS } from '../constants';
import { formatMoney, formatDate } from '../utils/format';

const formatStamp = (v) => new Date(v).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import OfferForm from '../components/OfferForm';

const STATUS = Object.fromEntries(OFFER_STATUSES.map((s) => [s.value, s]));
const DRAFT = OFFER_STATUSES[0].value;

export default function OfferDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const [offer, setOffer] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.get(`/offers/${id}`)
      .then((res) => { if (!cancelled) setOffer(res.data.data); })
      .catch((err) => { if (!cancelled) setLoadError(errorMessage(err)); });
    return () => { cancelled = true; };
  }, [id]);

  if (loadError) {
    return (
      <>
        <PageHeader title="Teklif açılamadı" />
        <div className="alert alert-danger" role="alert">{loadError}</div>
        <Link to="/teklifler">Teklif listesine dön</Link>
      </>
    );
  }
  if (!offer) return <p className="text-muted">Yükleniyor…</p>;

  // Sunucu da aynı kuralı uyguluyor; burada yalnızca kullanılamayacak düğmeleri göstermemek için.
  const canModify = hasRole(ROLES.SALES) && (user.role === ROLES.ADMIN || user.id === offer.user_id);
  const isDraft = offer.status === DRAFT;
  const status = STATUS[offer.status];
  const steps = OFFER_NEXT_STEPS[offer.status];

  async function changeStatus(to) {
    setBusy(true);
    setError('');
    try {
      const res = await api.patch(`/offers/${offer.id}`, { status: to });
      setOffer(res.data.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api.delete(`/offers/${offer.id}`);
      navigate('/teklifler');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/teklifler">Teklif Listesi</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{offer.title}</li>
        </ol>
      </nav>

      <PageHeader title={offer.title} subtitle={`${offer.customer_name} · ${formatDate(offer.offer_date)}`}>
        <span className={`chip ${status.chip} fs-6`}>{status.label}</span>
      </PageHeader>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <div className="row g-4">
        <div className="col-lg-8">
          <Panel title={editing ? 'Teklifi düzenle' : 'Teklif'} icon="file-earmark-text" color="teal"
            actions={canModify && isDraft && !editing && (
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(true)}>
                <i className="bi bi-pencil me-1" aria-hidden="true" />Düzenle
              </button>
            )}>
            {editing ? (
              <OfferForm offer={offer} onSaved={(o) => { setOffer(o); setEditing(false); }} onCancel={() => setEditing(false)} />
            ) : (
              <>
                <p className="display-6 fw-semibold mb-1 num text-start">{formatMoney(offer.amount, offer.currency)}</p>
                <h2 className="h6 mt-4 text-muted">Kapsam</h2>
                <p className="prewrap">{offer.scope || 'Kapsam yazılmamış.'}</p>
                {!isDraft && canModify && (
                  <p className="small text-body-secondary mb-0">Müşteriye sunulmuş teklifin içeriği değiştirilemez; gerekirse yeni teklif hazırlayın.</p>
                )}
              </>
            )}
          </Panel>
        </div>

        <div className="col-lg-4">
          {canModify && steps.length > 0 && (
            <Panel title="Durumu ilerlet" icon="arrow-right-circle" color="teal">
              <div className="d-grid gap-2">
                {steps.map((s) => (
                  <button key={s.to} type="button" className={`btn ${s.cls}`} disabled={busy} onClick={() => changeStatus(s.to)}>
                    <i className={`bi bi-${s.icon} me-1`} aria-hidden="true" />{s.label}
                  </button>
                ))}
              </div>
              <p className="small text-body-secondary mt-2 mb-0">Teklif hazırlandı → sunuldu → onaylandı / reddedildi sırasıyla ilerler.</p>
            </Panel>
          )}

          <div className={canModify && steps.length > 0 ? 'mt-4' : ''}>
            <Panel title="Bilgiler" icon="info-circle">
              <dl className="mb-0">
                <Row label="Müşteri">
                  <Link to={`/musteriler/${offer.customer_id}`}>{offer.customer_name}</Link>
                  {offer.customer_company && <div className="small text-body-secondary">{offer.customer_company}</div>}
                </Row>
                <Row label="Hazırlayan">{offer.user_name ?? '-'}</Row>
                <Row label="Teklif tarihi">{formatDate(offer.offer_date)}</Row>
                <Row label="Son güncelleme">{formatStamp(offer.updated_at)}</Row>
              </dl>
            </Panel>
          </div>

          {canModify && isDraft && (
            <div className="mt-4">
              {confirmDelete ? (
                <div className="alert alert-danger mb-0" role="alert">
                  <p className="mb-2">Bu teklif kalıcı olarak silinecek. Emin misiniz?</p>
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={remove}>Evet, sil</button>
                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setConfirmDelete(false)}>Vazgeç</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => setConfirmDelete(true)}>
                  <i className="bi bi-trash me-1" aria-hidden="true" />Teklifi sil
                </button>
              )}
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
