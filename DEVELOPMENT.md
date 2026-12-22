# Development guide

How to run, test and package the NeoFit Revenue System code. The design lives in `docs/` (SPMP, SRS, SDD); this
file only covers the code.

## Layout

```
packages/core            Shared TypeScript with no framework code: domain classes, OCR pipeline and review rules,
                         revenue engine, offline queue and sync outbox, receipt and CSV builders. Used by both apps.
apps/desktop/server      The local API (Express, SQLite, JWT, bcrypt) on 127.0.0.1, plus the Word report
apps/desktop/renderer    The desktop interface (React, Vite)
apps/desktop/electron    The desktop shell and the packaging scripts
apps/mobile              The Android phone app for staff, the owner and members (Expo, React Native)
supabase/                The cloud: SQL migrations, Row-Level Security, four Edge Functions (member-access,
                         member-desk, staff-access, send-reminders), the reminder schedule
```

Rule of thumb: business rules live in `packages/core` or in a server service, never in a screen.

## First time

```bash
npm install
```

Needs Node 22. Docker is only needed for the SQL security tests.

## Run

| What | Command |
|---|---|
| Desktop app (Electron + interface + local API) | `npm run desktop` |
| Desktop API only, with a fake cloud and sample logbook pages | `npm run dev:fake-cloud -w @neofit/desktop-server` |
| Desktop interface in a browser | `npm run dev -w @neofit/desktop-renderer` (open http://localhost:5173) |
| Phone app | `cd apps/mobile`, copy `.env.example` to `.env`, then `npm start` |
| Phone app preview in a browser (development only), with a fake Supabase | `node apps/mobile/dev/fake-supabase.mjs`, then in `apps/mobile`: `EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321 EXPO_PUBLIC_SUPABASE_ANON_KEY=dev npx expo start --web` |

The installed desktop app signs in with the gym owner's Supabase account (the same email and password as the phone),
checked online, with the last confirmed password working offline. A development run without the cloud keys asks once
for a local administrator's email and password instead. The desktop fake cloud (`dev:fake-cloud`) and the phone's fake
Supabase accept `owner@neofit.test`, `staff@neofit.test` and `member@neofit.test` with the password `test-pass-1234`;
only the owner can sign in on the desktop.

## Connect the real cloud

Follow `supabase/README.md` (project, SQL, owner account, functions, reminder schedule). Run every file in
`supabase/migrations/` in order, and deploy all four functions, including `member-desk`. Then:

- **Desktop:** add a `cloud` section to `neofit-config.json` in the app's data folder.
- **Phone:** fill in `apps/mobile/.env`.

Without these the desktop works offline, and the Logbook, invites and announcements explain what is missing.

## Test

```bash
npm test                              # every workspace
npm run typecheck                     # every workspace
npm run test:rls -w @neofit/supabase  # the SQL security rules, on a throwaway Postgres in Docker
```

| Suite | Tests | What it covers |
|---|---|---|
| `packages/core` | 87 | domain rules, OCR pipeline and fallback, review flags, revenue de-duplication and speed, offline queue, outbox, owner stats, receipts, CSV |
| `apps/desktop/server` | 201 | API routes, owner sign-in (online and offline) and emailed reset code, members and payments, entries staff make on the phone, members' own changes, logbook, publishing, the Word report, hardening, and one end-to-end story across phone, cloud and desktop |
| `apps/desktop/renderer` | 25 | API client, formatting, chart axis, input validation |
| `apps/mobile` | 119 | configuration, sign-in, email codes and passwords, member screens' logic, front-desk member work, history, profile rules |
| `supabase` (functions) | 33 | the rules of the Edge Functions, reminder messages and dates |
| `supabase` (`test:rls`) | 176 | Row-Level Security policies, guard triggers and hardening checks, run on real Postgres |

## Package the desktop app

```bash
npm run build:desktop           # bundles the API (esbuild) and builds the interface (Vite)
npm run pack:desktop            # then an unpacked app: apps/desktop/electron/dist/win-unpacked
npm run dist:desktop            # then the Windows installer
```

Packaging runs in `apps/desktop/electron/.stage`, a folder of its own. Do not run electron-builder inside the
workspace: it prunes the shared `node_modules`.

## Release

- **Desktop:** raise `version` in `apps/desktop/electron/package.json`, run `npm run dist:desktop`, then publish a GitHub
  release named `v<version>` with the installer, its `.blockmap` file and `latest.yml` from `apps/desktop/electron/dist`.
  Installed copies update themselves from that release (`electron-updater`).
- **Phone, over the air:** in `apps/mobile`, run `npm run publish:update -- "What changed"`. It raises the update number
  and publishes to the `preview` channel.
- **Phone, new APK:** needed when native code or app settings change. Build it with the `preview` profile in
  `apps/mobile/eas.json`.

## Requirements traceability

| Requirement | Where it is built | Checked by |
|---|---|---|
| FR-01 Sign-in and roles | `AuthService` (desktop server, phone), `RootNavigator` | server API tests, RLS tests; phone screens in a browser |
| FR-02 Page capture | `CameraScreen`, `ScanLimiter` | limiter tests; **needs a real phone** |
| FR-03 Hybrid OCR | `OcrPipeline`, `GeminiOcrEngine`, `MlKitOcrEngine`, `OcrParser` | core tests; **Gemini and ML Kit need a real phone and key** |
| FR-04 Review and flags | `ReviewSession`, `RateValidator`, `ReviewScreen` | core tests, journey test |
| FR-05 Offline queue | `OfflineQueue`, `LogbookSaver` | core tests, journey test |
| FR-06 Owner monitoring | `OwnerStats`, owner screens, CSV export | core tests; screens in a browser |
| FR-07 Staff accounts | `StaffManagementScreen`, desktop Staff view, `StaffService`, `staff-access` function, `profiles` policies | server, function and RLS tests |
| FR-08 Members and invites | `MemberService`, `MemberAccessService`, `StaffEntryService`, phone Members screens, `member-access` and `member-desk` functions | server, function and RLS tests, journey test |
| FR-09 Rates and announcements | `RateService`, `AnnouncementService` | server tests |
| FR-10 Logbook management | `LogbookService`, Logbook view | server tests |
| FR-11 Revenue and reports | `RevenueEngine`, `NameMatcher`, `WordRevenueReport` | core and server tests, journey test |
| FR-12 Member sign-in and status | `MemberHomeScreen`, `MembershipSummary` | core and mobile tests; screens in a browser |
| FR-13 Payments and receipts | `MemberPaymentsScreen`, `ReceiptScreen`, `receiptHtml` | core tests; PDF and share **need a real phone** |
| FR-14 Renewal reminders | `send-reminders` function, `NotificationService` | function logic tests; **push delivery needs Firebase set up and a real phone** |

## Still to do

- Set up Firebase for push reminders (the FCM V1 key uploaded to Expo), then build a new APK.
- Check on a real Android phone what the automated tests cannot: camera, ML Kit, Gemini, gallery import, PDF and share.
- Move the Gemini call behind an Edge Function: a key inside the app can be extracted.
- Electron 33 runs Node 20, which `@supabase/supabase-js` is about to stop supporting; move to a newer Electron
  (Node 22) when convenient.
