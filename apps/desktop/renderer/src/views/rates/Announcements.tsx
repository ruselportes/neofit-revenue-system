import { useState, type FormEvent } from 'react';
import { ConfirmDialog, Notice } from '../../components';
import { formatDate } from '../../format';
import { messageOf, useApp, useAsync } from '../../state';

/** The announcements members see in the app: the list on the left, a form to post a new one on the right. */
export default function Announcements() {
  const { api } = useApp();
  const list = useAsync(() => api.cloud.announcements(), [api]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // The announcement waiting for "Remove" to be confirmed.
  const [removing, setRemoving] = useState<{ id: string; title: string } | null>(null);

  const post = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api.cloud.postAnnouncement(title, body);
      setTitle('');
      setBody('');
      list.reload();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="two-col">
      <div className="card">
        {list.error && <Notice kind="error">{list.error}</Notice>}
        {list.data && list.data.length === 0 && <div className="empty">No announcements yet.</div>}
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {list.data?.map((a) => (
            <li key={a.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <strong>{a.title}</strong>
                <div className="hint">{formatDate(a.postedAt.slice(0, 10))}</div>
                <div>{a.body}</div>
              </div>
              <button className="btn small danger" onClick={() => setRemoving({ id: a.id, title: a.title })} aria-label={`Remove ${a.title}`}>Remove</button>
            </li>
          ))}
        </ul>
      </div>
      <form className="card form" onSubmit={post}>
        {error && <Notice kind="error">{error}</Notice>}
        <label className="field">
          <span>Title</span>
          <input className="input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label className="field">
          <span>Message</span>
          <textarea className="input" rows={4} value={body} maxLength={500} onChange={(e) => setBody(e.target.value)} required />
          <span className="hint">{body.length}/500</span>
        </label>
        <button className="btn primary" disabled={busy}>{busy ? 'Posting…' : 'Post Announcement'}</button>
      </form>
      {removing && (
        <ConfirmDialog
          title="Remove announcement"
          text={`Remove "${removing.title}"? Members will no longer see it. This cannot be undone.`}
          confirmLabel="Remove"
          busyLabel="Removing…"
          onClose={() => setRemoving(null)}
          action={async () => {
            await api.cloud.removeAnnouncement(removing.id);
            list.reload();
          }}
        />
      )}
    </div>
  );
}
