import type { MemberRecord, MemberStatus, NewMember } from '../models';
import { Repository } from './Repository';

interface MemberRow {
  id: number;
  member_id: string;
  name: string;
  contact: string;
  email: string | null;
  plan: string;
  status: MemberStatus;
  joined_date: string | null;
  expiry_date: string | null;
  address: string;
  photo: string | null;
  cloud_id: string | null;
  invited_at: string | null;
  created_at: string;
  updated_at: string;
}

export class MemberRepository extends Repository {
  list(): MemberRecord[] {
    return (this.db.prepare('SELECT * FROM members ORDER BY id').all() as MemberRow[]).map(toRecord);
  }

  /**
   * Every member for the list on the screen. A photo longer than `maxPhotoChars` is left out (it can be megabytes, and
   * the list would carry all of them); `hasPhoto` says one exists, and it is loaded with the single member.
   */
  listForScreen(maxPhotoChars: number): MemberRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, member_id, name, contact, email, plan, status, joined_date, expiry_date, address,
                CASE WHEN length(photo) <= @max THEN photo END AS photo, photo IS NOT NULL AS has_photo,
                cloud_id, invited_at, created_at, updated_at
         FROM members ORDER BY id`,
      )
      .all({ max: maxPhotoChars }) as Array<MemberRow & { has_photo: number }>;
    return rows.map((r) => ({ ...toRecord(r), hasPhoto: r.has_photo === 1 }));
  }

  findById(id: number): MemberRecord | undefined {
    const row = this.db.prepare('SELECT * FROM members WHERE id = ?').get(id) as MemberRow | undefined;
    return row && toRecord(row);
  }

  /** Another member who already uses this email address (capital letters do not matter). */
  findOtherByEmail(email: string, exceptId?: number): { memberId: string; name: string } | undefined {
    return this.db
      .prepare('SELECT member_id AS memberId, name FROM members WHERE lower(email) = lower(?) AND id IS NOT ? LIMIT 1')
      .get(email, exceptId ?? null) as { memberId: string; name: string } | undefined;
  }

  /** The next free ID in the form M-001. `alsoTaken` are numbers known elsewhere (the cloud), not yet in this database. */
  nextMemberId(alsoTaken: readonly (string | number)[] = []): string {
    const rows = this.db.prepare('SELECT member_id FROM members').all() as { member_id: string }[];
    const numberOf = (id: string | number) => (typeof id === 'number' ? id : Number(/^M-(\d+)$/.exec(id)?.[1] ?? 0));
    const highest = [...rows.map((r) => r.member_id), ...alsoTaken].reduce<number>((max, id) => Math.max(max, numberOf(id)), 0);
    return `M-${String(highest + 1).padStart(3, '0')}`;
  }

  /** Gives a member a new ID, when the cloud already holds another member with the old one. */
  setMemberId(id: number, memberId: string): void {
    this.db.prepare("UPDATE members SET member_id = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(memberId, id);
  }

  findByMemberId(memberId: string): MemberRecord | undefined {
    const row = this.db.prepare('SELECT * FROM members WHERE member_id = ?').get(memberId) as MemberRow | undefined;
    return row && toRecord(row);
  }

  /** Members that never reached the cloud (no cloud id yet). */
  listUnpublished(): MemberRecord[] {
    return (this.db.prepare('SELECT * FROM members WHERE cloud_id IS NULL ORDER BY id').all() as MemberRow[]).map(toRecord);
  }

  /** The plan and dates change when a renewal that staff entered on the phone is applied. */
  setMembership(id: number, m: { plan: string; status: MemberStatus; expiryDate: string | null }): void {
    this.db
      .prepare("UPDATE members SET plan = @plan, status = @status, expiry_date = @expiryDate, updated_at = datetime('now','localtime') WHERE id = @id")
      .run({ ...m, id });
  }

  setEmail(id: number, email: string): void {
    this.db.prepare("UPDATE members SET email = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(email, id);
  }

  insert(m: NewMember): MemberRecord {
    const result = this.db
      .prepare(
        `INSERT INTO members (member_id, name, contact, email, plan, status, joined_date, expiry_date, address, photo)
         VALUES (@memberId, @name, @contact, @email, @plan, @status, @joinedDate, @expiryDate, @address, @photo)`,
      )
      .run(m);
    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, m: Omit<NewMember, 'memberId'>): void {
    this.db
      .prepare(
        `UPDATE members SET name=@name, contact=@contact, email=@email, plan=@plan, status=@status,
           joined_date=@joinedDate, expiry_date=@expiryDate, address=@address, photo=@photo,
           updated_at=datetime('now','localtime') WHERE id=@id`,
      )
      .run({ ...m, id });
  }

  setStatus(id: number, status: MemberStatus): void {
    this.db.prepare('UPDATE members SET status = ? WHERE id = ?').run(status, id);
  }

  findByCloudId(cloudId: string): MemberRecord | undefined {
    const row = this.db.prepare('SELECT * FROM members WHERE cloud_id = ?').get(cloudId) as MemberRow | undefined;
    return row && toRecord(row);
  }

  /** The member changed their number on the phone. */
  setContact(id: number, contact: string): void {
    this.db.prepare("UPDATE members SET contact = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(contact, id);
  }

  /** The member changed their photo on the phone (a data URL). */
  setPhoto(id: number, photo: string): void {
    this.db.prepare("UPDATE members SET photo = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(photo, id);
  }

  setCloudId(id: number, cloudId: string): void {
    this.db.prepare('UPDATE members SET cloud_id = ? WHERE id = ?').run(cloudId, id);
  }

  setInvited(id: number, cloudId: string, invitedAt: string): void {
    this.db.prepare('UPDATE members SET cloud_id = ?, invited_at = ? WHERE id = ?').run(cloudId, invitedAt, id);
  }

  delete(id: number): boolean {
    return this.db.prepare('DELETE FROM members WHERE id = ?').run(id).changes > 0;
  }
}

function toRecord(r: MemberRow): MemberRecord {
  return {
    id: r.id,
    memberId: r.member_id,
    name: r.name,
    contact: r.contact,
    email: r.email,
    plan: r.plan,
    status: r.status,
    joinedDate: r.joined_date,
    expiryDate: r.expiry_date,
    address: r.address,
    photo: r.photo,
    cloudId: r.cloud_id,
    invitedAt: r.invited_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
