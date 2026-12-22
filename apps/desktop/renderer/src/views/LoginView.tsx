import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { Api } from '../api/resources';
import type { Session } from '../api/types';
import { Notice, PasswordInput } from '../components';
import { messageOf } from '../state';
import logoImg from '../assets/logo.png';

type Mode = 'signin' | 'setup' | 'email';

/**
 * Sign in with the gym owner's account (the same email and password as the phone app), or reset a forgotten password
 * by a code emailed to the owner. Without the internet the password last used on this computer still works.
 *
 * A development run without the gym's cloud keys has a local administrator account instead, made once on this screen.
 */
export default function LoginView({ api, onSignedIn }: { api: Api; onSignedIn: (s: Session, remember: boolean) => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [ownerSignIn, setOwnerSignIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [restarting, setRestarting] = useState(false);
  // The email-code reset: 'ask' for the owner's email, then 'code' for the code and the new password.
  const [emailStep, setEmailStep] = useState<'ask' | 'code'>('ask');
  const [code, setCode] = useState('');
  const [resetDone, setResetDone] = useState<Session | null>(null);
  // Signed in, but the login could not be saved for the cloud connection.
  const [saveFailed, setSaveFailed] = useState<{ session: Session; error: string } | null>(null);
  // "Keep me signed in on this computer". On by default: this is the owner's own PC. Only the desktop app can keep it.
  const canRemember = typeof window.neofit?.saveSession === 'function';
  const [remember, setRemember] = useState(true);
  const keep = canRemember && remember;

  useEffect(() => {
    api.auth.needsSetup().then(
      (r) => {
        setOwnerSignIn(r.ownerSignIn);
        setMode(r.needsSetup ? 'setup' : 'signin');
      },
      (e: unknown) => {
        setMode('signin');
        setError(messageOf(e));
      },
    );
  }, [api]);

  if (mode === null) return <div className="center">Starting…</div>;

  /** Switches screens. Clears the error, the passwords and the code, and starts the email reset from its first step. */
  const goTo = (next: Mode) => {
    setError(undefined);
    setPassword('');
    setConfirm('');
    setCode('');
    setEmailStep('ask');
    setMode(next);
  };

  /**
   * Opens the app. When the cloud just confirmed an owner login that this computer has not saved for its cloud
   * connection (the first sign-in, or the password changed), it is saved first, which restarts the app. If that fails,
   * the owner is told, because the cloud screens would go on using the old login.
   */
  const finish = async (s: Session) => {
    const save = window.neofit?.saveCloudConfig;
    if (s.saveCloudLogin && save) {
      setBusy(true);
      try {
        // Saving the login first means the owner is still signed in after the restart.
        if (keep) await window.neofit!.saveSession!(s.token);
        const saved = await save({ ownerEmail: email.trim(), ownerPassword: password });
        if (saved.ok) setRestarting(true);
        else setSaveFailed({ session: s, error: saved.error });
      } catch (err) {
        setSaveFailed({ session: s, error: messageOf(err) });
      }
      setBusy(false);
      return;
    }
    onSignedIn(s, keep);
  };

  const sendCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    setBusy(true);
    try {
      await api.auth.requestEmailReset(email);
      setEmailStep('code');
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  };

  const askForNewCode = () => {
    setEmailStep('ask');
    setError(undefined);
  };

  const resetByCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (password !== confirm) return setError('The passwords do not match.');
    setBusy(true);
    try {
      setResetDone(await api.auth.verifyEmailReset(email, code, password, keep));
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (mode === 'setup' && password !== confirm) return setError('The passwords do not match.');
    setBusy(true);
    try {
      if (mode === 'setup') onSignedIn(await api.auth.setup(email, password, keep), keep);
      else await finish(await api.auth.login(email, password, keep));
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  };

  if (restarting) return <RestartingScreen keep={keep} />;
  if (saveFailed) {
    return (
      <CloudNotSavedScreen
        error={saveFailed.error}
        busy={busy}
        onRetry={() => void finish(saveFailed.session)}
        onContinue={() => onSignedIn(saveFailed.session, keep)}
      />
    );
  }
  if (resetDone) return <PasswordChangedScreen email={resetDone.email} busy={busy} onContinue={() => void finish(resetDone)} />;

  if (mode === 'email') {
    const asking = emailStep === 'ask';
    let buttonLabel = asking ? 'Email me a code' : 'Reset password';
    if (busy) buttonLabel = 'Please wait…';
    return (
      <LoginPage>
        <form className="card" onSubmit={asking ? sendCode : resetByCode}>
          <LoginLogo />
          <CardHeading title="Reset your password">
            {asking
              ? 'Enter the gym owner’s email, the one used on the phone app. A code is sent there. This needs the internet.'
              : `If ${email.trim()} is the owner's email, a code is on its way. It may take a minute.`}
          </CardHeading>
          {error && <Notice kind="error">{error}</Notice>}
          {asking ? (
            <label className="field">
              <span>Owner email</span>
              <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </label>
          ) : (
            <>
              <label className="field">
                <span>Code from the email</span>
                {/* Digits only, at most 10. */}
                <input
                  className="input key-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  required
                  autoFocus
                />
              </label>
              <label className="field">
                <span>New password</span>
                <PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
              </label>
              <label className="field">
                <span>Confirm password</span>
                <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
                <span className="hint">At least 8 characters. This also becomes the owner’s password on the phone app.</span>
              </label>
              {canRemember && <KeepSignedIn checked={remember} onChange={setRemember} />}
            </>
          )}
          <button className="btn primary" disabled={busy}>{buttonLabel}</button>
          {emailStep === 'code' && (
            <button type="button" className="link" onClick={askForNewCode}>Send a new code</button>
          )}
          <button type="button" className="link" onClick={() => goTo('signin')}>Back to sign in</button>
        </form>
      </LoginPage>
    );
  }

  const setup = mode === 'setup';
  let subtitle = 'Revenue Collection and Monitoring System';
  if (setup) subtitle = 'This is the only account for this computer. Keep the password safe.';
  else if (ownerSignIn) subtitle = 'Use the gym owner’s account: the same email and password as the phone app.';

  return (
    <LoginPage>
      <form className="card" onSubmit={submit}>
        <LoginLogo />
        <CardHeading title={setup ? 'Create the administrator account' : 'Sign in'}>{subtitle}</CardHeading>
        {error && <Notice kind="error">{error}</Notice>}
        <label className="field">
          <span>{ownerSignIn ? 'Owner email' : 'Email'}</span>
          <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="field">
          <span>Password</span>
          <PasswordInput
            autoComplete={setup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={setup ? 8 : undefined}
            required
          />
        </label>
        {setup && (
          <label className="field">
            <span>Confirm password</span>
            <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            <span className="hint">At least 8 characters.</span>
          </label>
        )}
        {canRemember && <KeepSignedIn checked={remember} onChange={setRemember} />}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : setup ? 'Create account' : 'Sign in'}
        </button>
        {ownerSignIn && (
          <p className="hint">No internet? The password last used on this computer still works.</p>
        )}
        {!setup && ownerSignIn && (
          <button type="button" className="link" onClick={() => goTo('email')}>Forgot password?</button>
        )}
      </form>
    </LoginPage>
  );
}

/** The running version, so it is easy to tell which build is open (and whether an update has arrived). */
function LoginVersion() {
  return <div className="login-version">NeoFit Revenue System · v{window.neofit?.version ?? 'dev'}</div>;
}

/** The page around every sign-in card: the version at the top, then the card. */
function LoginPage({ children }: { children: ReactNode }) {
  return (
    <div className="login">
      <LoginVersion />
      {children}
    </div>
  );
}

function LoginLogo() {
  return <img className="login-logo" src={logoImg} alt="NeoFit Fitness Gym" />;
}

/** A card's title with a short explanation under it. */
function CardHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h1>{title}</h1>
      <p className="hint">{children}</p>
    </div>
  );
}

function KeepSignedIn({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>Keep me signed in on this computer</span>
    </label>
  );
}

/** Shown after the owner's login is saved for the cloud connection, while the desktop app restarts to connect. */
function RestartingScreen({ keep }: { keep: boolean }) {
  return (
    <LoginPage>
      <div className="card">
        <LoginLogo />
        <Notice kind="ok">
          Connected to the cloud. The app is restarting.{keep ? '' : ' Sign in again when it opens.'}
        </Notice>
      </div>
    </LoginPage>
  );
}

/** The owner is signed in, but the login was not saved for the cloud connection: try again, or go on without it. */
function CloudNotSavedScreen({ error, busy, onRetry, onContinue }: { error: string; busy: boolean; onRetry: () => void; onContinue: () => void }) {
  return (
    <LoginPage>
      <div className="card">
        <LoginLogo />
        <CardHeading title="Cloud connection not updated">
          You are signed in, but this computer could not save the login for the cloud connection. Logbook, invites and
          updates from the phone may not work until it is saved. The app tries again at the next sign-in.
        </CardHeading>
        <Notice kind="error">{error}</Notice>
        <button className="btn primary" disabled={busy} onClick={onRetry}>{busy ? 'Please wait…' : 'Try again'}</button>
        <button type="button" className="link" disabled={busy} onClick={onContinue}>Continue without it</button>
      </div>
    </LoginPage>
  );
}

/** After a reset by emailed code: how to sign in next time. */
function PasswordChangedScreen({ email, busy, onContinue }: { email: string; busy: boolean; onContinue: () => void }) {
  return (
    <LoginPage>
      <div className="card">
        <LoginLogo />
        <CardHeading title="Password changed">Next time, sign in on this computer and on the phone app with:</CardHeading>
        <Notice kind="ok">
          Email: <strong>{email}</strong>
          <br />
          Password: the one you just made
        </Notice>
        <button className="btn primary" disabled={busy} onClick={onContinue}>{busy ? 'Please wait…' : 'Continue'}</button>
      </div>
    </LoginPage>
  );
}
