import { Link, useLocation } from 'react-router-dom';
import { 
  Home, 
  History, 
  Settings, 
  LayoutGrid, 
  LogOut,
  Video,
  FileText,
  ScanFace
} from 'lucide-react';

export default function MainLayout({ children }) {
  const location = useLocation();

  const navItems = [
    { icon: <Home size={22} />, path: '/', label: 'Live Meeting' },
    { icon: <History size={22} />, path: '/history', label: 'Past Meetings' },
    { icon: <FileText size={22} />, path: '/report', label: 'Reports', disabled: true },
    { icon: <ScanFace size={22} />, path: '/settings', label: 'Face Registry' },
  ];

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <div className="brand-logo">
             <div className="logo-inner" />
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.disabled ? '#' : item.path}
              className={`nav-item ${location.pathname === item.path ? 'active' : ''} ${item.disabled ? 'disabled' : ''}`}
              title={item.label}
            >
              <div className="nav-icon">{item.icon}</div>
              {location.pathname === item.path && <div className="active-indicator" />}
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="nav-item logout" title="Sign Out">
            <LogOut size={22} />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="app-main">
        {children}
      </main>

      <style>{`
        .app-layout {
          display: flex;
          height: 100vh;
          width: 100vw;
          overflow: hidden;
          background: var(--bg-primary);
        }

        /* ─── Sidebar ────────────────── */
        .app-sidebar {
          width: 80px;
          background: var(--bg-secondary);
          border-right: 1px solid var(--border-color);
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 0;
          z-index: 100;
          box-shadow: 4px 0 24px rgba(0, 0, 0, 0.02);
        }

        .sidebar-brand {
          margin-bottom: 40px;
        }

        .brand-logo {
          width: 40px;
          height: 40px;
          background: var(--gradient-primary);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 8px;
        }

        .logo-inner {
            width: 100%;
            height: 100%;
            border: 2px solid white;
            border-radius: 6px;
        }

        .sidebar-nav {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .nav-item {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          color: var(--text-muted);
          text-decoration: none;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
        }

        .nav-item:hover:not(.disabled) {
          background: #f8fafc;
          color: var(--accent-primary);
          transform: translateY(-1px);
        }

        .nav-item.active {
          background: rgba(45, 102, 246, 0.08);
          color: var(--accent-primary);
        }

        .nav-item.disabled {
            opacity: 0.3;
            cursor: not-allowed;
        }

        .active-indicator {
          position: absolute;
          left: -16px;
          width: 4px;
          height: 20px;
          background: var(--accent-primary);
          border-radius: 0 4px 4px 0;
          box-shadow: 0 0 12px rgba(45, 102, 246, 0.4);
        }

        .sidebar-footer {
          margin-top: auto;
        }

        .logout:hover {
          color: var(--accent-red);
          background: rgba(239, 68, 68, 0.08);
        }

        /* ─── Main Content ─────────────── */
        .app-main {
          flex: 1;
          overflow-y: auto;
          position: relative;
        }

        /* ─── Responsive ────────────────── */
        @media (max-width: 768px) {
          .app-sidebar {
            width: 60px;
          }
          .nav-item {
            width: 40px;
            height: 40px;
          }
        }
      `}</style>
    </div>
  );
}
