import type { Member, Payment } from '../../api/types';
import { Modal, Notice, StatusBadge } from '../../components';
import { formatDate, formatPeso } from '../../format';
import { useApp, useAsync } from '../../state';
import InviteSection from './InviteSection';

/** "₱1,000.00 on Nov 4, 2026 (receipt 2026-1104-01)" */
function paymentText(payment: Payment): string {
  return `${formatPeso(payment.amount)} on ${formatDate(payment.paidAt.slice(0, 10))} (receipt ${payment.receiptNo})`;
}

/** One member: the details, the member-app invite and every payment, with buttons to edit or renew. */
export default function MemberDetails({ member, onClose, onEdit, onRenew, onInvited }: { member: Member; onClose: () => void; onEdit: () => void; onRenew: () => void; onInvited: () => void }) {
  const { api } = useApp();
  const payments = useAsync<Payment[]>(() => api.members.payments(member.id), [api, member.id]);
  const last = payments.data?.[0];

  return (
    <Modal
      title="Member details"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onEdit}>Edit</button>
          <button className="btn primary" onClick={onRenew}>Renew</button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        {member.photo ? <img className="avatar" src={member.photo} alt={member.name} /> : <div className="avatar" aria-hidden="true">{member.name.slice(0, 1)}</div>}
        <div>
          <h2>{member.name}</h2>
          <span className="hint">{member.memberId}</span>
        </div>
      </div>
      <dl className="dl">
        <dt>Plan</dt><dd>{member.plan}</dd>
        <dt>Status</dt><dd><StatusBadge status={member.status} /></dd>
        <dt>Joined</dt><dd>{formatDate(member.joinedDate)}</dd>
        <dt>Plan expires</dt><dd>{formatDate(member.expiryDate)}</dd>
        <dt>Contact</dt><dd>{member.contact || '—'}</dd>
        <dt>Address</dt><dd>{member.address || '—'}</dd>
        <dt>Last payment</dt>
        <dd>{last ? paymentText(last) : '—'}</dd>
      </dl>

      <section aria-labelledby="access">
        <h2 id="access" style={{ marginBottom: 6 }}>Member app access</h2>
        <InviteSection member={member} onInvited={onInvited} />
      </section>

      <section aria-labelledby="history">
        <h2 id="history" style={{ marginBottom: 6 }}>Payment history</h2>
        <PaymentHistory payments={payments.data} error={payments.error} />
      </section>
    </Modal>
  );
}

/** The member's payments, newest first. */
function PaymentHistory({ payments, error }: { payments: Payment[] | undefined; error: string | undefined }) {
  return (
    <>
      {error && <Notice kind="error">{error}</Notice>}
      {payments && payments.length === 0 && <div className="empty">No payments.</div>}
      {payments && payments.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Receipt</th><th>Paid</th><th>Covers</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.receiptNo}</td>
                  <td>{formatDate(p.paidAt.slice(0, 10))}</td>
                  <td>{formatDate(p.periodStart)} – {formatDate(p.periodEnd)}</td>
                  <td className="num">{formatPeso(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
