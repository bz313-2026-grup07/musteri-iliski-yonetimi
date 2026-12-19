
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import api, { errorMessage } from '../api/client';
import { TICKET_STATUSES, TICKET_CATEGORIES } from '../constants';
import { formatDateTime } from '../utils/format';

import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';
import Pagination from '../components/Pagination';
import CustomerPicker from '../components/CustomerPicker';

const PAGE_SIZE = 25;
const SEARCH_DELAY_MS = 300;

const STATUS = Object.fromEntries(
  TICKET_STATUSES.map((item) => [item.value, item])
);

const CATEGORY = Object.fromEntries(
  TICKET_CATEGORIES.map((item) => [item.value, item.label])
);

const EMPTY_FORM = {
  subject: '',
  category: 'teknik_destek',
  description: '',
};

export default function Tickets() {
  const navigate = useNavigate();

  // Liste filtreleri
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  // Liste verileri
  const [result, setResult] = useState({
    data: [],
    meta: { page: 1, pageSize: PAGE_SIZE, total: 0 },
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Yeni bilet formu
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  // Arama alanını gecikmeli uygula
  useEffect(() => {
    // Arama değişince ilk sayfaya dönülür.
    const timer = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);

    return () => clearTimeout(timer);
  }, [q]);

  // Bilet listesini getir
  useEffect(() => {
    let cancelled = false;

    async function fetchTickets() {
      setLoading(true);
      setLoadError('');

      try {
        const res = await api.get('/tickets', {
          params: {
            q: debouncedQ || undefined,
            status: status || undefined,
            category: category || undefined,
            page,
            pageSize: PAGE_SIZE,
          },
        });

        if (!cancelled) {
          setResult(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(errorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchTickets();

    return () => {
      cancelled = true;
    };
  }, [debouncedQ, status, category, page]);

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setFieldErrors((current) => ({
      ...current,
      [field]: '',
    }));
  }

  function getValidationErrors(err) {
    const details = err.response?.data?.details;

    if (!Array.isArray(details)) return {};

    const errors = {};

    details.forEach((detail) => {
      // Sunucu hatanın ait olduğu alanı `field` adıyla gönderir (ör. "subject").
      if (detail.field) {
        errors[detail.field] = detail.message;
      }
    });

    return errors;
  }

  async function handleCreate(e) {
    e.preventDefault();

    setBusy(true);
    setFieldErrors({});
    setFormError('');

    try {
      if (!selectedCustomer) {
        setFieldErrors({ customerId: 'Lütfen bir müşteri seçin.' });
        return;
      }

      const res = await api.post('/tickets', {
        customerId: selectedCustomer.id,
        subject: form.subject,
        category: form.category,
        description: form.description || undefined,
      });

      const ticket = res.data.data;

      // Oluşturulan biletin detay sayfasına git
      navigate(`/biletler/${ticket.id}`);
    } catch (err) {
      const errors = getValidationErrors(err);

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  function closeForm() {
    setShowForm(false);
    setForm(EMPTY_FORM);
    setSelectedCustomer(null);
    setFieldErrors({});
    setFormError('');
  }

  const tickets = result.data ?? [];
  const total = result.meta?.total ?? 0;

  return (
    <>
      <PageHeader
        title="Ticket Listesi"
        subtitle={`${total} kayıt`}
      >
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowForm((current) => !current)}
          aria-expanded={showForm}
          aria-controls="new-ticket-form"
        >
          {showForm ? 'Formu kapat' : '+ Yeni Bilet'}
        </button>
      </PageHeader>

      {showForm && (
        <div className="mb-4" id="new-ticket-form">
          <Panel title="Yeni Bilet Oluştur" icon="ticket-perforated" color="amber">
            <form onSubmit={handleCreate} noValidate>
              {formError && (
                <div className="alert alert-danger" role="alert">
                  {formError}
                </div>
              )}

              <div className="row g-3">
                <div className="col-md-6">
                  <CustomerPicker
                    value={selectedCustomer}
                    onChange={(customer) => {
                      setSelectedCustomer(customer);
                      setFieldErrors((current) => ({
                        ...current,
                        customerId: '',
                      }));
                    }}
                    label="Müşteri *"
                    invalid={Boolean(fieldErrors.customerId)}
                  />

                  {fieldErrors.customerId && (
                    <div className="text-danger small mt-1" role="alert">
                      {fieldErrors.customerId}
                    </div>
                  )}
                </div>

                <div className="col-md-6">
                  <label htmlFor="ticket-subject" className="form-label">
                    Konu *
                  </label>

                  <input
                    id="ticket-subject"
                    type="text"
                    className={`form-control ${
                      fieldErrors.subject ? 'is-invalid' : ''
                    }`}
                    value={form.subject}
                    onChange={(e) => updateForm('subject', e.target.value)}
                    minLength={3}
                    maxLength={200}
                    required
                  />

                  {fieldErrors.subject && (
                    <div className="invalid-feedback">
                      {fieldErrors.subject}
                    </div>
                  )}
                </div>

                <div className="col-md-6">
                  <label htmlFor="ticket-category" className="form-label">
                    Kategori *
                  </label>

                  <select
                    id="ticket-category"
                    className={`form-select ${
                      fieldErrors.category ? 'is-invalid' : ''
                    }`}
                    value={form.category}
                    onChange={(e) => updateForm('category', e.target.value)}
                    required
                  >
                    {TICKET_CATEGORIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>

                  {fieldErrors.category && (
                    <div className="invalid-feedback">
                      {fieldErrors.category}
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label htmlFor="ticket-description" className="form-label">
                    Açıklama
                  </label>

                  <textarea
                    id="ticket-description"
                    className="form-control"
                    rows={4}
                    value={form.description}
                    onChange={(e) =>
                      updateForm('description', e.target.value)
                    }
                    placeholder="Biletle ilgili açıklama yazabilirsiniz."
                  />
                </div>
              </div>

              <div className="d-flex gap-2 mt-3">
                <button
                  type="submit"
                  className="btn btn-success"
                  disabled={busy}
                >
                  {busy ? 'Oluşturuluyor…' : 'Bilet Oluştur'}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={closeForm}
                  disabled={busy}
                >
                  İptal
                </button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      <Panel title="Bilet listesi" icon="ticket-perforated" color="amber">
        {/* Arama ve filtreler */}
        <div className="row g-3 mb-3">
          <div className="col-lg-4">
            <label htmlFor="ticket-search" className="form-label">
              Bilet ara
            </label>

            <input
              id="ticket-search"
              type="search"
              className="form-control"
              placeholder="Bilet numarası veya konu..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div className="col-md-6 col-lg-4">
            <label htmlFor="ticket-status" className="form-label">
              Durum
            </label>

            <select
              id="ticket-status"
              className="form-select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tüm durumlar</option>

              {TICKET_STATUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-6 col-lg-4">
            <label htmlFor="ticket-category-filter" className="form-label">
              Kategori
            </label>

            <select
              id="ticket-category-filter"
              className="form-select"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tüm kategoriler</option>

              {TICKET_CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadError && (
          <div className="alert alert-danger" role="alert">
            {loadError}
          </div>
        )}

        {loading ? (
          <p className="text-muted" role="status">
            Biletler yükleniyor…
          </p>
        ) : !loadError && tickets.length === 0 ? (
          <p className="text-muted mb-0">
            Aradığınız kriterlere uygun bilet bulunamadı.
          </p>
        ) : (
          !loadError && (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th scope="col">Bilet No</th>
                    <th scope="col">Konu</th>
                    <th scope="col">Müşteri</th>
                    <th scope="col">Durum</th>
                    <th scope="col">Kategori</th>
                    <th scope="col">Atanan</th>
                    <th scope="col">Oluşturulma</th>
                  </tr>
                </thead>

                <tbody>
                  {tickets.map((ticket) => {
                    const ticketStatus = STATUS[ticket.status];

                    return (
                      <tr key={ticket.id}>
                        <td>
                          <Link
                            to={`/biletler/${ticket.id}`}
                            className="fw-semibold text-nowrap"
                          >
                            {ticket.ticket_no}
                          </Link>
                        </td>

                        <td>
                          <Link
                            to={`/biletler/${ticket.id}`}
                            className="text-body text-decoration-none"
                          >
                            {ticket.subject}
                          </Link>
                        </td>

                        <td>
                          <Link
                            to={`/biletler/${ticket.id}`}
                            className="text-body text-decoration-none"
                          >
                            {ticket.customer_name ?? '-'}
                            {ticket.customer_company && (
                              <div className="small text-body-secondary">
                                {ticket.customer_company}
                              </div>
                            )}
                          </Link>
                        </td>

                        <td>
                          {ticketStatus ? (
                            <span className={`chip ${ticketStatus.chip}`}>
                              {ticketStatus.label}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>

                        <td>{CATEGORY[ticket.category] ?? '-'}</td>

                        <td>{ticket.assigned_to_name ?? 'Atanmamış'}</td>

                        <td className="text-nowrap">
                          {formatDateTime(ticket.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {!loading && !loadError && (
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            onChange={setPage}
          />
        )}
      </Panel>
    </>
  );
}
