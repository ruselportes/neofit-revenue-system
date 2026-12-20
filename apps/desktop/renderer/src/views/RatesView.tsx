import { useEffect, useState } from 'react';
import type { Rate } from '../api/types';
import { ConfirmDialog, Notice } from '../components';
import { messageOf, useApp, useAsync } from '../state';
import { CloudGate } from './CloudGate';
import Announcements from './rates/Announcements';
import GymInfoForm from './rates/GymInfoForm';

type PriceKey = 'monthly' | 'semi' | 'daily';

/** The three price columns, in the order they are shown. */
const PRICE_KEYS: PriceKey[] = ['monthly', 'semi', 'daily'];

/** The price list, and below it the gym information and the announcements for the member app. */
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

  // An emptied price box counts as 0.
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
        <RatesTable rows={rows} onChange={change} />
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

/** One row per plan category and treadmill option, with a price box for each column. */
function RatesTable({ rows, onChange }: { rows: Rate[]; onChange: (index: number, key: PriceKey, value: string) => void }) {
  return (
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
              {PRICE_KEYS.map((key) => (
                <td className="num" key={key}>
                  <input
                    className="input"
                    style={{ width: 100, textAlign: 'right' }}
                    type="number"
                    min={0}
                    step="1"
                    value={r[key]}
                    aria-label={`${r.category} ${r.type} ${key}`}
                    onChange={(e) => onChange(i, key, e.target.value)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
