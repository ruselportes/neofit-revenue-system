import type { UserRecord } from '../models';
import { Repository } from './Repository';

interface UserRow {
  id: number;
  email: string;
  password: string;
  recovery_hash: string | null;
  session_version: number;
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

  insert(email: string, passwordHash: string, role: string, recoveryHash: string | null = null): void {
    this.db
      .prepare('INSERT INTO users (email, password, role, recovery_hash) VALUES (?, ?, ?, ?)')
      .run(email, passwordHash, role, recoveryHash);
  }

  setRecoveryHash(id: number, recoveryHash: string): void {
    this.db.prepare('UPDATE users SET recovery_hash = ? WHERE id = ?').run(recoveryHash, id);
  }

  /** Saves a new password and the next recovery key together (a used key is never valid again). Every saved login ends. */
  setPasswordAndRecovery(id: number, passwordHash: string, recoveryHash: string): void {
    this.db
      .prepare('UPDATE users SET password = ?, recovery_hash = ?, session_version = session_version + 1 WHERE id = ?')
      .run(passwordHash, recoveryHash, id);
  }

  /** The administrator account (the desktop has one). */
  findAdmin(): UserRecord | undefined {
    const row = this.db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1").get() as { id: number } | undefined;
    return row ? this.findById(row.id) : undefined;
  }

  /** A new password; every earlier login ends. The recovery key stays. */
  setPassword(id: number, passwordHash: string): void {
    this.db.prepare('UPDATE users SET password = ?, session_version = session_version + 1 WHERE id = ?').run(passwordHash, id);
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
      recoveryHash: row.recovery_hash,
      sessionVersion: row.session_version ?? 0,
      role: row.role,
    };
  }
}
