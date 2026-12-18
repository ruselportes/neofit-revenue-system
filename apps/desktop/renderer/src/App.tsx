import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiClient, ApiError } from './api/ApiClient';
import { Api } from './api/resources';
import type { Session } from './api/types';
import RecoveryKeyDialog from './RecoveryKeyDialog';
import Sidebar from './Sidebar';
import UpdateBanner from './UpdateBanner';
import { AppContext, applyTheme, loadTheme, messageOf, type Theme } from './state';
import DashboardView from './views/DashboardView';
import LoginView from './views/LoginView';
import LogbookView from './views/LogbookView';
import MembersView from './views/MembersView';
import RatesView from './views/RatesView';
import RevenueView from './views/RevenueView';
import StaffView from './views/StaffView';

declare global {
  interface Window {
    /** Provided by the Electron preload script; absent in a plain browser. */
    neofit?: {
      version: string;
      apiUrl?: string;
      onUpdateAvailable?: (cb: (version: string) => void) => void;
      onDownloadProgress?: (cb: (percent: number) => void) => void;
      onUpdateDownloaded?: (cb: (version: string) => void) => void;
      installUpdate?: () => Promise<void>;
      /** True when the installer already has the Supabase project URL and anon key. */
      cloudPreset?: boolean;
      /** "Keep me signed in": the login token, encrypted by Windows, in the app's data folder. */
      saveSession?: (token: string) => Promise<{ ok: boolean }>;
      loadSession?: () => Promise<string | null>;
      clearSession?: () => Promise<{ ok: boolean }>;
      saveCloudConfig?: (config: {
        url?: string;
        anonKey?: string;
        ownerEmail: string;
        ownerPassword: string;
      }) => Promise<{ ok: true } | { ok: false; error: string }>;
      checkCloudLogin?: (config: {
        url?: string;
        anonKey?: string;
        ownerEmail: string;
        ownerPassword: string;
      }) => Promise<{ ok: true } | { ok: false; error: string }>;
    };
  }
}

// The desktop shell tells the app which port the local API chose; a plain browser uses the default.
const API_URL = window.neofit?.apiUrl ?? import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:3001';

export type ViewName = 'dashboard' | 'members' | 'logbook' | 'rates' | 'revenue' | 'staff';
export interface Navigate {
  (view: ViewName, options?: { openForm?: boolean }): void;
}

// Whether the sidebar is collapsed is remembered on this computer.
const SIDEBAR_COLLAPSED_KEY = 'neofit-sidebar-collapsed';

function loadCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
  } catch {
    // ignore: storage can be blocked, and then the choice lasts until the app closes.
  }
}

export default function App() {
  const client = useMemo(() => new ApiClient(API_URL), []);
  const api = useMemo(() => new Api(client), [client]);
  const [session, setSession] = useState<Session | null>(null);
  const [view, setView] = useState<ViewName>('dashboard');
  const [openForm, setOpenForm] = useState(false);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [keyDialog, setKeyDialog] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(loadCollapsed);
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      saveCollapsed(!c);
      return !c;
    });
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  // "Keep me signed in": only the desktop app can keep a login. Until the saved one is checked, "Starting…" shows, so the
  // sign-in page does not flash before the dashboard.
  const canRemember = typeof window.neofit?.saveSession === 'function';
  const [checking, setChecking] = useState(canRemember);

  /** Leaves the app on this screen only (the saved login file is forgotten too). */
  const signOut = useCallback(() => {
    client.setToken(null);
    setSession(null);
    setView('dashboard');
    void window.neofit?.clearSession?.();
  }, [client]);

  /** The Sign out button: also ends every saved login of this person on the server. */
  const signOutNow = useCallback(async () => {
    await api.auth.logout().catch(() => undefined);
    signOut();
  }, [api, signOut]);

  useEffect(() => {
    client.onUnauthorized = signOut;
  }, [client, signOut]);

  useEffect(() => applyTheme(theme), [theme]);

  // Open straight into the app when a saved login is still good. Each launch renews it for another 30 days.
  useEffect(() => {
    if (!canRemember) return;
    let live = true;
    (async () => {
      try {
        const saved = await window.neofit!.loadSession!();
        if (!saved) return;
        client.setToken(saved);
        const renewed = await api.auth.session();
        if (!live) return;
        client.setToken(renewed.token);
        void window.neofit!.saveSession!(renewed.token);
        setSession(renewed);
      } catch (err) {
        client.setToken(null);
        // A refusal means the saved login has ended (signed out, password reset, expired): forget it.
        // Any other failure (the local server was slow) keeps the file, and the admin can still sign in by hand.
        if (err instanceof ApiError && err.status === 401) void window.neofit!.clearSession!();
      } finally {
        if (live) setChecking(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [canRemember, client, api]);

  const signedIn = (s: Session, remember: boolean) => {
    client.setToken(s.token);
    setSession(s);
    if (!canRemember) return;
    // Keep this login on the computer, or forget one kept earlier.
    if (remember) void window.neofit!.saveSession!(s.token);
    else void window.neofit!.clearSession!();
  };

  const navigate: Navigate = (next, options) => {
    setOpenForm(options?.openForm ?? false);
    setView(next);
  };

  if (checking) return <div className="center">Starting…</div>;
  // The update notice shows on the sign-in screen too: a locked-out administrator gets the fix by updating.
  if (!session) {
    return (
      <>
        <LoginView api={api} onSignedIn={signedIn} />
        <UpdateBanner />
      </>
    );
  }

  return (
    <AppContext.Provider value={{ api, email: session.email, signOut: () => void signOutNow() }}>
      <div className="shell">
        <Sidebar
          view={view}
          session={session}
          theme={theme}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          onNavigate={navigate}
          onToggleTheme={toggleTheme}
          onRecoveryKey={() => setKeyDialog(true)}
          onSignOut={() => void signOutNow()}
        />
        <main className="main">
          {view === 'dashboard' && <DashboardView navigate={navigate} />}
          {view === 'members' && <MembersView autoOpenForm={openForm} />}
          {view === 'logbook' && <LogbookView />}
          {view === 'revenue' && <RevenueView />}
          {view === 'rates' && <RatesView />}
          {view === 'staff' && <StaffView />}
        </main>
        <UpdateBanner />
        {keyDialog && (
          <RecoveryKeyDialog
            api={api}
            onClose={() => setKeyDialog(false)}
            onIssued={() => setSession((s) => (s ? { ...s, hasRecoveryKey: true } : s))}
          />
        )}
      </div>
    </AppContext.Provider>
  );
}

export { messageOf };
