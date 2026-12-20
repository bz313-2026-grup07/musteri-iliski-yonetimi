import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import { fieldErrors as readFieldErrors } from '../utils/fieldErrors';
import { useAuth } from '../auth/useAuth';
import { ROLES, ROLE_LABELS } from '../constants';
import PageHeader from '../components/PageHeader';
import Panel from '../components/Panel';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  password: '',
  role: ROLES.SALES,
  extension: '',
};

// Boş bırakılan dahili numara sunucuya null olarak gider (numara yok).
const extensionValue = (text) => (text.trim() === '' ? null : text.trim());

export default function Users() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await api.get('/users');
      setUsers(res.data.data);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: '' }));
  }

  async function createUser(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFieldErrors({});
    setNotice('');

    try {
      await api.post('/users', { ...form, extension: extensionValue(form.extension) });
      setForm(EMPTY_FORM);
      setShowForm(false);
      setNotice('Kullanıcı başarıyla oluşturuldu.');
      await loadUsers();
    } catch (err) {
      const nextErrors = readFieldErrors(err);
      setFieldErrors(nextErrors);
      if (Object.keys(nextErrors).length === 0) setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function updateUser(id, changes) {
    setUpdatingId(id);
    setError('');
    setNotice('');

    try {
      const res = await api.patch(`/users/${id}`, changes);
      setUsers((current) =>
        current.map((item) => item.id === id ? res.data.data : item),
      );
      setNotice('Kullanıcı bilgileri güncellendi.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  }

  function changeRole(target, role) {
    if (target.id === user.id && role !== ROLES.ADMIN) {
      setNotice('Kendi yönetim rolünüzü değiştiremezsiniz.');
      return;
    }
    updateUser(target.id, { role });
  }

  function changeExtension(target, text) {
    const extension = extensionValue(text);
    if (extension === (target.extension ?? null)) return;
    updateUser(target.id, { extension });
  }

  function toggleActive(target) {
    if (target.id === user.id) {
      setNotice('Kendi hesabınızı pasifleştiremezsiniz.');
      return;
    }
    updateUser(target.id, { isActive: !target.is_active });
  }

  const activeCount = users.filter((item) => item.is_active).length;

  return (
    <>
      <PageHeader
        title="Kullanıcı Yönetimi"
        subtitle={loading ? 'Yükleniyor…' : `${users.length} kullanıcı · ${activeCount} aktif`}
      >
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setShowForm((value) => !value);
            setFieldErrors({});
            setError('');
          }}
          aria-expanded={showForm}
        >
          <i className={`bi bi-${showForm ? 'x-lg' : 'person-plus'} me-1`} aria-hidden="true" />
          {showForm ? 'Formu kapat' : 'Yeni kullanıcı'}
        </button>
      </PageHeader>

      {notice && (
        <div className="alert alert-info" role="status">{notice}</div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">{error}</div>
      )}

      {showForm && (
        <Panel title="Yeni kullanıcı oluştur" icon="person-plus" color="blue">
          <form onSubmit={createUser} noValidate>
            <div className="row g-3">
              <div className="col-md-6">
                <label htmlFor="user-full-name" className="form-label">Ad soyad *</label>
                <input
                  id="user-full-name"
                  className={`form-control ${fieldErrors.fullName ? 'is-invalid' : ''}`}
                  value={form.fullName}
                  onChange={(e) => setField('fullName', e.target.value)}
                  required
                />
                {fieldErrors.fullName && <div className="invalid-feedback">{fieldErrors.fullName}</div>}
              </div>

              <div className="col-md-6">
                <label htmlFor="user-email" className="form-label">E-posta *</label>
                <input
                  id="user-email"
                  type="email"
                  className={`form-control ${fieldErrors.email ? 'is-invalid' : ''}`}
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  required
                />
                {fieldErrors.email && <div className="invalid-feedback">{fieldErrors.email}</div>}
              </div>

              <div className="col-md-6">
                <label htmlFor="user-password" className="form-label">Parola *</label>
                <input
                  id="user-password"
                  type="password"
                  className={`form-control ${fieldErrors.password ? 'is-invalid' : ''}`}
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  minLength={8}
                  required
                />
                <div className="form-text">En az 8 karakter olmalıdır.</div>
                {fieldErrors.password && <div className="invalid-feedback">{fieldErrors.password}</div>}
              </div>

              <div className="col-md-6">
                <label htmlFor="user-role" className="form-label">Rol *</label>
                <select
                  id="user-role"
                  className={`form-select ${fieldErrors.role ? 'is-invalid' : ''}`}
                  value={form.role}
                  onChange={(e) => setField('role', e.target.value)}
                >
                  {Object.values(ROLES).map((role) => (
                    <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                  ))}
                </select>
                {fieldErrors.role && <div className="invalid-feedback">{fieldErrors.role}</div>}
              </div>

              <div className="col-md-6">
                <label htmlFor="user-extension" className="form-label">Dahili no</label>
                <input
                  id="user-extension"
                  inputMode="numeric"
                  className={`form-control ${fieldErrors.extension ? 'is-invalid' : ''}`}
                  value={form.extension}
                  onChange={(e) => setField('extension', e.target.value)}
                  aria-describedby="user-extension-help"
                />
                <div id="user-extension-help" className="form-text">
                  Santraldeki dahili numara (2-6 rakam). Çağrı aktarımında temsilci bu numarayla eşleştirilir.
                </div>
                {fieldErrors.extension && <div className="invalid-feedback">{fieldErrors.extension}</div>}
              </div>
            </div>

            <button type="submit" className="btn btn-success mt-3" disabled={saving}>
              {saving ? 'Kaydediliyor…' : 'Kullanıcı oluştur'}
            </button>
          </form>
        </Panel>
      )}

      <Panel title="Kullanıcı listesi" icon="people" flush>
        {loading ? (
          <p className="p-3 text-muted mb-0">Kullanıcılar yükleniyor…</p>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <caption className="visually-hidden">Sistemde kayıtlı kullanıcılar</caption>
                <thead>
                  <tr>
                    <th scope="col">Ad soyad</th>
                    <th scope="col">E-posta</th>
                    <th scope="col">Rol</th>
                    <th scope="col">Dahili no</th>
                    <th scope="col">Durum</th>
                    <th scope="col">İşlemler</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((item) => {
                    const isSelf = item.id === user.id;
                    const busy = updatingId === item.id;

                    return (
                      <tr key={item.id}>
                        <td>
                          <span className="fw-medium">{item.full_name}</span>
                          {isSelf && <span className="badge text-bg-light ms-2">Siz</span>}
                        </td>
                        <td>{item.email}</td>
                        <td>
                          <select
                            className="form-select form-select-sm"
                            style={{ minWidth: 120 }}
                            value={item.role}
                            disabled={busy || isSelf}
                            aria-label={`${item.full_name} rolü`}
                            onChange={(e) => changeRole(item, e.target.value)}
                          >
                            {Object.values(ROLES).map((role) => (
                              <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            key={item.extension ?? ''}
                            className="form-control form-control-sm"
                            style={{ width: 90 }}
                            inputMode="numeric"
                            defaultValue={item.extension ?? ''}
                            disabled={busy}
                            aria-label={`${item.full_name} dahili numarası`}
                            onBlur={(e) => changeExtension(item, e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                          />
                        </td>
                        <td>
                          <span className={`badge ${item.is_active ? 'text-bg-success' : 'text-bg-secondary'}`}>
                            {item.is_active ? 'Aktif' : 'Pasif'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn btn-sm ${item.is_active ? 'btn-outline-danger' : 'btn-outline-success'}`}
                            disabled={busy || isSelf}
                            onClick={() => toggleActive(item)}
                          >
                            {busy ? 'İşleniyor…' : item.is_active ? 'Pasifleştir' : 'Aktifleştir'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {users.length === 0 && (
              <div className="empty">Henüz kayıtlı kullanıcı bulunmuyor.</div>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
