import { randomUUID } from 'node:crypto';
import type { IClock, ICloudPublisher, OutboxItem } from '@neofit/core';
import { ValidationError } from '@neofit/core';
import type { Announcement, DeskAccount, ICloudAnnouncements, ICloudMembers, MemberAccountRow, MemberPaymentRow, MemberSelfChange } from '../cloud/ports';
import type { AppDatabase } from '../database/AppDatabase';
import type { MemberRecord, PaymentRecord } from '../models';
import type { MemberRepository } from '../repositories/MemberRepository';
import type { PaymentRepository } from '../repositories/PaymentRepository';
import type { RateRepository } from '../repositories/RateRepository';
import { Body, contactProblem } from '../util/validate';
import { formatDate, formatDateTime } from '../util/dates';
import type { MemberService } from './MemberService';
import { MemberStatusPolicy } from './MemberStatusPolicy';

const accountRow = (m: MemberRecord, cloudId: string): MemberAccountRow => ({
  id: cloudId,
  memberId: m.memberId,
  name: m.name,
  email: m.email || null,
  plan: m.plan,
  status: m.status,
  joinedDate: m.joinedDate,
  expiryDate: m.expiryDate,
});

const paymentRow = (p: PaymentRecord, accountId: string): MemberPaymentRow => ({
  id: p.id,
  accountId,
  receiptNo: p.receiptNo,
  amount: p.amount,
  plan: p.plan,
  periodStart: p.periodStart,
  periodEnd: p.periodEnd,
  // SQLite keeps the computer's local time without a zone; this turns it into an exact moment.
  paidAt: new Date(p.paidAt.replace(' ', 'T')).toISOString(),
});

/**
 * Sends one outbox item to the cloud. It reads the current record at the time of sending,
 * so the cloud always gets the latest copy, and an item for a record that no longer exists is
 * simply done. Every operation is an upsert or a delete, so sending an item twice is harmless.
 */
export class CloudPublisher implements ICloudPublisher {
  constructor(
    private readonly cloud: ICloudMembers,
    private readonly members: MemberRepository,
    private readonly payments: PaymentRepository,
    private readonly rates: RateRepository,
  ) {}

  async publish(item: OutboxItem): Promise<void> {
    switch (item.entity) {
      case 'member': {
        if (item.operation === 'delete') return this.cloud.removeAccount(item.entityId);
        const member = this.members.findById(Number(item.entityId));
        if (!member) return;
        // Every member goes to the cloud, so staff can find them on the phone. The cloud id is chosen at the first send
        // and kept at once, so a retry after a failure sends to the same record.
        const cloudId = member.cloudId ?? randomUUID();
        if (!member.cloudId) this.members.setCloudId(member.id, cloudId);
        await this.upsertAccount(member, cloudId);
        await this.cloud.publishContact(cloudId, member.contact);
        // The payments go with the member, oldest first: this also catches up a member who was only ever on this PC.
        for (const payment of this.payments.listByMember(member.id).reverse()) await this.cloud.upsertPayment(paymentRow(payment, cloudId));
        return;
      }
      case 'payment': {
        const payment = this.payments.findById(item.entityId);
        const member = payment && this.members.findById(payment.memberId);
        if (payment && member?.cloudId) await this.cloud.upsertPayment(paymentRow(payment, member.cloudId));
        return;
      }
      case 'rate':
        return this.cloud.upsertRates(this.rates.all());
    }
  }

  /**
   * A member number is unique in the cloud. If staff on the phone took the same number first, this PC's member gets
   * the next free one. Only the label changes; the member's records stay linked.
   */
  private async upsertAccount(member: MemberRecord, cloudId: string): Promise<void> {
    try {
      await this.cloud.upsertAccount(accountRow(member, cloudId));
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (!/member_accounts_member_id_key|member_id.*(duplicate|unique)|(duplicate|unique).*member_id/i.test(message)) throw err;
      const memberId = this.members.nextMemberId([await this.cloud.highestMemberNumber()]);
      this.members.setMemberId(member.id, memberId);
      await this.cloud.upsertAccount(accountRow({ ...member, memberId }, cloudId));
    }
  }
}

/** Invites a member to the member app (SDD Section 4.11). */
export class MemberAccessService {
  constructor(
    private readonly cloud: ICloudMembers,
    private readonly members: MemberRepository,
    private readonly payments: PaymentRepository,
    private readonly memberService: MemberService,
  ) {}

  /**
   * Publishes the member and the payments at once, then asks the cloud to invite the email address.
   * Inviting again sends a new sign-in code instead of creating a second account.
   */
  async invite(id: number, raw: unknown): Promise<{ member: MemberRecord; status: 'invited' | 'resent' }> {
    const body = new Body(raw ?? {});
    const wanted = body.optionalEmail('email')?.toLowerCase();
    // The address the owner was looking at when they asked.
    const shown = (body.optionalEmail('replaces') ?? this.memberService.get(id).email ?? '').toLowerCase();

    // The member may have changed it in the app since: take that in before anything is sent.
    await this.memberService.refreshFromCloud();
    const member = this.memberService.get(id);
    const current = (member.email ?? '').toLowerCase();
    const change = wanted && wanted !== shown ? wanted : undefined;
    if (change && current !== shown && current !== change) {
      throw new ValidationError(`This member's email was changed to ${member.email} in the meantime. Nothing was changed: close the member, open it again and check the address.`);
    }
    const address = change ?? member.email;
    if (!address) throw new ValidationError("Add the member's email address first.");
    // Records saved before duplicates were refused: the cloud would reject them and hold up other changes.
    this.memberService.requireOwnEmail(address, id);

    const cloudId = member.cloudId ?? randomUUID();
    await this.cloud.upsertAccount(accountRow(member, cloudId));
    await this.cloud.publishContact(cloudId, member.contact);
    if (!member.cloudId) this.members.setCloudId(id, cloudId);
    for (const payment of this.payments.listByMember(id).reverse()) {
      await this.cloud.upsertPayment(paymentRow(payment, cloudId));
    }

    const result = await this.cloud.invite(cloudId, change ? { email: change, replaces: current } : undefined);
    if (change) this.members.setEmail(id, change);
    this.members.setInvited(id, cloudId, result.invitedAt);
    return { member: this.memberService.get(id), status: result.status };
  }
}

/**
 * Brings members' own changes from the phone (contact number, photo) into the desktop's member records, which stay the
 * source of truth. Runs before each timed publish. A photo set on the phone replaces the desk's photo; removing it on
 * the phone keeps the desk's photo. One member's failure does not stop the others.
 */
export class MemberSelfChangeService {
  constructor(
    private readonly cloud: ICloudMembers,
    private readonly members: MemberRepository,
  ) {}

  async pull(): Promise<void> {
    const rows = await this.cloud.selfChanges();
    let firstError: unknown;
    for (const row of rows) {
      try {
        await this.apply(row);
      } catch (err) {
        firstError ??= err;
      }
    }
    if (firstError) throw firstError;
  }

  private async apply(row: MemberSelfChange): Promise<void> {
    const member = this.members.findByCloudId(row.accountId);
    if (!member) return;

    if (row.contactChangedAt) {
      const contact = (row.contact ?? '').trim();
      // The database checks the same rule; this guards against an older copy of it.
      if (contact === '' || !contactProblem(contact)) this.members.setContact(member.id, contact);
      await this.cloud.clearChangeMark(row.accountId, 'contact', row.contactChangedAt);
    } else if (row.contact === null && member.contact) {
      // Invited before contact numbers were sent: give the cloud copy the desk's number.
      await this.cloud.publishContact(row.accountId, member.contact);
    }

    if (row.avatarChangedAt) {
      if (row.avatarPath) {
        const bytes = await this.cloud.downloadAvatar(row.avatarPath);
        this.members.setPhoto(member.id, `data:image/jpeg;base64,${bytes.toString('base64')}`);
      }
      await this.cloud.clearChangeMark(row.accountId, 'avatar', row.avatarChangedAt);
    }
  }
}

/**
 * Copies down what staff add on the phone: new members and renewals. The cloud rows are marked as applied afterwards,
 * so each is read once; applying is safe to repeat because a payment is found again by its id. A renewal moves the
 * member's plan and end date only when it ends later than the desk's own record, so an older one never shortens a plan.
 */
export class StaffEntryService {
  constructor(
    private readonly database: AppDatabase,
    private readonly cloud: ICloudMembers,
    private readonly members: MemberRepository,
    private readonly payments: PaymentRepository,
    private readonly clock: IClock,
    /** Sends the member to the cloud again, after the desk changed something the phone also holds. */
    private readonly republish: (member: MemberRecord) => Promise<void>,
  ) {}

  private running: Promise<void> | null = null;

  /** One run at a time: a call made while a run is in progress joins that run, so a row is never applied twice at once. */
  pull(): Promise<void> {
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(): Promise<void> {
    const waiting = await this.cloud.waitingForDesk();
    let firstError: unknown;
    const attempt = async (work: () => Promise<void> | void) => {
      try {
        await work();
        return true;
      } catch (err) {
        firstError ??= err;
        return false;
      }
    };

    const taken = waiting.accounts.map((a) => a.memberId);
    const appliedAccounts: string[] = [];
    for (const account of waiting.accounts) {
      if (await attempt(() => this.applyAccount(account, taken))) appliedAccounts.push(account.id);
    }
    await this.cloud.markApplied('accounts', appliedAccounts, new Map(waiting.accounts.map((a) => [a.id, a.email])));

    const appliedPayments: string[] = [];
    for (const payment of waiting.payments) {
      // A payment whose member is not here yet waits for the next run.
      if (!this.members.findByCloudId(payment.accountId)) continue;
      if (await attempt(() => this.applyPayment(payment))) appliedPayments.push(payment.id);
    }
    await this.cloud.markApplied('payments', appliedPayments);

    if (firstError) throw firstError;
  }

  private async applyAccount(account: DeskAccount, takenNumbers: readonly string[]): Promise<void> {
    const existing = this.members.findByCloudId(account.id);
    if (existing) {
      // A renewal arrives as a payment; the account row only matters here when staff added or changed the email address.
      if (account.email && account.email.toLowerCase() !== existing.email?.toLowerCase()) this.members.setEmail(existing.id, account.email);
      return;
    }

    // The same number on this PC for a member the cloud has not accepted yet (the cloud never holds two members with one
    // number, so it cannot be this member's own record): this PC's member takes the next free number.
    const clash = this.members.findByMemberId(account.memberId);
    if (clash) {
      this.members.setMemberId(clash.id, this.members.nextMemberId(takenNumbers));
      await this.republish(this.members.findById(clash.id)!);
    }

    const created = this.members.insert({
      memberId: account.memberId,
      name: account.name,
      contact: account.contact,
      email: account.email,
      plan: account.plan,
      status: MemberStatusPolicy.statusFor(account.joinedDate, account.expiryDate, formatDate(this.clock.now())),
      joinedDate: account.joinedDate,
      expiryDate: account.expiryDate,
      address: '',
      photo: null,
    });
    this.members.setCloudId(created.id, account.id);
    if (account.invitedAt) this.members.setInvited(created.id, account.id, account.invitedAt);
  }

  private async applyPayment(row: MemberPaymentRow): Promise<void> {
    const member = this.members.findByCloudId(row.accountId)!;
    if (this.payments.findById(row.id)) return;

    let renewed = false;
    this.database.transaction(() => {
      this.payments.insert({
        id: row.id,
        memberId: member.id,
        receiptNo: row.receiptNo,
        amount: row.amount,
        plan: row.plan,
        periodStart: row.periodStart,
        periodEnd: row.periodEnd,
        // The cloud keeps an exact moment; the desk keeps the PC's local time without a zone.
        paidAt: formatDateTime(new Date(row.paidAt)),
      });
      if (row.periodEnd && (!member.expiryDate || row.periodEnd > member.expiryDate)) {
        this.members.setMembership(member.id, {
          plan: row.plan,
          status: MemberStatusPolicy.statusFor(member.joinedDate, row.periodEnd, formatDate(this.clock.now())),
          expiryDate: row.periodEnd,
        });
        renewed = true;
      }
    });
    if (renewed) await this.republish(this.members.findById(member.id)!);
  }
}

/** Queues every member that never reached the cloud, once at start, so members made before this version are sent too. */
export class MemberBackfill {
  constructor(
    private readonly members: MemberRepository,
    private readonly queue: (member: MemberRecord) => Promise<void>,
  ) {}

  async run(): Promise<void> {
    for (const member of this.members.listUnpublished()) await this.queue(member);
  }
}

export class AnnouncementService {
  constructor(private readonly cloud: ICloudAnnouncements) {}

  list(): Promise<Announcement[]> {
    return this.cloud.list();
  }

  post(raw: unknown): Promise<Announcement> {
    const body = new Body(raw);
    return this.cloud.post(body.string('title', 80), body.string('body', 500));
  }

  remove(id: string): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ValidationError('Invalid id.');
    return this.cloud.remove(id);
  }
}
