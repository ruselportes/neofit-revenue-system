import { useState, type FormEvent } from 'react';
import type { Member, Rate } from '../../api/types';
import { Modal, Notice } from '../../components';
import { todayText } from '../../format';
import { parsePlan, planText, priceOf, type PlanChoice } from '../../plan';
import { messageOf, useApp } from '../../state';
import { cleanContact, cleanName, contactProblem, nameProblem, optionalAmount } from '../../validation';
import { AmountPaidField, PlanPicker } from './PlanFields';

const MAX_PHOTO_BYTES = 1_500_000;

/**
 * Adds a new member together with the first payment, or corrects the details of an existing member
 * (`member` given). Renewals are not made here: they have their own dialog.
 */
export default function MemberForm({ member, rates, onClose, onSaved }: { member?: Member; rates: Rate[]; onClose: () => void; onSaved: (text: string) => void }) {
  const { api } = useApp();
  const editing = member !== undefined;
  const [name, setName] = useState(member?.name ?? '');
  const [contact, setContact] = useState(member?.contact ?? '');
  const [email, setEmail] = useState(member?.email ?? '');
  const [address, setAddress] = useState(member?.address ?? '');
  const [photo, setPhoto] = useState<string | null>(member?.photo ?? null);
  const [plan, setPlan] = useState<PlanChoice>(parsePlan(member?.plan ?? ''));
  const [joined, setJoined] = useState(member?.joinedDate ?? todayText());
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const price = priceOf(plan, rates);
  // An invited member signs in to the member app with this email, so it is changed only from the invite box.
  const emailLocked = !!member?.invitedAt;

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError('Choose an image file.');
    if (file.size > MAX_PHOTO_BYTES) return setError('The photo is too large (maximum 1.5 MB).');
    const reader = new FileReader();
    reader.onload = () => setPhoto(String(reader.result));
    reader.readAsDataURL(file);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    const cleanedName = name.trim().replace(/\s+/g, ' ');
    const typedContact = contact.trim();
    // The contact number is optional, so it is only checked when one was typed.
    const problem = nameProblem(cleanedName) ?? (typedContact ? contactProblem(typedContact) : null);
    if (problem) return setError(problem);

    setBusy(true);
    try {
      const details = { name: cleanedName, contact: typedContact, email: email.trim(), address, plan: planText(plan), ...(photo ? { photo } : {}) };
      if (editing) {
        await api.members.update(member.id, { ...details, joinedDate: joined, replaces: member.email ?? '' });
        onSaved(`${name} was updated.`);
      } else {
        const result = await api.members.create({ ...details, joinedDate: joined, ...optionalAmount(amount) });
        onSaved(`${cleanedName} was added as ${result.member.memberId}. Receipt ${result.payment.receiptNo}.`);
      }
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  let submitLabel = editing ? 'Save changes' : 'Add member';
  if (busy) submitLabel = 'Saving…';

  return (
    <Modal title={editing ? `Edit ${member.name}` : 'Add New Member'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="grid-2">
          <label className="field">
            <span>Full name</span>
            <input className="input" value={name} onChange={(e) => setName(cleanName(e.target.value))} maxLength={100} autoComplete="off" required autoFocus />
          </label>
          <label className="field">
            <span>Contact number (optional)</span>
            <input
              className="input"
              type="tel"
              inputMode="tel"
              placeholder="0917 123 4567"
              value={contact}
              onChange={(e) => setContact(cleanContact(e.target.value))}
              maxLength={20}
              autoComplete="off"
            />
          </label>
        </div>
        <div className="grid-2">
          <label className="field">
            <span>Email (for the member app)</span>
            <input
              className="input"
              type="email"
              placeholder="member@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={255}
              required
              readOnly={emailLocked}
              title={emailLocked ? 'This member signs in with this address. Change it under Details, in the invite box.' : undefined}
            />
          </label>
          <label className="field">
            <span>Address</span>
            <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
        </div>
        <PlanPicker value={plan} onChange={setPlan} />
        <div className="grid-2">
          <label className="field">
            <span>{editing ? 'Joined date' : 'Start date'}</span>
            <input className="input" type="date" value={joined} onChange={(e) => setJoined(e.target.value)} required />
          </label>
          {!editing && <AmountPaidField amount={amount} price={price} onChange={setAmount} />}
        </div>
        <PhotoField photo={photo} onPick={pickPhoto} onRemove={() => setPhoto(null)} />
        {editing && <p className="hint">The plan and dates change here only as a correction. Use Renew to record a new payment.</p>}
        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

/** The optional member photo: choose an image file, see it, or remove it. */
function PhotoField({ photo, onPick, onRemove }: { photo: string | null; onPick: (file: File | undefined) => void; onRemove: () => void }) {
  return (
    <div className="field">
      <span>Photo (optional)</span>
      <input type="file" accept="image/*" onChange={(e) => onPick(e.target.files?.[0])} />
      {photo && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
          <img className="avatar" src={photo} alt="Member" />
          <button type="button" className="btn small" onClick={onRemove}>Remove photo</button>
        </div>
      )}
    </div>
  );
}
