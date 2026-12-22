import type { UserRecord } from '../models';
import { Repository } from './Repository';

interface UserRow {
  id: number;
  email: string;
  password: string;
  session_version: number;
  owner_verified: number;
  role: string;
}

export class UserRepository extends Repository {
  findByEmail(email: string): UserRecord | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email) as UserRow | undefined;
    return row && this.toRecord(row);
  }

  findById(id: number): UserRecord | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row && this.toRecord(row);
  }

  count(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
  }

  /** A local-only administrator (development runs without the cloud keys). Never marked as confirmed by the owner. */
  insert(email: string, passwordHash: string, role: string): void {
    this.db.prepare('INSERT INTO users (email, password, role) VALUES (?, ?, ?)').run(email, passwordHash, role);
  }

  /**
   * Makes this computer's administrator account the gym owner's: the owner's email and the password the cloud just
   * confirmed. The existing account is changed in place (its data stays), or one is made on a new computer. Every
   * earlier login ends.
   */
  saveOwner(email: string, passwordHash: string): void {
    const admin = this.findAdmin();
    if (admin) {
      this.db
        .prepare('UPDATE users SET email = ?, password = ?, owner_verified = 1, recovery_hash = NULL, session_version = session_version + 1 WHERE id = ?')
        .run(email, passwordHash, admin.id);
    } else {
      this.db.prepare("INSERT INTO users (email, password, role, owner_verified) VALUES (?, ?, 'admin', 1)").run(email, passwordHash);
    }
  }

  /** The saved password was just confirmed by the cloud as it is: mark it, without ending any login. */
  markOwnerVerified(id: number): void {
    this.db.prepare('UPDATE users SET owner_verified = 1 WHERE id = ?').run(id);
  }

  /** The administrator account (the desktop has one). */
  findAdmin(): UserRecord | undefined {
    const row = this.db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1").get() as { id: number } | undefined;
    return row ? this.findById(row.id) : undefined;
  }

  /** Ends every login this person has (used by Sign out and by a password reset). */
  endSessions(id: number): void {
    this.db.prepare('UPDATE users SET session_version = session_version + 1 WHERE id = ?').run(id);
  }

  private toRecord(row: UserRow): UserRecord {
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password,
      sessionVersion: row.session_version ?? 0,
      ownerVerified: row.owner_verified === 1,
      role: row.role,
    };
  }
}
