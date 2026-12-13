import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { buildNotifications, globalSearch } from '../lib/insights';
import { roleLabel } from '../lib/format';
import { useStore } from '../store';
import { Icon, type IconName } from './Icons';
import { Avatar } from './ui';

const NAV: Array<{ to: string; label: string; icon: IconName; end?: boolean; owner?: boolean }> = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/pesanan', label: 'Pesanan', icon: 'orders' },
  { to: '/pelanggan', label: 'Pelanggan', icon: 'customers' },
  { to: '/produk', label: 'Produk & Layanan', icon: 'products' },
  { to: '/keuangan', label: 'Keuangan', icon: 'finance', owner: true },
  { to: '/laporan', label: 'Laporan', icon: 'reports', owner: true },
  { to: '/pengaturan', label: 'Pengaturan', icon: 'settings' },
];

export function Shell() {
  const { db, user, logout, markNotificationRead, markAllNotificationsRead } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState<'search' | 'notif' | 'user' | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const isOwner = user?.role === 'owner';

  const notifications = useMemo(() => buildNotifications(db), [db]);
  const unread = notifications.filter((item) => !db.readNotificationIds.includes(item.id));
  const results = useMemo(() => globalSearch(db, query), [db, query]);

  useEffect(() => {
    setPanel(null);
    setNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (event.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        event.preventDefault();
        searchRef.current?.focus();
        setPanel('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!user) return null;

  return (
    <div className={`shell ${navCollapsed ? 'sidebar-collapsed' : ''}`}>
      {navOpen ? <button className="scrim" aria-label="Tutup menu" onClick={() => setNavOpen(false)} /> : null}
      <aside className={`sidebar ${navOpen ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <Icon name="sewingMachine" size={22} />
          </span>
          <div>
            <strong>TailorPro</strong>
            <small>{db.store.name}</small>
          </div>
        </div>
        <p className="nav-label">Menu utama</p>
        <nav>
          {NAV.filter((item) => !item.owner || isOwner).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
              {item.owner && !isOwner ? <em>Owner</em> : null}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-business">
          <div className="sidebar-business-copy">
            <strong>{db.store.name}</strong>
            <small>{db.store.tagline || 'Jahitan Rapi, Nyaman di Hati'}</small>
          </div>
          <Icon name="sewingMachine" size={38} />
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => {
              if (window.matchMedia('(max-width: 860px)').matches) setNavOpen(true);
              else setNavCollapsed((collapsed) => !collapsed);
            }}
            aria-label="Buka atau ciutkan menu"
          >
            <Icon name="menu" />
          </button>
          <div className={`search ${panel === 'search' ? 'open' : ''}`}>
            <Icon name="search" size={18} />
            <input
              ref={searchRef}
              value={query}
              placeholder="Cari pesanan, pelanggan, atau produk..."
              aria-label="Pencarian global"
              onChange={(event) => {
                setQuery(event.target.value);
                setPanel('search');
              }}
              onFocus={() => setPanel('search')}
            />
            {panel === 'search' && query.trim() ? (
              <div className="dropdown search-results">
                {results.length === 0 ? (
                  <p className="muted pad">Tidak ada hasil untuk “{query.trim()}”.</p>
                ) : (
                  results.map((hit) => (
                    <button
                      key={`${hit.type}-${hit.id}`}
                      type="button"
                      className="result"
                      onClick={() => {
                        setQuery('');
                        setPanel(null);
                        navigate(hit.href);
                      }}
                    >
                      <small>{hit.type}</small>
                      <strong>{hit.title}</strong>
                      <span>{hit.subtitle}</span>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>
          <div className="top-actions">
            <div className="pop">
              <button
                type="button"
                className="icon-btn"
                aria-label="Notifikasi"
                onClick={() => setPanel(panel === 'notif' ? null : 'notif')}
              >
                <Icon name="bell" />
                {unread.length > 0 ? <i className="count">{unread.length}</i> : null}
              </button>
              {panel === 'notif' ? (
                <div className="dropdown notif-list">
                  <header>
                    <strong>Notifikasi</strong>
                    {unread.length > 0 ? (
                      <button type="button" className="text-btn" onClick={() => markAllNotificationsRead(unread.map((item) => item.id))}>
                        Tandai dibaca
                      </button>
                    ) : null}
                  </header>
                  {notifications.length === 0 ? (
                    <p className="muted pad">Tidak ada pemberitahuan baru.</p>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`notif ${db.readNotificationIds.includes(item.id) ? 'read' : ''}`}
                        onClick={() => {
                          markNotificationRead(item.id);
                          setPanel(null);
                          navigate(item.href);
                        }}
                      >
                        <span className={`dot ${item.tone}`} />
                        <span>
                          <strong>{item.title}</strong>
                          <small>{item.body}</small>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>
            <div className="pop">
              <button type="button" className="user-chip" onClick={() => setPanel(panel === 'user' ? null : 'user')}>
                <Avatar name={user.name} src={user.avatar} size={36} />
                <span>
                  <strong>{user.name}</strong>
                  <small>{roleLabel(user.role)}</small>
                </span>
              </button>
              {panel === 'user' ? (
                <div className="dropdown user-menu">
                  <button type="button" onClick={() => navigate('/pengaturan')}>
                    <Icon name="user" size={16} /> Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate('/login');
                    }}
                  >
                    <Icon name="logout" size={16} /> Keluar
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
