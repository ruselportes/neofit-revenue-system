import { useEffect, useState, type FormEvent } from 'react';
import type { GymDayHours, GymInfo } from '../../api/types';
import { Notice } from '../../components';
import { messageOf, useApp, useAsync } from '../../state';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** A day the gym is closed. */
const CLOSED_DAY: Omit<GymDayHours, 'day'> = { closed: true, open: null, close: null };
/** The usual opening hours, 6:00 AM to 9:00 PM. */
const USUAL_HOURS: Omit<GymDayHours, 'day'> = { closed: false, open: '06:00', close: '21:00' };

/** Seven days, Sunday first. Hours not set yet start as 6:00 AM to 9:00 PM, Sunday closed, for the admin to adjust. */
function startingHours(hours: GymDayHours[]): GymDayHours[] {
  if (hours.length === 7) return hours;
  return DAYS.map((_, day) => (day === 0 ? { day, ...CLOSED_DAY } : { day, ...USUAL_HOURS }));
}

/** The gym's opening hours and contact details, shown on the Home screen of the member app. */
export default function GymInfoForm() {
  const { api } = useApp();
  const loaded = useAsync(() => api.cloud.gymInfo(), [api]);
  const [form, setForm] = useState<Omit<GymInfo, 'updatedAt'> | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);
  const [hoursSaved, setHoursSaved] = useState(false);

  useEffect(() => {
    if (loaded.data) setForm({ ...loaded.data, hours: startingHours(loaded.data.hours) });
  }, [loaded.data]);

  if (loaded.error) return <Notice kind="error">{loaded.error}</Notice>;
  if (!form) return <div className="card">Loading…</div>;

  const setDay = (day: number, change: Partial<GymDayHours>) =>
    setForm({ ...form, hours: form.hours.map((h) => (h.day === day ? { ...h, ...change } : h)) });
  const setField = (key: 'address' | 'phone' | 'email' | 'facebookUrl' | 'note', value: string) => setForm({ ...form, [key]: value });
  // Hours that were never saved start from the defaults above; the caption asks the admin to check them.
  const hoursNotSet = !hoursSaved && !!loaded.data && loaded.data.hours.length === 0;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(undefined);
    try {
      const saved = await api.cloud.saveGymInfo(form);
      setForm({ ...saved, hours: startingHours(saved.hours) });
      setHoursSaved(true);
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
              Opening hours{hoursNotSet ? ' (not set yet: check them, then save)' : ''}
            </caption>
            <thead>
              <tr><th>Day</th><th>Closed</th><th>Opens</th><th>Closes</th></tr>
            </thead>
            <tbody>
              {form.hours.map((h) => (
                <tr key={h.day}>
                  <td>{DAYS[h.day]}</td>
                  <td>
                    {/* Ticking "closed" clears the hours; unticking it fills in the usual hours. */}
                    <input
                      type="checkbox"
                      aria-label={`${DAYS[h.day]} closed`}
                      checked={h.closed}
                      onChange={(e) => setDay(h.day, e.target.checked ? CLOSED_DAY : USUAL_HOURS)}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      type="time"
                      aria-label={`${DAYS[h.day]} opens`}
                      value={h.open ?? ''}
                      disabled={h.closed}
                      required={!h.closed}
                      onChange={(e) => setDay(h.day, { open: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      type="time"
                      aria-label={`${DAYS[h.day]} closes`}
                      value={h.close ?? ''}
                      disabled={h.closed}
                      required={!h.closed}
                      onChange={(e) => setDay(h.day, { close: e.target.value })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card form">
        {message && <Notice kind={message.kind}>{message.text}</Notice>}
        <label className="field">
          <span>Address</span>
          <input className="input" value={form.address} maxLength={150} onChange={(e) => setField('address', e.target.value)} placeholder="Purok 1, Tagum Sur, Trinidad, Bohol" />
        </label>
        <label className="field">
          <span>Phone</span>
          <input className="input" type="tel" value={form.phone} maxLength={20} onChange={(e) => setField('phone', e.target.value)} placeholder="0908 305 2660" />
        </label>
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" value={form.email} maxLength={255} onChange={(e) => setField('email', e.target.value)} />
        </label>
        <label className="field">
          <span>Facebook page link</span>
          <input className="input" type="url" value={form.facebookUrl} maxLength={255} onChange={(e) => setField('facebookUrl', e.target.value)} placeholder="https://www.facebook.com/..." />
        </label>
        <label className="field">
          <span>Note (optional)</span>
          <input className="input" value={form.note} maxLength={200} onChange={(e) => setField('note', e.target.value)} placeholder="Closed on holidays" />
        </label>
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save Gym Information'}</button>
      </div>
    </form>
  );
}
