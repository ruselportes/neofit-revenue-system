import { useState, type FormEvent } from 'react';
import type { StaffAccount } from '../api/types';
import { ConfirmDialog, Notice } from '../components';
import { messageOf, useApp, useAsync } from '../state';
import { CloudGate } from './CloudGate';

export default function StaffView() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Staff</h1>
          <p>Staff accounts for the phone app. A new staff member gets an emailed code, signs in with it and creates their own password.</p>
        </div>
      </div>
      <CloudGate feature="Staff accounts">
        <StaffBody />
      </CloudGate>
    </>
  );
}

type Dialog = { kind: 'toggle' | 'code'; person: StaffAccount };

function StaffBody() {
  const { api } = useApp();
  const list = useAsync(() => api.cloud.staff(), [api]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(undefined);
    const name = fullName.trim().replace(/\s+/g, ' ');
    const address = email.trim().toLowerCase();
    try {
      const { codeSent } = await api.cloud.addStaff(name, address);
      setMessage(
        codeSent
          ? { kind: 'ok', text: `${name} was added. A sign-in code was sent to ${address}. On the phone they tap "Get an email code", enter their email, tap "I already have a code", type the code, then create their password.` }
          : { kind: 'error', text: `${name} was added, but the email could not be sent. Use Send code to try again.` },
      );
      setFullName('');
      setEmail('');
      list.reload();
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  const people = list.data ?? [];
  const active = people.filter((p) => p.isActive);
  const disabled = people.filter((p) => !p.isActive);

  const rows = (group: StaffAccount[]) =>
    group.map((p) => (
      <tr key={p.id} style={p.isActive ? undefined : { opacity: 0.6 }}>
        <td className="nowrap">{p.fullName}</td>
        <td>{p.email}</td>
        <td className="nowrap" style={{ textAlign: 'right' }}>
          {p.isActive && (
            <button className="btn small" onClick={() => setDialog({ kind: 'code', person: p })} aria-label={`Send a sign-in code to ${p.fullName}`}>
              Send code
            </button>
          )}{' '}
          <button
            className={p.isActive ? 'btn small danger' : 'btn small'}
            onClick={() => setDialog({ kind: 'toggle', person: p })}
            aria-label={`${p.isActive ? 'Disable' : 'Enable'} ${p.fullName}`}
          >
            {p.isActive ? 'Disable' : 'Enable'}
          </button>
        </td>
      </tr>
    ));

  return (
    <div className="two-col">
      <div className="card">
        {list.error && <Notice kind="error">{list.error}</Notice>}
        {list.loading && !list.data && <div className="empty">Loading…</div>}
        {list.data && people.length === 0 && <div className="empty">No staff accounts yet.</div>}
        {people.length > 0 && (
          <div className="table-wrap">
            <table>
              <caption className="hint" style={{ textAlign: 'left', paddingBottom: 8 }}>
                {active.length} active, {disabled.length} disabled
              </caption>
              <thead>
                <tr><th>Name</th><th>Email</th><th /></tr>
              </thead>
              <tbody>
                {rows(active)}
                {rows(disabled)}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <form className="card form" onSubmit={add}>
        <div>
          <h2>Add staff</h2>
          <p className="hint">Use an email the staff member can open. It cannot be a member's email.</p>
        </div>
        {message && <Notice kind={message.kind}>{message.text}</Notice>}
        <label className="field">
          <span>Full name</span>
          <input className="input" value={fullName} maxLength={100} onChange={(e) => setFullName(e.target.value)} required />
        </label>
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" value={email} maxLength={255} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <button className="btn primary" disabled={busy}>{busy ? 'Adding…' : 'Add and Send Code'}</button>
      </form>
      {dialog?.kind === 'toggle' && (
        <ConfirmDialog
          title={dialog.person.isActive ? 'Disable account' : 'Enable account'}
          text={
            dialog.person.isActive
              ? `${dialog.person.fullName} will not be able to sign in. Pages they already uploaded stay in the records.`
              : `${dialog.person.fullName} will be able to sign in again.`
          }
          confirmLabel={dialog.person.isActive ? 'Disable' : 'Enable'}
          busyLabel="Saving…"
          onClose={() => setDialog(null)}
          action={async () => {
            await api.cloud.setStaffActive(dialog.person.id, !dialog.person.isActive);
            list.reload();
          }}
        />
      )}
      {dialog?.kind === 'code' && (
        <ConfirmDialog
          title="Send a new sign-in code"
          text={`A code will be emailed to ${dialog.person.email}. They use it to sign in on the phone and create a new password.`}
          confirmLabel="Send code"
          busyLabel="Sending…"
          onClose={() => setDialog(null)}
          action={async () => {
            await api.cloud.sendStaffCode(dialog.person.id);
            setMessage({ kind: 'ok', text: `A sign-in code was sent to ${dialog.person.email}.` });
          }}
        />
      )}
    </div>
  );
}
