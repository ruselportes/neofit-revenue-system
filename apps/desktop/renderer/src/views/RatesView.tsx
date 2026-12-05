import { useEffect, useState, type FormEvent } from 'react';
import type { GymDayHours, GymInfo, Rate } from '../api/types';
import { ConfirmDialog, Notice } from '../components';
import { formatDate } from '../format';
import { messageOf, useApp, useAsync } from '../state';
import { CloudGate } from './CloudGate';

type PriceKey = 'monthly' | 'semi' | 'daily';

export default function RatesView() {
  const { api } = useApp();
  const loaded = useAsync(() => api.rates.list(), [api]);
  const [rows, setRows] = useState<Rate[]>([]);
  const [message, setMessage] = useState<{ kind?: 'error' | 'ok'; text: string }>();
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (loaded.data) setRows(loaded.data);
  }, [loaded.data]);

  const change = (index: number, key: PriceKey, value: string) =>
    setRows((current) => current.map((r, i) => (i === index ? { ...r, [key]: value === '' ? 0 : Number(value) } : r)));

  const run = async (work: () => Promise<Rate[]>, done: string) => {
    setBusy(true);
    setMessage(undefined);
    try {
      setRows(await work());
      setMessage({ kind: 'ok', text: done });
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Rates</h1>
          <p>NeoFit's official prices, in pesos.</p>
        </div>
      </div>

      {loaded.error && <Notice kind="error">{loaded.error}</Notice>}
      {message && <Notice kind={message.kind}>{message.text}</Notice>}

      <section className="card" style={{ marginTop: 12 }}>
        <div className="table-wrap">
          <table>
            <caption className="hint" style={{ textAlign: 'left', paddingBottom: 8 }}>
              One row for each plan category and treadmill option.
            </caption>
            <thead>
              <tr>
                <th>Category</th>
                <th>Type</th>
                <th className="num">Monthly</th>
                <th className="num">Semi-monthly</th>
                <th className="num">Daily</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.category}|${r.type}`}>
                  <td>{r.category}</td>
                  <td>{r.type}</td>
                  {(['monthly', 'semi', 'daily'] as PriceKey[]).map((key) => (
                    <td className="num" key={key}>
                      <input
                        className="input"
                        style={{ width: 100, textAlign: 'right' }}
                        type="number"
                        min={0}
                        step="1"
                        value={r[key]}
                        aria-label={`${r.category} ${r.type} ${key}`}
                        onChange={(e) => change(i, key, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="modal-foot" style={{ marginTop: 14 }}>
          <button className="btn" disabled={busy} onClick={() => setConfirmReset(true)}>
            Reset Default
          </button>
          <button className="btn primary" disabled={busy} onClick={() => run(() => api.rates.save(rows), 'Rates saved.')}>
            Save Rates
          </button>
        </div>
        <p className="hint" style={{ marginBottom: 0 }}>
          Changes apply at once to the revenue figures and to the amount filled in on the member forms.
        </p>
      </section>
      {confirmReset && (
        <ConfirmDialog
          title="Restore the official rates"
          text="Replace every price above with NeoFit's official rates? Prices you changed are lost, and revenue figures and the member forms use the official rates again."
          confirmLabel="Restore rates"
          busyLabel="Restoring…"
          onClose={() => setConfirmReset(false)}
          action={async () => {
            setRows(await api.rates.reset());
            setMessage({ kind: 'ok', text: 'Official rates restored.' });
          }}
        />
      )}
      <section aria-labelledby="gym" style={{ marginTop: 24 }}>
        <h2 id="gym" style={{ marginBottom: 4 }}>Gym hours and contact for members</h2>
        <p className="hint" style={{ marginTop: 0, marginBottom: 10 }}>Shown on the Home screen of the member app.</p>
        <CloudGate feature="Gym information">
          <GymInfoForm />
        </CloudGate>
      </section>
      <section aria-labelledby="news" style={{ marginTop: 24 }}>
        <h2 id="news" style={{ marginBottom: 10 }}>Announcements for members</h2>
        <CloudGate feature="Announcements">
          <Announcements />
        </CloudGate>
      </section>
    </>
  );
}

function Announcements() {
  const { api } = useApp();
  const list = useAsync(() => api.cloud.announcements(), [api]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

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

  const [removing, setRemoving] = useState<{ id: string; title: string } | null>(null);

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

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Seven days, Sunday first. Hours not set yet start as 6:00 AM to 9:00 PM, Sunday closed, for the admin to adjust. */
const startingHours = (hours: GymDayHours[]): GymDayHours[] =>
  hours.length === 7
    ? hours
    : DAYS.map((_, day) => (day === 0 ? { day, closed: true, open: null, close: null } : { day, closed: false, open: '06:00', close: '21:00' }));

function GymInfoForm() {
  const { api } = useApp();
  const loaded = useAsync(() => api.cloud.gymInfo(), [api]);
  const [form, setForm] = useState<Omit<GymInfo, 'updatedAt'> | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loaded.data) setForm({ ...loaded.data, hours: startingHours(loaded.data.hours) });
  }, [loaded.data]);

  if (loaded.error) return <Notice kind="error">{loaded.error}</Notice>;
  if (!form) return <div className="card">Loading…</div>;

  const setDay = (day: number, change: Partial<GymDayHours>) =>
    setForm({ ...form, hours: form.hours.map((h) => (h.day === day ? { ...h, ...change } : h)) });
  const setField = (key: 'address' | 'phone' | 'email' | 'facebookUrl' | 'note', value: string) => setForm({ ...form, [key]: value });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(undefined);
    try {
      const saved = await api.cloud.saveGymInfo(form);
      setForm({ ...saved, hours: startingHours(saved.hours) });
      setMessage({ kind: 'ok', text: 'Saved. Members see it the next time they open Home.' });
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="two-col" onSubmit={save}>
      <div className="card">
        <div className="table-wrap">
          <table>
            <caption className="hint" style={{ textAlign: 'left', paddingBottom: 8 }}>
              Opening hours{loaded.data && loaded.data.hours.length === 0 ? ' (not set yet: check them, then save)' : ''}
            </caption>
            <thead>
              <tr><th>Day</th><th>Closed</th><th>Opens</th><th>Closes</th></tr>
            </thead>
            <tbody>
              {form.hours.map((h) => (
                <tr key={h.day}>
                  <td>{DAYS[h.day]}</td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${DAYS[h.day]} closed`}
                      checked={h.closed}
                      onChange={(e) => setDay(h.day, e.target.checked ? { closed: true, open: null, close: null } : { closed: false, open: '06:00', close: '21:00' })}
                    />
                  </td>
                  <td><input className="input" type="time" aria-label={`${DAYS[h.day]} opens`} value={h.open ?? ''} disabled={h.closed} required={!h.closed} onChange={(e) => setDay(h.day, { open: e.target.value })} /></td>
                  <td><input className="input" type="time" aria-label={`${DAYS[h.day]} closes`} value={h.close ?? ''} disabled={h.closed} required={!h.closed} onChange={(e) => setDay(h.day, { close: e.target.value })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card form">
        {message && <Notice kind={message.kind}>{message.text}</Notice>}
        <label className="field"><span>Address</span><input className="input" value={form.address} maxLength={150} onChange={(e) => setField('address', e.target.value)} placeholder="Purok 1, Tagum Sur, Trinidad, Bohol" /></label>
        <label className="field"><span>Phone</span><input className="input" type="tel" value={form.phone} maxLength={20} onChange={(e) => setField('phone', e.target.value)} placeholder="0908 305 2660" /></label>
        <label className="field"><span>Email</span><input className="input" type="email" value={form.email} maxLength={255} onChange={(e) => setField('email', e.target.value)} /></label>
        <label className="field"><span>Facebook page link</span><input className="input" type="url" value={form.facebookUrl} maxLength={255} onChange={(e) => setField('facebookUrl', e.target.value)} placeholder="https://www.facebook.com/..." /></label>
        <label className="field"><span>Note (optional)</span><input className="input" value={form.note} maxLength={200} onChange={(e) => setField('note', e.target.value)} placeholder="Closed on holidays" /></label>
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save Gym Information'}</button>
      </div>
    </form>
  );
}
