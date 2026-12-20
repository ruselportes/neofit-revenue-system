import { useMemo, useState } from 'react';
import type { Member, MemberStatus } from '../api/types';
import { ConfirmDialog, Notice, StatusBadge } from '../components';
import { formatDate } from '../format';
import { useApp, useAsync } from '../state';
import MemberDetails from './members/MemberDetails';
import MemberForm from './members/MemberForm';
import RenewDialog from './members/RenewDialog';

const STATUSES: Array<MemberStatus | 'All'> = ['All', 'Active', 'Expiring Soon', 'Expired', 'Pending'];

/** The dialog open over the list, if any, and the member it is for. */
type Dialog =
  | { kind: 'form'; member?: Member }
  | { kind: 'details'; member: Member }
  | { kind: 'renew'; member: Member }
  | { kind: 'delete'; member: Member };

/** The members with the chosen status whose name or member ID contains the search text. */
function filterMembers(members: Member[], query: string, status: MemberStatus | 'All'): Member[] {
  const q = query.trim().toLowerCase();
  return members.filter((m) => {
    if (status !== 'All' && m.status !== status) return false;
    if (!q) return true;
    return m.name.toLowerCase().includes(q) || m.memberId.toLowerCase().includes(q);
  });
}

/** Every member, searchable, with dialogs to add, view, edit, renew and delete. */
export default function MembersView({ autoOpenForm }: { autoOpenForm: boolean }) {
  const { api } = useApp();
  const members = useAsync(() => api.members.list(), [api]);
  const rates = useAsync(() => api.rates.list(), [api]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<MemberStatus | 'All'>('All');
  const [dialog, setDialog] = useState<Dialog | null>(autoOpenForm ? { kind: 'form' } : null);
  const [notice, setNotice] = useState<string>();

  const shown = useMemo(() => filterMembers(members.data ?? [], query, status), [members.data, query, status]);

  // The list leaves large photos out, so a member whose photo was left out is loaded in full before its window opens.
  const open = async (kind: 'details' | 'form', member: Member) => {
    let full = member;
    if (member.hasPhoto && !member.photo) {
      try {
        full = await api.members.get(member.id);
      } catch {
        // open with what the list has; the photo is just not shown
      }
    }
    setDialog({ kind, member: full });
  };

  const close = () => setDialog(null);
  const saved = (text: string) => {
    setNotice(text);
    close();
    members.reload();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Members</h1>
          <p>{members.data ? `${members.data.length} members` : 'Loading…'}</p>
        </div>
        <button className="btn primary" onClick={() => setDialog({ kind: 'form' })}>
          Add New Member
        </button>
      </div>

      {notice && <Notice kind="ok">{notice}</Notice>}
      {members.error && <Notice kind="error">{members.error}</Notice>}

      <div className="toolbar" style={{ marginTop: 12 }}>
        <input className="input" type="search" placeholder="Search by name or ID" aria-label="Search members" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="input" style={{ maxWidth: 180 }} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as MemberStatus | 'All')}>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <section className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Plan</th>
                <th>Expires</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <MemberRow
                  key={m.id}
                  member={m}
                  onDetails={() => void open('details', m)}
                  onEdit={() => void open('form', m)}
                  onDelete={() => setDialog({ kind: 'delete', member: m })}
                />
              ))}
              {members.data && shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty">
                    {members.data.length === 0 ? 'No members yet. Add the first one.' : 'No members match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {dialog?.kind === 'form' && <MemberForm member={dialog.member} rates={rates.data ?? []} onClose={close} onSaved={saved} />}
      {dialog?.kind === 'details' && (
        <MemberDetails
          member={dialog.member}
          onClose={close}
          onEdit={() => setDialog({ kind: 'form', member: dialog.member })}
          onRenew={() => setDialog({ kind: 'renew', member: dialog.member })}
          onInvited={members.reload}
        />
      )}
      {dialog?.kind === 'renew' && <RenewDialog member={dialog.member} rates={rates.data ?? []} onClose={close} onSaved={saved} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete member"
          text={
            <>
              Delete <strong>{dialog.member.name}</strong> ({dialog.member.memberId}) and all of their payment records? This cannot be undone.
            </>
          }
          onClose={close}
          action={async () => {
            await api.members.remove(dialog.member.id);
            saved(`${dialog.member.name} was deleted.`);
          }}
        />
      )}
    </>
  );
}

/** One member in the list, with buttons for the dialogs. */
function MemberRow({ member, onDetails, onEdit, onDelete }: { member: Member; onDetails: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <tr>
      <td>{member.memberId}</td>
      <td className="nowrap">
        <span className="name-cell">
          {member.photo ? <img className="avatar small" src={member.photo} alt="" /> : <span className="avatar small" aria-hidden="true">{member.name.slice(0, 1)}</span>}
          {member.name}
        </span>
      </td>
      <td>{member.plan}</td>
      <td className="nowrap">{formatDate(member.expiryDate)}</td>
      <td>
        <StatusBadge status={member.status} />
      </td>
      <td>
        <div className="actions">
          <button className="btn small" onClick={onDetails}>Details</button>
          <button className="btn small" onClick={onEdit}>Edit</button>
          <button className="btn small danger" onClick={onDelete}>Delete</button>
        </div>
      </td>
    </tr>
  );
}
