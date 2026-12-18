import { useState } from 'react';
import type { Member } from '../../api/types';
import { Notice } from '../../components';
import { formatDate } from '../../format';
import { messageOf, useApp, useAsync } from '../../state';

/** What the administrator is told after the invite (or a new sign-in code) has been sent. */
function sentText(status: 'invited' | 'resent', email: string | null): string {
  if (status === 'resent') return `A new sign-in code was sent to ${email}.`;
  return `An invite was sent to ${email}: a sign-in code is in their email.`;
}

/** Shows whether the member can use the member app, and sends the invite (a sign-in code by email). */
export default function InviteSection({ member: initial, onInvited }: { member: Member; onInvited: () => void }) {
  const { api } = useApp();
  const cloud = useAsync(() => api.cloud.status(), [api]);
  const [member, setMember] = useState(initial);
  const [email, setEmail] = useState(initial.email ?? '');
  const [result, setResult] = useState<{ kind?: 'error' | 'ok'; text: string }>();
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setResult(undefined);
    try {
      const sent = await api.cloud.invite(member.id, email.trim() || undefined, member.email || undefined);
      setMember(sent.member);
      setEmail(sent.member.email ?? '');
      setResult({ kind: 'ok', text: sentText(sent.status, sent.member.email) });
      onInvited();
    } catch (err) {
      setResult({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  let sendLabel = member.invitedAt ? 'Send a new code' : 'Send Invite';
  if (busy) sendLabel = 'Sending…';

  return (
    <>
      <dl className="dl">
        <dt>Status</dt>
        <dd>{member.invitedAt ? `Invited on ${formatDate(member.invitedAt.slice(0, 10))}` : 'Not invited yet'}</dd>
      </dl>
      {cloud.data?.configured ? (
        <div className="form" style={{ marginTop: 8 }}>
          <label className="field">
            <span>Email address</span>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="member@example.com" />
          </label>
          <p className="hint" style={{ margin: 0 }}>
            The member gets an email with a sign-in code. They install the NeoFit app, choose Member sign in, enter this email address,
            tap "Get an email code", then "I already have a code", type the code from the email and create a password. They will see their plan, payments, receipts, rates and
            announcements, and can only view them: renewals are paid at the front desk.
          </p>
          {result && <Notice kind={result.kind}>{result.text}</Notice>}
          <button className="btn small" style={{ alignSelf: 'flex-start' }} disabled={busy || !email.trim()} onClick={send}>
            {sendLabel}
          </button>
        </div>
      ) : (
        <>
          <p className="hint">Sending an invite needs the cloud connection, which is not set up on this computer yet.</p>
          <button className="btn small" disabled>Send Invite</button>
        </>
      )}
    </>
  );
}
