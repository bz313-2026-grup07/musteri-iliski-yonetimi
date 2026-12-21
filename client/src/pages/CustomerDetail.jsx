import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { ROLES, INTERACTION_CHANNELS, OFFER_STATUSES, INVOICE_STATUSES, HOSTING_KINDS, TICKET_STATUSES, TICKET_CATEGORIES } from '../constants';
import { formatMoney } from '../utils/format';
import CustomerForm from '../components/CustomerForm';
import InteractionForm from '../components/InteractionForm';
import OfferForm from '../components/OfferForm';
import Panel from '../components/Panel';

const TYPE_META = {
  interaction: { label: 'Görüşme', cls: 'text-bg-primary' },
  offer: { label: 'Teklif', cls: 'text-bg-success' },
  ticket: { label: 'Bilet', cls: 'text-bg-warning' },
  invoice: { label: 'Fatura', cls: 'text-bg-info' },
  survey: { label: 'Anket', cls: 'text-bg-secondary' },
};

const CHANNEL_LABEL = Object.fromEntries(INTERACTION_CHANNELS.map((c) => [c.value, c.label]));
const OFFER_STATUS_LABEL = Object.fromEntries(OFFER_STATUSES.map((s) => [s.value, s.label]));
const INVOICE_STATUS_LABEL = Object.fromEntries(INVOICE_STATUSES.map((s) => [s.value, s.label]));
const TICKET_STATUS_LABEL = Object.fromEntries(TICKET_STATUSES.map((s) => [s.value, s.label]));
const TICKET_CATEGORY_LABEL = Object.fromEntries(TICKET_CATEGORIES.map((c) => [c.value, c.label]));
const HOSTING_KIND_LABEL = Object.fromEntries(HOSTING_KINDS.map((k) => [k.value, k.label]));
const DETAIL_PATH = { offer: '/teklifler', ticket: '/biletler' };

function subtypeLabel(item) {
  if (item.type === 'interaction') return CHANNEL_LABEL[item.subtype] ?? item.subtype;
  if (item.type === 'offer') return OFFER_STATUS_LABEL[item.subtype] ?? item.subtype;
  if (item.type === 'invoice') return INVOICE_STATUS_LABEL[item.subtype] ?? item.subtype;
  if (item.type === 'survey') return CHANNEL_LABEL[item.subtype] ?? item.subtype;
  if (item.type === 'ticket') return TICKET_STATUS_LABEL[item.subtype] ?? item.subtype;
  return item.subtype;
}

// Teklif ve faturada gövde "10480.00 TRY" biçiminde gelir; tutar olarak gösterilir.
function bodyText(item) {
  if (item.type === 'offer' || item.type === 'invoice') {
    const [amount, currency] = String(item.body).split(' ');
    return formatMoney(Number(amount), currency);
  }
  if (item.type === 'ticket') return TICKET_CATEGORY_LABEL[item.body] ?? item.body;
  return item.body;
}

const fmtDate = (d) => new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('tr-TR', { dateStyle: 'medium' });

function daysLeftText(days) {
  if (days < 0) return { text: `${-days} gün önce doldu`, cls: 'chip-rejected' };
  if (days === 0) return { text: 'Bugün doluyor', cls: 'chip-late' };
  if (days <= 30) return { text: `${days} gün kaldı`, cls: 'chip-waiting' };
  return { text: `${days} gün kaldı`, cls: 'chip-in' };
}

const fmt = (d) => new Date(d).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

export default function CustomerDetail() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const [customer, setCustomer] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [services, setServices] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [addingNote, setAddingNote] = useState(false);
  const [addingOffer, setAddingOffer] = useState(false);

  useEffect(() => {
    Promise.all([api.get(`/customers/${id}`), api.get(`/customers/${id}/timeline`)])
      .then(([c, t]) => { setCustomer(c.data.data); setTimeline(t.data.data); })
      .catch((err) => setError(errorMessage(err)));
    // Hizmet listesi kartın tamamlayıcısıdır; yüklenemezse sayfa yine açılır.
    api.get('/hosting', { params: { customerId: id } })
      .then((res) => setServices(res.data.data))
      .catch(() => setServices([]));
  }, [id]);

  async function reloadTimeline() {
    setAddingNote(false);
    setAddingOffer(false);
    try {
      const res = await api.get(`/customers/${id}/timeline`);
      setTimeline(res.data.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!customer) return <p className="text-muted">Yükleniyor…</p>;

  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/musteriler">Müşteriler</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{customer.name}</li>
        </ol>
      </nav>

      <div className="row g-4">
        <section className="col-lg-4" aria-labelledby="kart-baslik">
          <div className="panel panel-blue">
            <div className="panel-body">
              <div className="d-flex align-items-start">
                <h1 id="kart-baslik" className="h4 me-auto">{customer.name}</h1>
                {hasRole(ROLES.SALES) && (
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditing((e) => !e)}>
                    {editing ? 'Vazgeç' : 'Düzenle'}
                  </button>
                )}
              </div>
              {editing ? (
                <CustomerForm customer={customer} onSaved={(c) => { setCustomer({ ...customer, ...c }); setEditing(false); }} />
              ) : (
                <dl className="mb-0">
                  <Row label="Firma" value={customer.company} />
                  <Row label="Telefon" value={customer.phone} />
                  <Row label="E-posta" value={customer.email} />
                  <Row label="Şehir" value={customer.city} />
                  <Row label="Adres" value={customer.address} />
                  <Row label="Sorumlu" value={customer.owner_name} />
                  <Row label="Eski sistem no" value={customer.source_id} />
                  <Row label="Açıklama" value={customer.description} />
                </dl>
              )}
            </div>
          </div>

          {services.length > 0 && (
            <div className="mt-4">
              <Panel title="Hizmetler" icon="hdd-network">
                <ul className="list-unstyled mb-0">
                  {services.map((svc) => {
                    const left = daysLeftText(svc.days_left);
                    return (
                      <li key={svc.id} className="d-flex align-items-start gap-2 py-2 border-bottom">
                        <div className="me-auto">
                          <div>{svc.name}</div>
                          <div className="small text-body-secondary">
                            {HOSTING_KIND_LABEL[svc.kind] ?? svc.kind}{svc.provider && `, ${svc.provider}`}, bitiş {fmtDate(svc.end_date)}
                          </div>
                        </div>
                        <span className={`chip ${left.cls}`}>{left.text}</span>
                      </li>
                    );
                  })}
                </ul>
                <Link to="/hosting" className="small d-inline-block mt-2">Hosting Takibi'ne git</Link>
              </Panel>
            </div>
          )}
        </section>

        <div className="col-lg-8">
          <Panel
            title="İletişim geçmişi"
            icon="clock-history"
            actions={hasRole(ROLES.SALES) && !addingNote && !addingOffer && (
              <>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setAddingNote(true)}>
                  <i className="bi bi-plus-lg me-1" aria-hidden="true" />Görüşme notu ekle
                </button>
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setAddingOffer(true)}>
                  <i className="bi bi-file-earmark-plus me-1" aria-hidden="true" />Teklif oluştur
                </button>
              </>
            )}
          >
          {addingOffer && (
            <div className="border rounded p-3 mb-3">
              <OfferForm customer={customer} onSaved={reloadTimeline} onCancel={() => setAddingOffer(false)} />
            </div>
          )}
          {addingNote && (
            <InteractionForm customerId={customer.id} onSaved={reloadTimeline} onCancel={() => setAddingNote(false)} />
          )}
          {timeline.length === 0 && <p className="text-muted">Henüz kayıt yok.</p>}
          <ol className="list-group">
            {timeline.map((item) => (
              <li key={`${item.type}-${item.id}`} className="list-group-item">
                <div className="d-flex gap-2 align-items-center">
                  <span className={`badge ${TYPE_META[item.type].cls}`}>{TYPE_META[item.type].label}</span>
                  <strong className="me-auto">
                    {DETAIL_PATH[item.type]
                      ? <Link to={`${DETAIL_PATH[item.type]}/${item.id}`}>{item.title || item.subtype}</Link>
                      : item.title || item.subtype}
                  </strong>
                  <small className="text-body-secondary">{fmt(item.at)}</small>
                </div>
                {item.body && <div className="small mt-1">{bodyText(item)}</div>}
                <div className="small text-body-secondary">
                  {[subtypeLabel(item), item.user_name].filter(Boolean).join(', ')}
                </div>
              </li>
            ))}
          </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div className="mb-2">
      <dt className="small text-muted">{label}</dt>
      <dd className="mb-0">{value}</dd>
    </div>
  );
}
