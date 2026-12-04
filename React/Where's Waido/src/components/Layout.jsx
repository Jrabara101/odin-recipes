import { Compass, Map, Trophy } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';

export function Layout() {
  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand-link">
            <span className="brand-emblem" aria-hidden="true">
              <Compass size={20} />
            </span>
            <span className="brand-text">
              <span className="brand-title">Spotter&apos;s Atlas</span>
              <span className="brand-subtitle">Where&apos;s Waldo Photo Tagging</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Primary navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <Map size={16} aria-hidden="true" />
              <span>Scenes</span>
            </NavLink>
            <NavLink
              to="/leaderboard"
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <Trophy size={16} aria-hidden="true" />
              <span>Leaderboards</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <footer className="footer">
        Spotter&apos;s Atlas &middot; Built for The Odin Project (Where&apos;s Waldo Photo Tagging)
        with server-verified timing &amp; normalized click tagging.
      </footer>
    </div>
  );
}
