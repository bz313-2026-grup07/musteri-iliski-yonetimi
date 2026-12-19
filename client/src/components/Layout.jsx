import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../auth/useAuth';
import { APP_NAME, COMPANY_NAME, MENU } from '../config';
import { ROLE_LABELS } from '../constants';
import { NOTIFICATIONS_CHANGED } from '../notifications';

// Zildeki sayı her sayfa geçişinde ve bir bildirim kapatıldığında yenilenir.
function useNotificationCount() {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = () => api.get('/notifications/count')
      .then((res) => { if (!cancelled) setCount(res.data.data.total); })
      .catch(() => {});
    load();
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => {
      cancelled = true;
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
    };
  }, [pathname]);

  return count;
}

export default function Layout() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const notificationCount = useNotificationCount();

  const groups = MENU
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || hasRole(...i.roles)) }))
    .filter((g) => g.items.length > 0);

  function toggleMenu() {
    if (window.matchMedia('(max-width: 991.98px)').matches) setMobileOpen((o) => !o);
    else setCollapsed((c) => !c);
  }

  function closeMenuOnLinkClick(event) {
    if (event.target.closest('a')) setMobileOpen(false);
  }

  function onSearch(e) {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/musteriler?q=${encodeURIComponent(q)}` : '/musteriler');
    setSearch('');
  }

  const initials = user.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('');

  return (
    <div className={`app${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-menu-open' : ''}`}>
      <a href="#main" className="visually-hidden-focusable skip-link">İçeriğe geç</a>

      <aside className="sidebar" aria-label="Ana menü">
        <NavLink to="/" className="brand" aria-label={`${APP_NAME} ana sayfa`}>
          <span className="brand-mark" aria-hidden="true">P</span>
          <span className="brand-name">{APP_NAME}</span>
        </NavLink>

        <nav className="menu" onClick={closeMenuOnLinkClick}>
          {groups.map((g) => (
            <div className="menu-group" key={g.group}>
              <h2 className="menu-group-title">{g.group}</h2>
              <ul>
                {g.items.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.end} className="menu-link" title={item.title ?? item.label}>
                      <i className={`bi bi-${item.icon} tone-${item.tone}`} aria-hidden="true" />
                      <span className="menu-label">{item.label}</span>
                      {item.soon && <span className="menu-soon">yakında</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">{COMPANY_NAME}</div>
      </aside>

      {mobileOpen && <div className="backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />}

      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn" onClick={toggleMenu} aria-label="Menüyü aç veya kapat">
            <i className="bi bi-list" aria-hidden="true" />
          </button>

          <form className="topbar-search" role="search" onSubmit={onSearch}>
            <i className="bi bi-search" aria-hidden="true" />
            <label htmlFor="global-search" className="visually-hidden">Müşteri ara</label>
            <input id="global-search" type="search" placeholder="Müşteri ara: ad, firma, telefon…"
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>

          <div className="topbar-end">
            <NavLink to="/bildirimler" className="icon-btn" title="Bildirimler">
              <i className="bi bi-bell" aria-hidden="true" />
              <span className="visually-hidden">
                Bildirimler{notificationCount > 0 ? `, ${notificationCount} bekleyen` : ''}
              </span>
              {notificationCount > 0 && (
                <span className="bell-badge" aria-hidden="true">{notificationCount > 99 ? '99+' : notificationCount}</span>
              )}
            </NavLink>

            <div className="dropdown">
              <button type="button" className="user-btn" data-bs-toggle="dropdown" aria-expanded="false">
                <span className="avatar" aria-hidden="true">{initials}</span>
                <span className="user-meta">
                  <span className="user-name">{user.fullName}</span>
                  <span className="user-role">{ROLE_LABELS[user.role]}</span>
                </span>
                <i className="bi bi-chevron-down small" aria-hidden="true" />
              </button>
              <ul className="dropdown-menu dropdown-menu-end">
                <li><span className="dropdown-item-text small text-body-secondary">{user.email}</span></li>
                <li><hr className="dropdown-divider" /></li>
                <li>
                  <button type="button" className="dropdown-item" onClick={logout}>
                    <i className="bi bi-box-arrow-right me-2" aria-hidden="true" />Çıkış yap
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </header>

        <main id="main" className="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
