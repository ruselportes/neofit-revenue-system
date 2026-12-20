import type { ReactNode } from 'react';
import type { ViewName } from './App';
import type { Session } from './api/types';
import type { Theme } from './state';
import { icons } from './icons';
import logoImg from './assets/logo.png';

// Same icons and order as the NeoFit Admin desktop app.
const NAV: Array<{ view: ViewName; label: string; icon: ReactNode }> = [
  { view: 'dashboard', label: 'Dashboard', icon: icons.dashboard },
  { view: 'members', label: 'Members', icon: icons.members },
  { view: 'rates', label: 'Rates', icon: icons.rates },
  { view: 'revenue', label: 'Revenue', icon: icons.revenue },
  { view: 'logbook', label: 'Logbook', icon: icons.logbook },
  { view: 'staff', label: 'Staff', icon: icons.staff },
];

interface SidebarProps {
  view: ViewName;
  session: Session;
  theme: Theme;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate: (view: ViewName) => void;
  onToggleTheme: () => void;
  onRecoveryKey: () => void;
  onSignOut: () => void;
}

/**
 * The menu on the left: the logo (click it to collapse or expand the menu), one button per view, then the theme,
 * recovery key and sign out buttons. When collapsed only the icons show, so the names move to the tooltips.
 */
export default function Sidebar({ view, session, theme, collapsed, onToggleCollapsed, onNavigate, onToggleTheme, onRecoveryKey, onSignOut }: SidebarProps) {
  // The theme button names the mode it switches to.
  const themeLabel = theme === 'dark' ? 'Light Mode' : 'Dark Mode';

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-head">
        <button className="brand" onClick={onToggleCollapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-label="Toggle sidebar">
          <img src={logoImg} alt="NeoFit Fitness Gym" />
        </button>
      </div>
      <nav className="nav" aria-label="Main">
        {NAV.map((n) => (
          <button
            key={n.view}
            aria-current={view === n.view ? 'page' : undefined}
            onClick={() => onNavigate(n.view)}
            title={collapsed ? n.label : undefined}
          >
            <span className="nav-icon">{n.icon}</span>
            <span className="nav-label">{n.label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button className="foot-btn" onClick={onToggleTheme} aria-pressed={theme === 'dark'} title={collapsed ? themeLabel : undefined}>
          <span className="nav-icon">{theme === 'dark' ? icons.sun : icons.moon}</span>
          <span className="nav-label">{themeLabel}</span>
        </button>
        <button
          className={`foot-btn ${session.hasRecoveryKey ? '' : 'attention'}`}
          onClick={onRecoveryKey}
          title={session.hasRecoveryKey ? 'Make a new recovery key' : 'No recovery key yet: make one so a forgotten password can be reset'}
        >
          <span className="nav-icon">{icons.recoveryKey}</span>
          <span className="nav-label">{session.hasRecoveryKey ? 'Recovery key' : 'Set recovery key'}</span>
        </button>
        <button className="foot-btn" onClick={onSignOut} title={collapsed ? `Sign out (${session.email})` : session.email}>
          <span className="nav-icon">{icons.signOut}</span>
          <span className="nav-label">Sign out</span>
        </button>
        <div className="foot-note">v{window.neofit?.version ?? '1.0.0'}</div>
      </div>
    </aside>
  );
}
