import { useEffect, useState, type FormEvent } from 'react';
import type { Member, Rate } from '../../api/types';
import { Modal, Notice } from '../../components';
import { formatDate } from '../../format';
import { parsePlan, planText, priceOf, type PlanChoice } from '../../plan';
import { messageOf, useApp } from '../../state';
import { optionalAmount } from '../../validation';
import { AmountPaidField, PlanPicker } from './PlanFields';

/** Records a renewal: a new payment, and a new period that starts after the current one. */
export default function RenewDialog({ member, rates, onClose, onSaved }: { member: Member; rates: Rate[]; onClose: () => void; onSaved: (text: string) => void }) {
  const { api } = useApp();
  const [plan, setPlan] = useState<PlanChoice>(parsePlan(member.plan));
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const price = priceOf(plan, rates);

  // A different plan has a different price, so an amount typed for the old plan is cleared.
  useEffect(() => setAmount(''), [plan]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const { payment, member: renewed } = await api.members.renew(member.id, {
        plan: planText(plan),
        expectedExpiry: member.expiryDate, // refuses a second renewal of the same period (double click, another window)
        ...optionalAmount(amount),
      });
      onSaved(`${member.name} renewed until ${formatDate(renewed.expiryDate)}. Receipt ${payment.receiptNo}.`);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Renew ${member.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {error && <Notice kind="error">{error}</Notice>}
        <p className="hint" style={{ margin: 0 }}>Current plan ends {formatDate(member.expiryDate)}. The new period starts the day after, or today if it has already ended.</p>
        <PlanPicker value={plan} onChange={setPlan} />
        <AmountPaidField amount={amount} price={price} onChange={setAmount} />
        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Record renewal'}</button>
        </div>
      </form>
    </Modal>
  );
}
