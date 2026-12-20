import { PlanParser, ValidationError, type IClock } from '@neofit/core';
import { ConflictError, NotFoundError } from '../errors';
import type { MemberRecord, PaymentRecord } from '../models';
import type { MemberRepository } from '../repositories/MemberRepository';
import type { AppDatabase } from '../database/AppDatabase';
import { addDays, formatDate, formatDateTime } from '../util/dates';
import { Body } from '../util/validate';
import type { CloudSyncCoordinator } from './CloudSyncCoordinator';
import { MemberStatusPolicy } from './MemberStatusPolicy';
import { PaymentService } from './PaymentService';

/** A photo longer than this (about 60 KB of picture) is not sent with the whole list, only with its own member. */
const PHOTO_IN_LIST_MAX_CHARS = 80_000;

export interface MemberSummary {
  total: number;
  active: number;
  expiringSoon: number;
  expired: number;
  pending: number;
}

/** Adding, editing, renewing and deleting members (SDD Section 4.7). */
export class MemberService {
  constructor(
    private readonly database: AppDatabase,
    private readonly members: MemberRepository,
    private readonly payments: PaymentService,
    private readonly cloud: CloudSyncCoordinator,
    private readonly clock: IClock,
  ) {}

  /** Lists the members for the screen (large photos left out, see MemberRepository.listForScreen); status is brought up to date first. */
  list(): MemberRecord[] {
    const today = this.today();
    return this.members.listForScreen(PHOTO_IN_LIST_MAX_CHARS).map((m) => this.refreshStatus(m, today));
  }

  get(id: number): MemberRecord {
    const member = this.members.findById(id);
    if (!member) throw new NotFoundError('Member not found.');
    return this.refreshStatus(member, this.today());
  }

  summary(): MemberSummary {
    const all = this.list();
    const count = (s: MemberRecord['status']) => all.filter((m) => m.status === s).length;
    return {
      total: all.length,
      active: count('Active'),
      expiringSoon: count('Expiring Soon'),
      expired: count('Expired'),
      pending: count('Pending'),
    };
  }

  paymentsOf(id: number): PaymentRecord[] {
    this.get(id);
    return this.payments.listForMember(id);
  }

  /** Adds a member and records the first payment, together or not at all. */
  async create(raw: unknown): Promise<{ member: MemberRecord; payment: PaymentRecord }> {
    // Staff may have added members on the phone: take them in first, so the new member's number is free.
    await this.cloud.refresh();
    const body = new Body(raw);
    const plan = PlanParser.parse(body.string('plan', 60)).toString();
    const planParsed = PlanParser.parse(plan);
    const start = body.optionalDate('joinedDate') ?? this.today();
    const coverage = PaymentService.coverage(planParsed.period, start);
    const amount = body.optionalNumber('amount');
    const paidAt = formatDateTime(this.clock.now());

    const { member, payment } = this.database.transaction(() => {
      const created = this.members.insert({
        memberId: this.members.nextMemberId(),
        name: body.personName('name', 100),
        contact: body.contactNumber('contact', 20),
        email: this.ownEmail(body.email('email')),
        plan,
        status: MemberStatusPolicy.statusFor(start, coverage.end, this.today()),
        joinedDate: start,
        expiryDate: coverage.end,
        address: body.optionalString('address', 150) ?? '',
        photo: body.optionalString('photo', 2_800_000) ?? null,
      });
      return { member: created, payment: this.payments.record(created, plan, coverage, paidAt, amount) };
    });

    await this.queueMember(member);
    await this.queuePayment(member, payment);
    return { member, payment };
  }

  /** Edits a member's details. Dates and plan change only through renewal, unless sent explicitly. */
  async update(id: number, raw: unknown): Promise<MemberRecord> {
    // Staff may have changed this member's email on the phone: take that in first, so this edit is not undone by it.
    const form = new Body(raw);
    // The address the form showed when it was opened (the screen may be older than this PC's copy).
    const shownEmail = (form.has('replaces') ? (form.optionalString('replaces', 255) ?? '') : (this.get(id).email ?? '')).toLowerCase();
    await this.cloud.refresh();
    const current = this.get(id);
    const body = new Body(raw);
    const plan = body.has('plan') ? PlanParser.parse(body.string('plan', 60)).toString() : current.plan;
    const joinedDate = body.optionalDate('joinedDate') ?? current.joinedDate;
    const expiryDate = body.optionalDate('expiryDate') ?? current.expiryDate;

    const sent = body.has('email') ? body.email('email') : current.email;
    // The form sends back the address it showed: that is not a change, even if the member has changed it since.
    const email = (sent ?? '').toLowerCase() === shownEmail ? current.email : sent;
    const emailChanged = (email ?? '').toLowerCase() !== (current.email ?? '').toLowerCase();
    if (emailChanged && (current.email ?? '').toLowerCase() !== shownEmail) {
      throw new ValidationError(`This member's email was changed to ${current.email ?? 'nothing'} in the meantime. Close the member, open it again and check the address.`);
    }
    // An invited member signs in with this address: it changes only through the invite, which checks the cloud first.
    if (emailChanged && current.invitedAt) {
      throw new ValidationError(`This member signs in with ${current.email}. To change it, open the member and type the new address in the invite box.`);
    }
    // Checked only when the address changes, so an older pair that shares one can still have other details edited.
    if (email && emailChanged) this.requireOwnEmail(email, id);

    this.members.update(id, {
      name: body.has('name') ? body.personName('name', 100) : current.name,
      contact: body.has('contact') ? body.contactNumber('contact', 20) : current.contact,
      email,
      plan,
      status: MemberStatusPolicy.statusFor(joinedDate, expiryDate, this.today()),
      joinedDate,
      expiryDate,
      address: body.optionalString('address', 150) ?? current.address,
      photo: body.has('photo') ? (body.optionalString('photo', 2_800_000) ?? null) : current.photo,
    });
    const updated = this.get(id);
    await this.queueMember(updated);
    return updated;
  }

  /** Takes in what staff and members changed on their phones. */
  refreshFromCloud(): Promise<void> {
    return this.cloud.refresh();
  }

  /**
   * Renews a member. The new period starts the day after the current one ends,
   * or today if the plan has already expired.
   */
  async renew(id: number, raw: unknown): Promise<{ member: MemberRecord; payment: PaymentRecord }> {
    // Staff may have renewed this member on the phone: take that in first, so the new period follows it.
    await this.cloud.refresh();
    const current = this.get(id);
    const body = new Body(raw ?? {});
    // The screen says which end date it showed. If the member was renewed since (a double click, a second window, a
    // retry), this renewal is refused instead of adding another period and another payment.
    if (body.has('expectedExpiry') && (body.optionalDate('expectedExpiry') ?? null) !== current.expiryDate) {
      throw new ConflictError(`${current.name} was renewed or changed in the meantime. Close this window, open the member again and check before renewing.`);
    }
    const plan = body.has('plan') ? PlanParser.parse(body.string('plan', 60)).toString() : current.plan;
    const today = this.today();
    const start = current.expiryDate && current.expiryDate >= today ? addDays(current.expiryDate, 1) : today;
    const coverage = PaymentService.coverage(PlanParser.parse(plan).period, start);
    const paidAt = formatDateTime(this.clock.now());

    const payment = this.database.transaction(() => {
      const recorded = this.payments.record(current, plan, coverage, paidAt, body.optionalNumber('amount'));
      this.members.update(id, {
        name: current.name,
        contact: current.contact,
        email: current.email,
        plan,
        status: MemberStatusPolicy.statusFor(current.joinedDate, coverage.end, today),
        joinedDate: current.joinedDate,
        expiryDate: coverage.end,
        address: current.address,
        photo: current.photo,
      });
      return recorded;
    });
    const member = this.get(id);
    await this.queueMember(member);
    await this.queuePayment(member, payment);
    return { member, payment };
  }

  /**
   * Deletes a member and the member's payments. For an invited member the delete is queued
   * first, keyed by the cloud id, because the local record is gone afterwards.
   */
  async delete(id: number): Promise<void> {
    const member = this.get(id);
    if (member.cloudId) {
      await this.cloud.record({
        entity: 'member',
        operation: 'delete',
        entityId: member.cloudId,
        memberId: String(member.id),
        payload: undefined,
      });
    }
    this.members.delete(id);
  }

  /** A member signs in to the app with their email address, so no two members may share one. */
  requireOwnEmail(email: string, exceptId?: number): void {
    const other = this.members.findOtherByEmail(email, exceptId);
    if (other) {
      throw new ValidationError(`${other.name} (${other.memberId}) already uses this email address. Each member needs their own.`);
    }
  }

  private ownEmail(email: string): string {
    this.requireOwnEmail(email);
    return email;
  }

  private refreshStatus(member: MemberRecord, today: string): MemberRecord {
    const status = MemberStatusPolicy.statusFor(member.joinedDate, member.expiryDate, today);
    if (status === member.status) return member;
    this.members.setStatus(member.id, status);
    return { ...member, status };
  }

  private today(): string {
    return formatDate(this.clock.now());
  }

  private queueMember(member: MemberRecord): Promise<void> {
    return this.cloud.record({
      entity: 'member',
      operation: 'upsert',
      entityId: String(member.id),
      memberId: String(member.id),
      payload: undefined,
    });
  }

  private queuePayment(member: MemberRecord, payment: PaymentRecord): Promise<void> {
    return this.cloud.record({
      entity: 'payment',
      operation: 'upsert',
      entityId: payment.id,
      memberId: String(member.id),
      payload: undefined,
    });
  }
}
