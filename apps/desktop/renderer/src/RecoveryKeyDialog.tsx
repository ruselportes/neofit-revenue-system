import { useState, type FormEvent } from 'react';
import type { Api } from './api/resources';
import { Modal, Notice, PasswordInput, RecoveryKeyPanel } from './components';
import { messageOf } from './state';

/** Makes a new recovery key for the signed-in administrator. The current password confirms who is asking. */
export default function RecoveryKeyDialog({ api, onClose, onIssued }: { api: Api; onClose: () => void; onIssued: () => void }) {
  const [password, setPassword] = useState('');
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const make = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    setBusy(true);
    try {
      setKey((await api.auth.newRecoveryKey(password)).recoveryKey);
      onIssued();
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  };

  return (
    <Modal title="Recovery key" onClose={onClose}>
      {key ? (
        <RecoveryKeyPanel recoveryKey={key} doneLabel="Done" onDone={onClose} />
      ) : (
        <form className="form" onSubmit={make}>
          <p className="hint">
            The recovery key lets you set a new password if you forget it. Making a new key replaces the old one, so save the new key somewhere safe.
          </p>
          {error && <Notice kind="error">{error}</Notice>}
          <label className="field">
            <span>Your current password</span>
            <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
          </label>
          <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Make a new recovery key'}</button>
        </form>
      )}
    </Modal>
  );
}
