import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { Api } from '../api/resources';
import type { Session, SessionWithKey } from '../api/types';
import { Notice, PasswordInput, RecoveryKeyPanel } from '../components';
import { messageOf } from '../state';
import logoImg from '../assets/logo.png';

type Mode = 'signin' | 'setup' | 'forgot' | 'email';

/** The heading, the line under it and the button of the main form. Any other mode uses the sign-in text. */
const FORM_TEXT = {
  signin: {
    title: 'Sign in',
    subtitle: 'Revenue Collection and Monitoring System',
    button: 'Sign in',
  },
  setup: {
    title: 'Create the administrator account',
    subtitle: 'This is the only account for this computer. Keep the password safe.',
    button: 'Create account',
  },
  forgot: {
    title: 'Reset your password',
    subtitle: 'Enter the recovery key you saved when the account was created.',
    button: 'Reset password',
  },
};

/**
 * Sign in, create the administrator account the first time, or reset a forgotten password: by a code emailed to the gym
 * owner (needs the internet), or with the recovery key (works offline).
 */
export default function LoginView({ api, onSignedIn }: { api: Api; onSignedIn: (s: Session, remember: boolean) => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [issued, setIssued] = useState<SessionWithKey | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // First-run setup can also take the owner's login for the cloud (optional). It is checked before the account is made
  // and saved after the recovery key is kept, because saving restarts the app.
  const [cloudEmail, setCloudEmail] = useState('');
  const [cloudPassword, setCloudPassword] = useState('');
  const [pendingCloud, setPendingCloud] = useState<{ ownerEmail: string; ownerPassword: string } | null>(null);
  const [restarting, setRestarting] = useState(false);
  // The email-code reset: 'ask' for the owner's email, then 'code' for the code and the new password.
  const [emailStep, setEmailStep] = useState<'ask' | 'code'>('ask');
  const [code, setCode] = useState('');
  const [resetDone, setResetDone] = useState<Session | null>(null);
  const canConnect = typeof window.neofit?.checkCloudLogin === 'function' && typeof window.neofit?.saveCloudConfig === 'function';
  // "Keep me signed in on this computer". On by default: this is the owner's own PC. Only the desktop app can keep it.
  const canRemember = typeof window.neofit?.saveSession === 'function';
  const [remember, setRemember] = useState(true);
  const keep = canRemember && remember;

  useEffect(() => {
    api.auth.needsSetup().then(
      (r) => setMode(r.needsSetup ? 'setup' : 'signin'),
      (e: unknown) => {
        setMode('signin');
        setError(messageOf(e));
      },
    );
  }, [api]);

  if (mode === null) return <div className="center">Starting…</div>;

  // Setup and a reset with the recovery key both choose a new password, typed twice.
  const choosesPassword = mode === 'setup' || mode === 'forgot';

  /**
   * Switches screens. Clears the error, the passwords and the code, and starts the email reset from its first step.
   * The email, the recovery key and "keep me signed in" stay as they were.
   */
  const goTo = (next: Mode) => {
    setError(undefined);
    setPassword('');
    setConfirm('');
    setCode('');
    setEmailStep('ask');
    setMode(next);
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

  /** Setup and a reset with the recovery key both end with a new recovery key, which must be saved before the app opens. */
  const createAccountOrReset = async (wantsCloud: boolean) => {
    if (wantsCloud) {
      const cloudLogin = { ownerEmail: cloudEmail.trim(), ownerPassword: cloudPassword };
      // Prove the owner login works before anything is created, so a typo does not leave a half-finished setup.
      const check = await window.neofit!.checkCloudLogin!(cloudLogin);
      if (!check.ok) return setError(check.error);
      setPendingCloud(cloudLogin);
    }
    const result = await (mode === 'setup' ? api.auth.setup(email, password, keep) : api.auth.resetPassword(email, recoveryKey, password, keep));
    setIssued(result);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (choosesPassword && password !== confirm) return setError('The passwords do not match.');
    // The cloud login is optional: both boxes left empty means "not now".
    const wantsCloud = mode === 'setup' && canConnect && (cloudEmail.trim() !== '' || cloudPassword !== '');
    if (wantsCloud && (!cloudEmail.trim() || !cloudPassword)) return setError('Enter both the owner email and the owner password, or leave both empty.');
    setBusy(true);
    try {
      if (mode === 'signin') onSignedIn(await api.auth.login(email, password, keep), keep);
      else await createAccountOrReset(wantsCloud);
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  };

  // After the recovery key is saved: connect to the cloud if the owner's login was given (this restarts the app), else open the app.
  const finishSetup = async () => {
    if (!issued) return;
    if (pendingCloud) {
      // Connecting restarts the app. Saving the login first means the admin is still signed in after the restart.
      if (keep) await window.neofit!.saveSession!(issued.token);
      const saved = await window.neofit!.saveCloudConfig!(pendingCloud);
      if (saved.ok) return setRestarting(true);
    }
    onSignedIn(issued, keep);
  };

  if (restarting) return <RestartingScreen keep={keep} />;
  if (resetDone) return <PasswordChangedScreen email={resetDone.email} onContinue={() => onSignedIn(resetDone, keep)} />;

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
                <span className="hint">At least 8 characters.</span>
              </label>
              {canRemember && <KeepSignedIn checked={remember} onChange={setRemember} />}
            </>
          )}
          <button className="btn primary" disabled={busy}>{buttonLabel}</button>
          {emailStep === 'code' && (
            <button type="button" className="link" onClick={askForNewCode}>Send a new code</button>
          )}
          <button type="button" className="link" onClick={() => goTo('forgot')}>Use the recovery key instead</button>
          <button type="button" className="link" onClick={() => goTo('signin')}>Back to sign in</button>
        </form>
      </LoginPage>
    );
  }

  // A new recovery key was issued (first setup or a reset): show it before anything else.
  if (issued) return <SaveKeyScreen recoveryKey={issued.recoveryKey} onDone={() => void finishSetup()} />;

  const text = mode === 'setup' || mode === 'forgot' ? FORM_TEXT[mode] : FORM_TEXT.signin;

  return (
    <LoginPage>
      <form className="card" onSubmit={submit}>
        <LoginLogo />
        <CardHeading title={text.title}>{text.subtitle}</CardHeading>
        {error && <Notice kind="error">{error}</Notice>}
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        {mode === 'forgot' && (
          <label className="field">
            <span>Recovery key</span>
            <input
              className="input key-input"
              value={recoveryKey}
              onChange={(e) => setRecoveryKey(e.target.value)}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
              autoComplete="off"
              spellCheck={false}
              required
            />
          </label>
        )}
        <label className="field">
          <span>{mode === 'forgot' ? 'New password' : 'Password'}</span>
          <PasswordInput
            autoComplete={choosesPassword ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={choosesPassword ? 8 : undefined}
            required
          />
        </label>
        {choosesPassword && (
          <label className="field">
            <span>Confirm password</span>
            <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            <span className="hint">At least 8 characters.</span>
          </label>
        )}
        {mode === 'setup' && canConnect && (
          <CloudLoginFields email={cloudEmail} password={cloudPassword} onEmail={setCloudEmail} onPassword={setCloudPassword} />
        )}
        {canRemember && <KeepSignedIn checked={remember} onChange={setRemember} />}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : text.button}
        </button>
        {mode === 'signin' && (
          <button type="button" className="link" onClick={() => goTo('email')}>Forgot password?</button>
        )}
        {mode === 'forgot' && (
          <>
            <button type="button" className="link" onClick={() => goTo('email')}>No recovery key? Email a code to the owner</button>
            <button type="button" className="link" onClick={() => goTo('signin')}>Back to sign in</button>
          </>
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

/** The optional owner login for the cloud, asked once at setup. */
function CloudLoginFields({ email, password, onEmail, onPassword }: { email: string; password: string; onEmail: (v: string) => void; onPassword: (v: string) => void }) {
  return (
    <fieldset className="cloud-fields">
      <legend>Cloud login (optional)</legend>
      <p className="hint">
        The owner account of the gym's online data, for the Logbook and Announcements. You can also add it later from the Logbook.
      </p>
      <label className="field">
        <span>Owner email</span>
        <input className="input" type="email" value={email} onChange={(e) => onEmail(e.target.value)} autoComplete="off" />
      </label>
      <label className="field">
        <span>Owner password</span>
        <PasswordInput value={password} onChange={(e) => onPassword(e.target.value)} autoComplete="off" />
      </label>
    </fieldset>
  );
}

/** Shown after the cloud login is saved, while the desktop app restarts to connect. */
function RestartingScreen({ keep }: { keep: boolean }) {
  return (
    <LoginPage>
      <div className="card">
        <LoginLogo />
        <Notice kind="ok">
          Connected to the cloud. The app is restarting.{keep ? '' : ' Sign in with the account you just created.'}
        </Notice>
      </div>
    </LoginPage>
  );
}

/** After a reset by emailed code: how to sign in next time. */
function PasswordChangedScreen({ email, onContinue }: { email: string; onContinue: () => void }) {
  return (
    <LoginPage>
      <div className="card">
        <LoginLogo />
        <CardHeading title="Password changed">Next time, sign in on this computer with:</CardHeading>
        <Notice kind="ok">
          Email: <strong>{email}</strong>
          <br />
          Password: the one you just made
        </Notice>
        <button className="btn primary" onClick={onContinue}>Continue</button>
      </div>
    </LoginPage>
  );
}

/** The new recovery key after setup or a reset. It is shown once, so the app opens only after it is saved. */
function SaveKeyScreen({ recoveryKey, onDone }: { recoveryKey: string; onDone: () => void }) {
  return (
    <LoginPage>
      <div className="card">
        <LoginLogo />
        <CardHeading title="Save your recovery key">
          If you forget the password, this key lets you set a new one without the internet. With the internet, a code emailed to the gym owner also works.
        </CardHeading>
        <RecoveryKeyPanel recoveryKey={recoveryKey} doneLabel="Continue" onDone={onDone} />
      </div>
    </LoginPage>
  );
}
