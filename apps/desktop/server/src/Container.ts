import {
  MemberSync,
  RevenueEngine,
  SyncOutbox,
  SystemClock,
  type IClock,
  type ICloudPublisher,
} from '@neofit/core';
import type { ICloud } from './cloud/ports';
import { SupabaseCloud } from './cloud/SupabaseCloud';
import type { ServerConfig } from './config/ServerConfig';
import { AppDatabase } from './database/AppDatabase';
import { CloudNotConfiguredError } from './errors';
import { LogbookBackupRepository } from './repositories/LogbookBackupRepository';
import { MemberRepository } from './repositories/MemberRepository';
import { PaymentRepository } from './repositories/PaymentRepository';
import { RateRepository } from './repositories/RateRepository';
import { SettingsRepository } from './repositories/SettingsRepository';
import { SqliteOutboxStore } from './repositories/SqliteOutboxStore';
import { UserRepository } from './repositories/UserRepository';
import { AuthService } from './services/AuthService';
import { CloudSyncCoordinator } from './services/CloudSyncCoordinator';
import { LogbookService } from './services/LogbookService';
import type { MemberRecord } from './models';
import { AnnouncementService, CloudPublisher, MemberAccessService, MemberBackfill, MemberSelfChangeService, StaffEntryService } from './services/MemberCloudServices';
import { MemberService } from './services/MemberService';
import { PaymentService } from './services/PaymentService';
import { RateService } from './services/RateService';
import {
  CompositeRevenueSource,
  EmptyLogbookRecords,
  RevenueService,
  type ILogbookRecords,
} from './services/RevenueService';
import { BcryptHasher, TokenService, type IPasswordHasher } from './services/security';
import { SettingsService } from './services/SettingsService';
import { GymInfoService } from './services/GymInfoService';
import { StaffService } from './services/StaffService';
import { EmailResetService } from './services/EmailResetService';
import { SupabaseOwnerVerifier, type IOwnerVerifier } from './cloud/OwnerVerifier';

/** Parts that can be replaced: tests use fast hashing, a fixed clock and a fake cloud. */
export interface ContainerOverrides {
  clock?: IClock;
  hasher?: IPasswordHasher;
  /** A replacement for the Supabase cloud. */
  cloud?: ICloud;
  /** Logbook source used when there is no cloud. */
  logbook?: ILogbookRecords;
  publisher?: ICloudPublisher;
  onSyncError?: (error: unknown) => void;
  /** A replacement for the Supabase owner account check (sign-in and the email-code reset). */
  ownerVerifier?: IOwnerVerifier;
}

/** Composition root: builds every object once and wires them together. */
export class Container {
  readonly clock: IClock;
  readonly database: AppDatabase;
  readonly tokens: TokenService;
  readonly auth: AuthService;
  readonly emailReset: EmailResetService;
  readonly members: MemberService;
  readonly rates: RateService;
  readonly revenue: RevenueService;
  readonly settings: SettingsService;
  readonly cloud: CloudSyncCoordinator;
  /** Brings members' phone changes into the desktop; present only with a cloud connection. */
  readonly memberSelfChanges?: MemberSelfChangeService;
  /** Copies down members and renewals that staff entered on the phone; present only with a cloud connection. */
  readonly staffEntries?: StaffEntryService;

  /** Present only when the cloud connection is configured. */
  private readonly cloudServices?: {
    logbook: LogbookService;
    memberAccess: MemberAccessService;
    announcements: AnnouncementService;
    gymInfo: GymInfoService;
    staff: StaffService;
  };

  constructor(
    readonly config: ServerConfig,
    overrides: ContainerOverrides = {},
  ) {
    this.clock = overrides.clock ?? new SystemClock();
    this.database = new AppDatabase(config.dbPath);

    const memberRepo = new MemberRepository(this.database);
    const paymentRepo = new PaymentRepository(this.database);
    const rateRepo = new RateRepository(this.database);

    const remote: ICloud | undefined = overrides.cloud ?? (config.cloud ? new SupabaseCloud(config.cloud) : undefined);
    const publisher: ICloudPublisher | undefined =
      overrides.publisher ?? (remote ? new CloudPublisher(remote.members, memberRepo, paymentRepo, rateRepo) : undefined);

    const outbox = new SyncOutbox(new SqliteOutboxStore(this.database), publisher ?? neverPublishes);
    // Every member goes to the cloud when it is connected, so staff on the phone can find them.
    const memberSync = new MemberSync(outbox, { isInvited: async () => publisher !== undefined });
    const selfChanges = remote ? new MemberSelfChangeService(remote.members, memberRepo) : undefined;
    this.memberSelfChanges = selfChanges;
    const queueMember = (m: MemberRecord) =>
      this.cloud.record({ entity: 'member', operation: 'upsert', entityId: String(m.id), memberId: String(m.id), payload: undefined });
    const staffEntries = remote ? new StaffEntryService(this.database, remote.members, memberRepo, paymentRepo, this.clock, queueMember) : undefined;
    this.staffEntries = staffEntries;
    const pullAll =
      selfChanges && staffEntries
        ? async () => {
            // Both run, so a problem with one kind of change does not hide the other.
            const results = await Promise.allSettled([selfChanges.pull(), staffEntries.pull()]);
            const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
            if (failed) throw failed.reason;
          }
        : undefined;
    const backfill = remote ? new MemberBackfill(memberRepo, queueMember) : undefined;
    this.cloud = new CloudSyncCoordinator(memberSync, publisher !== undefined, overrides.onSyncError, pullAll, backfill && (() => backfill.run()));

    this.tokens = new TokenService(config.jwtSecret, config.tokenTtl);
    const userRepo = new UserRepository(this.database);
    const hasher = overrides.hasher ?? new BcryptHasher();
    // With the gym's cloud keys (the installed app) the desktop signs in with the owner's cloud account.
    const keys = config.authKeys;
    const owner = overrides.ownerVerifier ?? (keys ? new SupabaseOwnerVerifier(keys) : undefined);
    const savedCloudLogin = () => config.cloud && { ownerEmail: config.cloud.ownerEmail, ownerPassword: config.cloud.ownerPassword };
    this.auth = new AuthService(userRepo, hasher, this.tokens, () => this.clock.now().getTime(), owner, savedCloudLogin);
    this.emailReset = new EmailResetService(owner, this.auth);
    this.rates = new RateService(rateRepo, this.cloud);
    this.members = new MemberService(
      this.database,
      memberRepo,
      new PaymentService(paymentRepo, rateRepo),
      this.cloud,
      this.clock,
    );
    this.settings = new SettingsService(new SettingsRepository(this.database));

    let logbookSource: ILogbookRecords = overrides.logbook ?? new EmptyLogbookRecords();
    if (remote) {
      const logbook = new LogbookService(remote.logbook, new LogbookBackupRepository(this.database), this.clock);
      this.cloudServices = {
        logbook,
        memberAccess: new MemberAccessService(remote.members, memberRepo, paymentRepo, this.members),
        announcements: new AnnouncementService(remote.announcements),
        gymInfo: new GymInfoService(remote.gymInfo),
        staff: new StaffService(remote.staff),
      };
      logbookSource = logbook;
    }
    this.revenue = new RevenueService(
      new RevenueEngine(new CompositeRevenueSource(logbookSource, paymentRepo)),
      logbookSource,
    );
  }

  get cloudConfigured(): boolean {
    return this.cloudServices !== undefined;
  }

  /** The cloud-backed services; each call throws a 503 error when the cloud is not set up. */
  get logbook(): LogbookService {
    return this.needCloud().logbook;
  }
  get memberAccess(): MemberAccessService {
    return this.needCloud().memberAccess;
  }
  get announcements(): AnnouncementService {
    return this.needCloud().announcements;
  }
  get gymInfo(): GymInfoService {
    return this.needCloud().gymInfo;
  }
  get staff(): StaffService {
    return this.needCloud().staff;
  }

  /** First-run work: official rates, and the local administrator account of a development run. */
  async initialize(): Promise<void> {
    this.rates.ensureSeeded();
    await this.auth.seedAdmin(this.config.adminEmail, this.config.adminPassword);
  }

  close(): void {
    this.cloud.stop();
    this.database.close();
  }

  private needCloud() {
    if (!this.cloudServices) throw new CloudNotConfiguredError();
    return this.cloudServices;
  }
}

/** Placeholder publisher: the outbox only publishes when a real one is configured. */
const neverPublishes: ICloudPublisher = {
  async publish() {
    throw new Error('No cloud publisher is configured.');
  },
};
