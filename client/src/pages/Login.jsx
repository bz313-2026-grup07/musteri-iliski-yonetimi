import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { errorMessage } from '../api/client';
import { APP_NAME, COMPANY_NAME } from '../config';
import prasoftLogo from '../assets/prasoft-logo.png';

const FEATURES = [
  { icon: 'person-vcard', title: 'Müşteri kartı', text: 'Görüşmeler, teklifler, biletler ve çağrılar tek zaman çizelgesinde.' },
  { icon: 'bell', title: 'Takip hatırlatmaları', text: 'Geri dönüş tarihi gelen müşteriler bildirimlere düşer.' },
  { icon: 'activity', title: 'Günün analizi', text: 'Çağrı yoğunluğu ve açık talepler aynı panelde.' },
];

// Yalnızca geliştirme ortamında gösterilen deneme hesapları
const DEMO_ACCOUNTS = [
  { label: 'Yönetim', email: 'yonetim@pracrm.test' },
  { label: 'Satış', email: 'satis1@pracrm.test' },
  { label: 'Teknik', email: 'teknik@pracrm.test' },
];
const DEMO_PASSWORD = 'Parola123!';

export default function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from?.pathname || '/'} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(account) {
    setEmail(account.email);
    setPassword(DEMO_PASSWORD);
    setError('');
  }

  return (
    <div className="login">
      <aside className="login-side">
        <div className="login-brand">
          <span className="login-logo-box"><img src={prasoftLogo} alt={COMPANY_NAME} className="login-logo" /></span>
          <span className="login-app">
            <span className="brand-name">{APP_NAME}</span>
            <span className="login-app-sub">Müşteri ilişkileri yönetimi</span>
          </span>
        </div>

        <div className="login-pitch">
          <h1>Müşteriyle ilgili her şey, tek ekranda.</h1>
          <p>Satış, teknik destek ve yönetim aynı müşteri kaydı üzerinde çalışır; hiçbir görüşme ya da talep gözden kaçmaz.</p>

          <ul className="login-features">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <span className="login-feature-icon" aria-hidden="true"><i className={`bi bi-${f.icon}`} /></span>
                <span>
                  <strong>{f.title}</strong>
                  <span>{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <small className="login-company">{COMPANY_NAME}</small>
      </aside>

      <main className="login-form-wrap">
        <div className="login-card">
          <div className="login-brand login-brand-mobile">
            <img src={prasoftLogo} alt={COMPANY_NAME} className="login-logo" />
            <span className="login-app">
              <span className="brand-name">{APP_NAME}</span>
              <span className="login-app-sub">Müşteri ilişkileri yönetimi</span>
            </span>
          </div>

          <form className="login-form" onSubmit={onSubmit} noValidate>
            <h2 className="login-title">Tekrar hoş geldiniz</h2>
            <p className="login-subtitle">Şirket e-posta adresinizle giriş yapın.</p>

            {error && (
              <div className="alert alert-danger d-flex align-items-center gap-2 py-2" role="alert">
                <i className="bi bi-exclamation-circle" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="mb-3">
              <label htmlFor="email" className="form-label">E-posta</label>
              <div className="login-field">
                <i className="bi bi-envelope" aria-hidden="true" />
                <input id="email" type="email" className="form-control form-control-lg" autoComplete="username" autoFocus required
                  value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>
            <div className="mb-4">
              <label htmlFor="password" className="form-label">Parola</label>
              <div className="login-field">
                <i className="bi bi-lock" aria-hidden="true" />
                <input id="password" type={showPassword ? 'text' : 'password'} className="form-control form-control-lg"
                  autoComplete="current-password" required
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="login-toggle" onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Parolayı gizle' : 'Parolayı göster'} aria-pressed={showPassword}>
                  <i className={`bi bi-${showPassword ? 'eye-slash' : 'eye'}`} aria-hidden="true" />
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg w-100 login-submit" disabled={busy}>
              {busy ? (
                <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Giriş yapılıyor…</>
              ) : (
                <>Giriş yap <i className="bi bi-arrow-right ms-1" aria-hidden="true" /></>
              )}
            </button>

            {import.meta.env.DEV && (
              <div className="login-demo">
                <span>Deneme hesabıyla doldur</span>
                <div className="login-demo-buttons">
                  {DEMO_ACCOUNTS.map((a) => (
                    <button key={a.label} type="button" className="btn btn-sm btn-outline-secondary" onClick={() => fillDemo(a)}>
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
