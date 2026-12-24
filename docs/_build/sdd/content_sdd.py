# -*- coding: utf-8 -*-
"""Content of the Software Design Description (IT 428 SDD template, IEEE 1016-2009)."""

SYSTEM = "Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym"
TITLE_LINES = ["Revenue Collection and Monitoring System with AI-Integrated", "Logbook Scanning for NeoFit Fitness Gym"]  # header
TITLE_PAGE_LINES = ["Revenue Collection and Monitoring System", "with AI-Integrated Logbook Scanning", "for NeoFit Fitness Gym"]  # title page
DOC_TITLE = "Software Design Description"
INFO = [
    ("Document Version", "1.0"),
    ("Date", "September 27, 2026"),
    ("Prepared By", "Jay Mark A. Reños, Liza Mae C. Sugala, Rusel R. Portes, Efren S. Cabudbud Jr., Carl Vey P. Sente, Rayla G. Lanaza"),
    ("Technical Adviser", "Eric Bulala"),
    ("Subject Adviser", "Clark Kevin V. Villamor, MIT — Head, College of Computer Studies"),
    ("Client", "NeoFit Fitness Gym"),
]
ORG = ["College of Computer Studies", "Trinidad Municipal College"]

FIGURES, TABLES = {}, {}
FIG_ORDER, TAB_ORDER = [], []


def fig(key, name, path, width):
    label = f"Figure {len(FIG_ORDER) + 1}.0"
    FIGURES[key] = dict(label=label, name=name, path=path, width=width)
    FIG_ORDER.append(key)
    return ("figure", key)


def tab(key, name, widths, header, rows, **opts):
    label = f"Table {len(TAB_ORDER) + 1}.0"
    TABLES[key] = dict(label=label, name=name, widths=widths, header=header, rows=rows, **opts)
    TAB_ORDER.append(key)
    return ("table", key)


DICT_W = [1.45, 1.15, 0.8, 3.1]
DICT_H = ["Fieldname", "Data Type", "Length", "Description"]


def dtab(key, table, desc, pk, fk, rows):
    """Data dictionary of one table (HRIS SDD layout)."""
    return tab(key, f"{table} Table", DICT_W, DICT_H, rows,
               meta=[("Table Name", table), ("Description", desc), ("Primary Key", pk), ("Foreign Key", fk)])


def ref(key):
    return FIGURES[key]["label"] if key in FIGURES else TABLES[key]["label"]


DOC = []
add = DOC.append

# ============================ 1. Introduction ============================
add(("h1", "Introduction"))
add(("p", "This Software Design Description (SDD) explains how the Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym is built to satisfy the requirements in the Software Requirements Specification (SRS). It presents the architecture of the system, the classes and modules of each part, the design of the databases, the interaction of the components in each main function, and the design of the user interfaces. The SRS states what the system must do; this document states how it does it, and the Software Test Document (STD) will verify the result."))
add(("p", "NeoFit Fitness Gym records every member visit and payment by hand in a paper logbook, one “name – amount” line per entry, and these pages are its only record. The revenue for a day, a month or a year must be added up by hand, page by page, which is slow and error-prone: misread amounts and lines written twice go unnoticed, and the owner has no timely view of the gym's income. Encoding the logbook into a system by hand would be just as slow and tiring, line by line. Paper records are also hard to search and easy to lose. The design in this document turns each photographed logbook page into checked, structured records that the system can total, search and report on automatically, while the front desk keeps writing in the logbook as it does today. Invited members can also see their own membership, payments and receipts in the mobile application, and they are reminded to renew before their plans expire."))
add(("p", "The design will guide the development of the system in the three iterations planned in the Software Project Management Plan (SPMP). The screens in Section 5 are the interface designs of the planned system, shown with sample data."))

add(("h2", "Purpose"))
add(("p", "The purpose of this document is to describe the design of the system in enough detail for the development team to build it and for the testing team to verify it. It gives the Lead Developer and the Database and QA Lead a shared picture of the components, data and interactions of the system; it gives the UI/UX Designer the screen designs to follow; and it gives the advisers, the panel and NeoFit Fitness Gym a way to confirm that the planned system meets the approved requirements before development is completed."))

add(("h2", "Scope"))
add(("p", "This document covers the whole of the Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning, which consists of three parts:"))
add(("bullets", [
    "**Mobile application** (React Native, Expo, TypeScript) for the staff, the owner and invited members. It captures logbook pages, reads them with a two-tier OCR engine (Google Gemini 2.5 Flash online, Google ML Kit offline), checks the amounts against NeoFit's rates, saves confirmed pages or queues them while offline, lets the staff add and renew members, and shows the owner the revenue, the upload history and the staff accounts. Its member screens show each member their own membership, payments and receipts, the rates and the announcements, and receive the renewal reminders. It is installed from an APK file on the system's download page and receives later changes as over-the-air updates.",
    "**Desktop application** (Electron, React, Vite, with a local Express API and a SQLite database) for the administrator at the gym's Windows computer. It manages members, their payments, rates, announcements, the gym information, staff accounts and logbook entries, publishes the member records to the cloud, takes in what the phones change, and computes revenue analytics and Word reports. It signs the administrator in with the gym owner's account, keeps the administrator signed in when asked, and updates itself.",
    "**Supabase cloud database** (PostgreSQL, Auth, Row-Level Security and Edge Functions), the shared record that connects the two applications and the members. Its Edge Functions manage the member and staff sign-in accounts, record the members and payments that staff enter on the phone, and send the daily renewal reminders; private Storage holds the profile photos.",
]))
add(("p", "The design addresses the functional requirements and the non-functional requirements of the SRS. It is limited to one gym branch and to the Android and Windows platforms. The external services it relies on, the Gemini API, ML Kit, Supabase, the Expo Push Service and Firebase Cloud Messaging, are described only through the interfaces that the system uses."))

add(("h2", "Definitions, Acronyms, and Abbreviations"))
add(("p", "The table below defines the terms, acronyms and abbreviations used in this document. Terms already defined in the SRS keep the same meaning here."))
add(tab("terms", "Definition of Terms", [2.0, 4.5], ["Terms", "Definition"], [
    ["The system", "The Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym, described in this document."],
    ["SDD", "Software Design Description. This document."],
    ["SRS", "Software Requirements Specification. The document that states the requirements of the system."],
    ["Logbook", "The paper notebook in which the gym staff handwrite the daily member visits and payments, one “name – amount” line per entry."],
    ["Logbook Scanning", "Photographing a logbook page so that AI reads its entries, instead of encoding them by hand."],
    ["Upload", "One captured logbook page together with the entries saved from it; a row of the logbook_uploads table."],
    ["Entry", "One line of the logbook: a member name and, when written, a payment amount; a row of the logbook_entries table."],
    ["OCR", "Optical Character Recognition. Technology that converts the text in an image into machine-readable text."],
    ["Gemini 2.5 Flash", "A multimodal AI model by Google, used through the Gemini API to read logbook pages when the phone is online."],
    ["ML Kit", "Google's on-device machine learning library, used to read logbook pages when the phone is offline."],
    ["Rate Table", "NeoFit's official price list: regular or student/senior plan, with or without treadmill, per month, half-month or day."],
    ["Offline Queue", "Storage on the phone that holds confirmed pages until they can be uploaded to the cloud database."],
    ["Reconciliation", "Combining the revenue from the logbook scans and the member payments so that each payment is counted only once."],
    ["Member Screens", "The part of the mobile application for invited gym members: Home, Payments, Rates and announcements, and Account."],
    ["Invite", "An email sent by Supabase Auth, at the request of the administrator or a staff member, that gives a member a sign-in account and contains a one-time code."],
    ["Email Code", "A one-time number that Supabase Auth emails to an invited member or a staff or owner account, used to sign in for the first time or after the password is forgotten. It works once and expires after one hour."],
    ["Receipt", "The record of one member payment, with a receipt number in the form YYYY-MMDD-NN, or YYYY-MMDD-Snn when staff record it on the phone. It acknowledges the payment and is not an official receipt of the Bureau of Internal Revenue (BIR)."],
    ["Renewal Reminder", "A push notification that tells a member that the plan expires in 7, 3 or 1 days."],
    ["Push Token", "The address of one phone in the Expo Push Service, used to send it push notifications."],
    ["Expo Push Service", "The notification service of the Expo platform, which delivers push notifications to Android phones."],
    ["Firebase Cloud Messaging (FCM)", "The Google service through which the Expo Push Service delivers push notifications to Android phones."],
    ["Edge Function", "A small program that runs inside Supabase, on request or on a schedule. The system uses four: member-access, member-desk, staff-access and send-reminders."],
    ["pg_cron", "The PostgreSQL job scheduler that Supabase uses to run the send-reminders function every day."],
    ["Outbox", "The sync_outbox table on the desktop, which lists the changes to members, payments and rates that still have to be published to the cloud database."],
    ["Architecture", "The overall structure of the system: its parts, their responsibilities and how they communicate."],
    ["Class Diagram", "A UML diagram that shows the classes or modules of a system, their attributes and operations, and their relationships."],
    ["Sequence Diagram", "A UML diagram that shows the messages exchanged by participants, in time order, to carry out one function."],
    ["ERD", "Entity-Relationship Diagram. A diagram of the tables of a database and the relationships between them."],
    ["Stereotype", "A UML label in guillemets, such as «screen» or «module», that states the kind of element shown."],
    ["API", "Application Programming Interface. A defined way for one program to request services or data from another."],
    ["REST", "Representational State Transfer. A style of web API in which resources are read and changed with HTTP methods such as GET, POST, PUT and DELETE."],
    ["JWT", "JSON Web Token. A signed token that proves a user has signed in; the desktop API accepts requests only with a valid token."],
    ["bcrypt", "A password-hashing function. The desktop application stores only bcrypt hashes of passwords."],
    ["RLS", "Row-Level Security. A PostgreSQL feature that restricts which rows each user may read or change."],
    ["PK / FK / UK", "Primary key, foreign key and unique key of a database table."],
    ["UUID", "Universally Unique Identifier. A 128-bit identifier, written as 36 characters, used as the key of the cloud tables."],
    ["CSV", "Comma-Separated Values. A plain-text file format for tabular data."],
    ["UI", "User Interface."],
]))

add(("h2", "References"))
add(("refs", [
    "IEEE, “IEEE Std 1016-2009: IEEE Standard for Information Technology – Systems Design – Software Design Descriptions.” 2009.",
    "Capstone Project Team, “Software Requirements Specification for the Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym,” Trinidad Municipal College, October 2026.",
    "Capstone Project Team, “Software Project Management Plan for the Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym,” Trinidad Municipal College, October 2026.",
    "Object Management Group, “OMG Unified Modeling Language (OMG UML), Version 2.5.1.” December 2017.",
    "Google, “Gemini API Documentation.” Web. https://ai.google.dev/gemini-api/docs Accessed 2026.",
    "Google, “ML Kit Text Recognition v2.” Web. https://developers.google.com/ml-kit/vision/text-recognition/v2 Accessed 2026.",
    "Supabase, “Supabase Documentation: Database, Auth and Row Level Security.” Web. https://supabase.com/docs Accessed 2026.",
    "Supabase, “Edge Functions” and “Scheduling Edge Functions.” Web. https://supabase.com/docs/guides/functions Accessed 2026.",
    "Expo, “Push notifications overview.” Web. https://docs.expo.dev/push-notifications/overview/ Accessed 2026.",
    "Google, “Firebase Cloud Messaging.” Web. https://firebase.google.com/docs/cloud-messaging Accessed 2026.",
    "Meta Platforms, Inc., “React Native Documentation.” Web. https://reactnative.dev/docs/getting-started Accessed 2026.",
    "OpenJS Foundation, “Electron Documentation.” Web. https://www.electronjs.org/docs Accessed 2026.",
    "OpenJS Foundation, “Express 5.x API Reference.” Web. https://expressjs.com/en/5x/api.html Accessed 2026.",
    "SQLite Consortium, “SQLite Documentation.” Web. https://www.sqlite.org/docs.html Accessed 2026.",
    "OWASP Foundation, “OWASP Mobile Application Security Verification Standard (MASVS).” Web. https://mas.owasp.org/MASVS/ Accessed 2026.",
    "Republic of the Philippines, “Republic Act No. 10173: Data Privacy Act of 2012.” 2012.",
]))

# ============================ 2. System Architecture ============================
add(("h1", "System Architecture"))
add(("p", "The system follows a layered client-server architecture with two client applications that share one cloud database. The mobile application turns logbook pages into records; the desktop application manages the gym's day-to-day data and turns the records into revenue analytics. Each application is divided into a presentation layer, an application logic layer and a data layer, and both rely on a small set of external services."))
add(fig("arch", "Layered Architecture of the System", "fig/arch.png", 6.5))
add(("p", "The layers in the figure have the following responsibilities:"))
add(("bullets", [
    "**Presentation layer:** the screens of the mobile application, including the member screens, and the views of the desktop application. They show data, accept input and pass every request to the application logic layer; they never access a database directly.",
    "**Application logic layer:** the services of the mobile application (authentication, OCR, parsing, rate validation, scan limit, offline queue, data access, member data and notifications) and the local API of the desktop application (authentication, members, rates, logbook synchronization, revenue engine, report export and member data publishing).",
    "**Data layer:** the Supabase cloud database, which holds the profiles, uploads and entries shared by both applications and the copies of the member records, with Storage for the profile photos and four Edge Functions; the phone's local storage, which holds the offline queue, the scan counter, the session and the last signed-in user; and the desktop's SQLite database, which holds members, their payments, rates, settings, the desktop account and the outbox of changes to publish.",
    "**External services:** the Gemini API for online reading, ML Kit for offline reading on the phone, the Expo Push Service, which delivers through Firebase Cloud Messaging, for renewal reminders, Expo EAS for Android builds and over-the-air updates, a static download page that offers the Android APK, and GitHub Releases for the desktop installer and its updates.",
]))

add(("h2", "Components and Deployment"))
add(("p", "The table below lists the deployable components of the system, the technology of each, and where it runs."))
add(tab("components", "System Components", [1.5, 1.9, 1.3, 1.8], ["Component", "Technology", "Runs On", "Responsibility"], [
    ["Mobile application", "React Native, Expo SDK, TypeScript", "Android phones of the staff, the owner and members", "Capture, reading, review and upload of pages; owner monitoring; member screens"],
    ["Online OCR", "Google Gemini API, model Gemini 2.5 Flash, JSON output", "Google Cloud", "Reads a page image and returns entries"],
    ["Offline OCR", "Google ML Kit Text Recognition", "The phone", "Reads a page image without internet access"],
    ["Cloud database", "Supabase: PostgreSQL, Auth, Row-Level Security", "Supabase Cloud", "Shared record of profiles, uploads and entries; member copies; sign-in"],
    ["Cloud functions", "Supabase Edge Functions (TypeScript), pg_cron schedule", "Supabase Cloud", "member-access: invites and removes member accounts; member-desk: adds and renews members; staff-access: adds staff accounts; send-reminders: daily renewal reminders"],
    ["Photo storage", "Supabase Storage, private avatars bucket", "Supabase Cloud", "Profile photos of members, staff and the owner"],
    ["Push notifications", "Expo Notifications, Expo Push Service, Firebase Cloud Messaging", "Expo and Google clouds, members' phones", "Delivers renewal reminders"],
    ["Desktop application", "Electron, React, Vite", "Gym's Windows computer", "Member, rate, logbook and staff views; revenue analytics; member invites and announcements"],
    ["Desktop main process", "Electron main process, safeStorage, electron-updater", "Gym's Windows computer", "Starts the local API; keeps the saved sign-in encrypted; saves the cloud connection; installs updates"],
    ["Local API", "Node.js, Express, JWT, bcrypt", "Gym's Windows computer, 127.0.0.1 on a free port", "Business rules of the desktop application"],
    ["Local database", "SQLite (better-sqlite3)", "Gym's Windows computer", "Members, payments, rates, settings, desktop account, outbox, logbook backup"],
    ["Report export", "docx document library", "Gym's Windows computer", "Word revenue report"],
    ["Distribution and updates", "APK on a static download page; Expo EAS Update; Windows installer (electron-builder); GitHub Releases", "Cloud", "Installs the applications and delivers new versions"],
]))

add(("p", "The applications reach NeoFit's devices as follows. The Android application is built with Expo EAS as an APK file, which the staff, the owner and members download from the system's download page, a static web page, and install once. Later changes to the screens and logic are published as over-the-air updates: when the application opens, it checks for an update, shows an “Updating” window while a new update downloads, and then restarts on the new version; without a connection it shows a short “Update skipped” notice, keeps the current version and checks again at the next start. Only a change to the native part of the application, such as a new device permission, needs a new APK. For that case, when the check finds no over-the-air update, the application reads a small version file on the download page and compares it with the installed version. If the page offers a newer one, a “New version available” window offers Download, which opens the download page, and Later, which closes the window until the application is opened again; the new APK is installed over the old one, without removing it first. If the version file cannot be read within 5 seconds, the application opens as usual without the window. The desktop application is installed with a Windows installer for the signed-in Windows user, where the administrator may choose the folder, with desktop and Start menu shortcuts. When it starts, it checks GitHub Releases for a newer version, downloads it in the background with a progress notice, and offers “Restart now”; the update is also installed when the application is closed. The installer carries the address and public key of the Supabase project, but never the owner's password."))

add(("h2", "Design Decisions"))
add(("p", "The following decisions shape the design. Each one answers a constraint or requirement in the SRS."))
add(("bullets", [
    "**Two-tier OCR:** Gemini 2.5 Flash reads handwriting far better than on-device OCR, but it needs internet access and has a daily quota. The mobile application therefore tries Gemini first and falls back to ML Kit on the phone whenever Gemini is unavailable or the five daily scans are used up, so that scanning never stops.",
    "**Human confirmation:** OCR output is only a proposal. Every page passes through the Review screen, where amounts that are not official rates and repeated lines are flagged, and nothing is saved until a user confirms it.",
    "**Offline first:** a confirmed page is first saved directly to the cloud database; if the phone is offline or the save fails, the page goes into the offline queue on the phone and is uploaded later. A page is removed from the queue only after the upload succeeds.",
    "**Cloud as the shared record:** the logbook data lives in Supabase so that the owner's phone and the desktop application see the same uploads. The desktop keeps its own member and rate data in SQLite so that the gym's daily operations do not depend on the internet.",
    "**Reconciliation:** the same payment can appear both in the logbook and in a member payment recorded on the desktop. The revenue engine counts the logbook totals first and skips member payments that match a logbook entry by name, so each payment is counted once.",
    "**Member copies in the cloud:** the desktop remains the source of the member records and payments. It publishes to Supabase every member and payment, together with the rates and announcements, so that staff can find and renew members on the phone and the member screens never reach the desktop database. What staff and members change on their phones is marked as waiting, and the desktop takes it in. Changes made while the computer is offline wait in an outbox and are published when the connection returns.",
    "**Invite-only member access:** public sign-up is turned off in Supabase Auth. A member account exists only after the administrator or a staff member sends an invite, members sign in with an email address and a password, which they create after signing in with a one-time email code, and Row-Level Security lets each member read only their own rows.",
    "**No online payment:** the member screens take no payments. Members pay and renew at the front desk, where the payment is recorded on the desktop or on a staff phone and then appears in the member's history with a receipt.",
    "**Staying signed in:** an expired session or no signal at launch must not look like a sign-out. The phone opens with the last confirmed identity and checks it again when the connection returns, and the desktop can keep a 30-day sign-in that is encrypted by Windows and cancelled by a version number in the users table.",
    "**One account for the owner:** the desktop signs in with the gym owner's cloud account, so the owner has one password for the phone and the desktop, and a reset by emailed code changes both. The last password the cloud confirmed is kept as a hash, so the desktop still opens without the internet.",
    "**One place hands out numbers:** members and receipts entered on phones get their numbers from database functions under a lock, so two phones can never take the same one.",
    "**Reminders from the cloud:** renewal reminders are sent by a scheduled Edge Function, not by the desktop, so that they go out every morning even when the gym's computer is turned off.",
    "**Security in depth:** access is checked in the interface (role-based navigation), in the local API (JWT on every request) and in the database (Row-Level Security), so a fault in one layer does not expose data.",
]))

add(("h2", "Class Diagrams"))
add(("p", "The class diagrams below describe the structure of each part of the system. Because the applications are written in TypeScript and JavaScript with React, not every element is a class in the strict sense, so each box carries a stereotype: «screen» is a user interface screen or view, «module» is a service or group of functions, «type» is a data structure, «table» is a database table, and «external» is a library or service outside the system. A dashed arrow means “uses”, a solid arrow means navigation or a returned value, a line with a filled diamond means composition, and a plain line means association."))

add(("h3", "Authentication and Access"))
add(fig("cd-auth", "Authentication and Access Class Diagram", "fig/cd-auth.png", 6.5))
add(("p", "AuthContext holds the session and the profile of the signed-in user and offers signIn, signOut and refreshProfile to every screen. LoginScreen collects the email and password and calls signIn, which uses Supabase Auth to verify them. After sign-in, AuthContext loads the UserProfile from the profiles table and signs the user out again if the account is disabled (is_active is false). RootNavigator reads the session and the profile: without a session it shows LoginScreen; with one, it shows StaffTabs (Scan, Members, History and Account) for the staff or OwnerTabs (Dashboard, Scan, History, Staff and Settings) for the owner. Without a session, the application opens MemberLoginScreen, which leads to LoginScreen for the staff and the owner. A member signs in with signInMember, or with an email code through requestMemberCode and verifyMemberCode; a new staff member or a forgotten staff or owner password uses the same code, followed by SetPasswordScreen. Because a member's account has no profile, AuthContext loads the member's MemberAccount from the member_accounts table, and RootNavigator shows SetPasswordScreen while a password is still needed, and otherwise MemberTabs (Home, Payments, Rates and Account). When the application opens, restore reads the saved session; if the server cannot be reached, AuthContext opens with the last confirmed identity and sets offline, and revalidate checks the sign-in again when the application returns to the foreground or the connection returns."))

add(("h3", "Logbook Capture and AI OCR"))
add(fig("cd-ocr", "Logbook Capture and AI OCR Class Diagram", "fig/cd-ocr.png", 6.3))
add(("p", "CameraScreen captures a page or imports it from the gallery, lets the user move the log date backward or forward, and asks ScanLimiter how many online scans remain (five per day, reset at 8:00 AM). ReviewScreen resizes the image and calls GeminiService, which sends it to the Gemini API with a prompt that lists NeoFit's valid amounts. If Gemini fails, times out or the daily limit is reached, ReviewScreen reads the page with ML Kit instead and passes the text to OcrParser, which cleans it into ParsedEntry rows. RateValidator flags every amount that is not an official rate. ReviewScreen owns the list of ParsedEntry rows that the user edits before confirming."))

add(("h3", "Offline Queue and Synchronization"))
add(fig("cd-sync", "Offline Queue and Synchronization Class Diagram", "fig/cd-sync.png", 6.3))
add(("p", "When the user confirms a page, ReviewScreen checks the connection with NetInfo. If the phone is online, it inserts a LogbookUpload and its LogbookEntry rows into the Supabase database. If the phone is offline or the insert fails, it stores an OfflineQueueItem, which holds the upload and its entries, in the phone's AsyncStorage through OfflineQueue. OfflineQueue.syncQueue uploads the queued items with upsert operations, so that retrying an item never creates a duplicate, and removes each item only after its upload succeeds."))

add(("h3", "Owner Monitoring"))
add(fig("cd-owner", "Owner Monitoring Class Diagram", "fig/cd-owner.png", 6.5))
add(("p", "The owner's screens read their data through DataService. DashboardScreen shows the RevenueStats for today, this week (from Monday), this month and this year, and a chart of the last seven days built from DailyRevenue items. OwnerHistoryScreen lists every upload with the staff member who scanned it and opens the entries of a selected upload. StaffManagementScreen lists the staff accounts, adds one and sends a new code through the staff-access function, and enables or disables accounts by updating is_active in the profiles table. OwnerSettingsScreen edits the owner's name, photo and password, shows the sync status, and exports the latest uploads as a CSV file."))

add(("h3", "Desktop Gym Management"))
add(fig("cd-desktop", "Desktop Gym Management Class Diagram", "fig/cd-desktop.png", 6.3))
add(("p", "The views of the desktop application never touch the database. They call ApiClient, which sends HTTP requests with the administrator's JWT to LocalApiServer, an Express server that listens only on 127.0.0.1, on a free port chosen when the application starts. LocalApiServer applies the business rules and reads and writes the SQLite database: it manages the Member records and the MemberPayment records of each member, keeps the Rate table, manages the staff accounts through the cloud, and keeps the desktop User account, the owner's, whose last confirmed password is stored as a bcrypt hash and whose session_version cancels old sign-ins. ElectronMain, the main process of the application, starts the local API, keeps a remembered sign-in encrypted in neofit-session.bin, saves the cloud connection in neofit-config.json, and checks for and installs updates; the views reach it through inter-process communication (IPC)."))

add(("h3", "Revenue Analytics"))
add(fig("cd-revenue", "Revenue Analytics Class Diagram", "fig/cd-revenue.png", 6.2))
add(("p", "RevenueEngine computes the revenue of a month or a year. It reads the members, their payments and the rates from SQLite, gets the logbook uploads and their entries through LogbookSync, and uses NameMatcher to decide whether a member payment is already recorded in the logbook. parsePlan splits a plan such as “Regular Plan - Monthly (No Treadmill)” into its category, period and treadmill option, and lookupRate finds its price. The result is a DailyBreakdown for every day of the period, which RevenueView charts and ReportExporter writes to a Word document."))

add(("h3", "Logbook Synchronization"))
add(fig("cd-logsync", "Logbook Synchronization Class Diagram", "fig/cd-logsync.png", 6.0))
add(("p", "LogbookView reads and changes the synchronized logbook through the logbook routes of the local API. The routes insert, update and delete uploads and entries in the Supabase database, and they use LogbookSync for the shared work: reading the uploads with a 60-second cache, reading the entries of a set of uploads, recomputing the number of entries and the total of an upload after each change, and mirroring every added or edited entry into the logbook_entries_backup table in SQLite."))

add(("h3", "Member Screens"))
add(fig("cd-member", "Member Screens Class Diagram", "fig/cd-member.png", 6.3))
add(("p", "MemberLoginScreen signs the member in with an email address and a password, or, for the first sign-in and a forgotten password, asks AuthContext to email a code and verifies the code that the member types. SetPasswordScreen then saves the member's new password, and MemberAccountScreen shows the member's details, changes the photo, the contact number, the email address and, after checking the current one, the password, and signs the member out. After sign-in, MemberTabs shows four tabs. MemberHomeScreen, NotificationsScreen, MemberPaymentsScreen and MemberRatesScreen read their data through MemberService, which selects only the member's own rows; Row-Level Security in the database enforces the same limit. MemberHomeScreen counts the unread notifications for its bell and opens NotificationsScreen, which records on the phone the time the member last opened it. ReceiptScreen shows one MemberPayment, saves it as a PDF file with Expo Print and shares it with Expo Sharing. NotificationService creates the “Renewal reminders” notification channel and asks for permission to show notifications after sign-in, gets the phone's push token from Expo Notifications and saves it in the member's row, and opens the Home screen when the member taps a reminder."))

add(("h3", "Member Access on the Desktop and in the Cloud"))
add(fig("cd-access", "Member Access Class Diagram", "fig/cd-access.png", 6.3))
add(("p", "The Members and Rates views call the member access routes of the local API. Sending an invite calls the member-access Edge Function, which checks inside Supabase that the caller is staff or an owner and creates the member's sign-in account. Announcements and the gym information, checked by GymInfoService, go to the cloud database directly. Other changes go through the outbox: MemberSync.queueChange adds a SyncOutboxItem, and MemberSync.publishPending sends the pending items after every change and every five minutes (Section 4.11). The send-reminders Edge Function runs every morning and sends the reminders through the Expo Push Service."))

# ============================ 3. Data Design ============================
add(("h1", "Data Design"))
add(("p", "The system stores its data in three places. The Supabase cloud database is the shared record of profiles, logbook uploads and entries, used by both applications, and it holds the copies of the member accounts and payments, the rates, the announcements and the gym information. Profile photos are files in a private Storage bucket named avatars, one folder for each sign-in account. The SQLite database on the gym's computer holds the data that the desktop application manages: members and their payments, rates, settings, the desktop account, the outbox of changes to publish and a backup of the logbook entries. The phone's local storage holds the offline queue, the daily scan counter and the signed-in session."))

add(("h2", "Data Description"))
add(("p", "The tables below describe each table of the two databases. For every field they give its name, its data type, its length and its purpose. The length is the maximum number of characters for text, the precision and scale for decimal numbers, and the storage size in bytes for other types. The databases store text without a fixed limit, so the lengths of text fields are the maximum values that the applications accept."))

add(("h3", "Cloud Database"))
add(("p", "The cloud database runs on Supabase PostgreSQL. Its keys are UUIDs, its dates use the Philippine time zone, and every table has Row-Level Security enabled."))
add(dtab("t-profiles", "profiles",
         "Holds one profile for every staff or owner account. A database trigger creates the profile only when a new Supabase Auth account carries a role in its app metadata, which only the staff-access Edge Function or the SQL editor can set; accounts created by member invites or by signing up get no profile.",
         "id", "id references auth.users(id), deleted with the account", [
    ["id", "uuid", "36", "Identifier of the user; the same as the account's ID in auth.users."],
    ["email", "text", "255", "Sign-in email address. Required."],
    ["full_name", "text", "100", "Name shown in the application and on each upload. Required."],
    ["role", "text", "5", "Role of the user: “staff” or “owner”. Checked by a constraint."],
    ["is_active", "boolean", "1", "FALSE when the owner has disabled the account; a disabled account cannot sign in. Default TRUE."],
    ["created_at", "timestamptz", "8", "Date and time the profile was created. Default: now."],
    ["avatar_path", "text", "200", "Path of the profile photo in Storage, at most 200 characters. Empty when there is none."],
]))
add(dtab("t-uploads", "logbook_uploads",
         "Holds one row for every logbook page that a user confirmed, with the page's date and totals.",
         "id", "staff_id references profiles(id)", [
    ["id", "uuid", "36", "Identifier of the upload, generated on the phone so that a queued page keeps the same ID."],
    ["date", "date", "4", "Logbook date the page belongs to; may be earlier than the day of the scan. Required."],
    ["staff_id", "uuid", "36", "The user who scanned and confirmed the page. Required."],
    ["image_url", "text", "255", "Reserved for a stored copy of the page image. Not used by the applications, since page images are not kept."],
    ["total_entries", "int", "4", "Number of entries saved from the page. Default 0."],
    ["total_amount", "numeric", "10,2", "Sum of the amounts of the page, in pesos. Default 0."],
    ["is_synced", "boolean", "1", "TRUE once the upload is stored in the cloud database. Default FALSE."],
    ["synced_at", "timestamptz", "8", "Date and time the upload reached the cloud database."],
    ["created_at", "timestamptz", "8", "Date and time the row was created. Default: now."],
]))
add(dtab("t-entries", "logbook_entries",
         "Holds the lines of each confirmed page: a member name and the amount paid.",
         "id", "upload_id references logbook_uploads(id), deleted with the upload", [
    ["id", "uuid", "36", "Identifier of the entry."],
    ["upload_id", "uuid", "36", "The upload (page) the entry belongs to. Required."],
    ["original_text", "text", "255", "The line as it was read by the OCR engine, kept for checking. Empty for entries added by hand on the desktop."],
    ["name", "text", "100", "Member name, as confirmed by the user. Required."],
    ["amount", "numeric", "10,2", "Amount paid, in pesos. Empty (NULL) when the line has no amount or the amount could not be read."],
    ["is_confirmed", "boolean", "1", "TRUE when a user has confirmed the entry. Default TRUE."],
    ["is_duplicate", "boolean", "1", "TRUE when the same name and amount appear more than once on the page. Default FALSE."],
    ["created_at", "timestamptz", "8", "Date and time the row was created. Default: now."],
]))
add(dtab("t-devices", "devices",
         "Reserved for registering the phones that may use the system. Not used by the applications.",
         "id", "owner_id references profiles(id)", [
    ["id", "uuid", "36", "Identifier of the device."],
    ["device_name", "text", "100", "Name of the device. Required."],
    ["owner_id", "uuid", "36", "The owner who registered the device. Required."],
    ["is_active", "boolean", "1", "FALSE when the device is no longer allowed. Default TRUE."],
    ["registered_at", "timestamptz", "8", "Date and time the device was registered. Default: now."],
]))
add(dtab("t-maccounts", "member_accounts",
         "Holds the cloud copy of every member: the membership shown to staff and in the member screens and the link to the member's sign-in account. The desktop publishes the rows and the member-desk function adds rows for staff; a member may read only their own row.",
         "id", "user_id references auth.users(id)", [
    ["id", "uuid", "36", "Identifier of the member account; also kept in the desktop's members table (cloud_id)."],
    ["member_id", "text", "10", "Member ID from the desktop, in the form M-002. Unique."],
    ["user_id", "uuid", "36", "The sign-in account created by the invite. Empty until the member is invited."],
    ["name", "text", "100", "Full name of the member. Required."],
    ["email", "text", "255", "Email address used to sign in, to which the invite and the sign-in codes are sent. Unique; empty for a member who has none."],
    ["plan", "text", "60", "Current plan, in the same form as on the desktop. Required."],
    ["status", "text", "15", "Active, Expiring Soon, Expired or Pending, as computed by the desktop."],
    ["joined_date", "date", "4", "Start of the current plan."],
    ["expiry_date", "date", "4", "End of the current plan; used for the days left and the reminders."],
    ["push_token", "text", "200", "Expo push token of the member's phone, at most 200 characters. Empty when notifications are not allowed."],
    ["last_reminder_on", "date", "4", "Date the last renewal reminder was sent, so that no reminder is sent twice on one day."],
    ["invited_at", "timestamptz", "8", "Date and time the invite was sent."],
    ["updated_at", "timestamptz", "8", "Date and time the row was last written. Default: now."],
    ["contact", "text", "20", "Contact number of the member, with 7 to 15 digits; may be empty."],
    ["avatar_path", "text", "200", "Path of the member's photo in Storage, at most 200 characters."],
    ["contact_changed_at", "timestamptz", "8", "Set when the member changes the contact number; cleared when the desktop has taken it in."],
    ["avatar_changed_at", "timestamptz", "8", "Set when the member changes the photo; cleared when the desktop has taken it in."],
    ["desk_applied_at", "timestamptz", "8", "Empty while a change made on a phone waits for the desktop."],
    ["created_by", "uuid", "36", "The staff member who added the member on the phone; empty for members added on the desktop."],
]))
add(dtab("t-mpayments", "member_payments",
         "Holds the cloud copy of every member payment, shown in payment histories and receipts and counted on the owner's Dashboard.",
         "id", "account_id references member_accounts(id), deleted with the account", [
    ["id", "uuid", "36", "Identifier of the payment; the same as in the desktop's member_payments table, so that publishing it again never creates a duplicate."],
    ["account_id", "uuid", "36", "The member account the payment belongs to. Required."],
    ["receipt_no", "text", "14", "Receipt number in the form YYYY-MMDD-NN, or YYYY-MMDD-Snn for a payment recorded on a phone. Unique."],
    ["amount", "numeric", "10,2", "Amount paid, in pesos. Required."],
    ["plan", "text", "60", "Plan the payment was for. Required."],
    ["period_start", "date", "4", "First day covered by the payment."],
    ["period_end", "date", "4", "Last day covered by the payment."],
    ["paid_at", "timestamptz", "8", "Date and time the payment was recorded at the front desk."],
    ["desk_applied_at", "timestamptz", "8", "Empty while a payment recorded on a phone waits for the desktop."],
    ["recorded_by", "uuid", "36", "The staff member who recorded the payment on the phone."],
]))
add(dtab("t-crates", "rates",
         "Holds the cloud copy of NeoFit's official rate table, shown in the member screens. The desktop publishes it after every change.",
         "category and type", "None", [
    ["category", "text", "20", "“Regular Plan” or “Student/Senior Plan”."],
    ["type", "text", "15", "“No Treadmill” or “With Treadmill”."],
    ["monthly", "numeric", "10,2", "Price of one month, in pesos."],
    ["semi", "numeric", "10,2", "Price of half a month, in pesos."],
    ["daily", "numeric", "10,2", "Price of one day, in pesos."],
    ["updated_at", "timestamptz", "8", "Date and time the rates were last published."],
]))
add(dtab("t-announce", "announcements",
         "Holds the announcements that the administrator posts for the members.",
         "id", "None", [
    ["id", "uuid", "36", "Identifier of the announcement."],
    ["title", "text", "80", "Short title, such as “Holiday hours on Nov 1–2”. Required."],
    ["body", "text", "500", "Message of the announcement. Required."],
    ["posted_at", "timestamptz", "8", "Date and time the announcement was posted. Default: now."],
]))
add(dtab("t-gyminfo", "gym_info",
         "Holds the gym's opening hours and contact details shown on the members' Home screen. It has exactly one row, which the administrator edits on the desktop.",
         "id", "None", [
    ["id", "smallint", "2", "Always 1, so that the table keeps a single row."],
    ["hours", "jsonb", "–", "Seven entries, Sunday (0) to Saturday (6), each with day, closed, open and close (HH:MM). Empty until the hours are set."],
    ["address", "text", "150", "Address of the gym. Default: empty."],
    ["phone", "text", "20", "Phone number that members can tap to call. Default: empty."],
    ["email", "text", "255", "Email address of the gym. Default: empty."],
    ["facebook_url", "text", "255", "Link to the gym's Facebook page; empty or an https address."],
    ["note", "text", "200", "Short note shown under the hours, such as “Closed on holidays”."],
    ["updated_at", "timestamptz", "8", "Date and time the details were last saved."],
]))
add(("p", "Row-Level Security decides which rows each signed-in user may read or change, whatever application sends the request. The desktop application's local API signs in to Supabase with the owner's account. The project address and public (anon) key come with the installer; the owner's email address and password are saved when the administrator first signs in with them on the computer (or types them in the Connect to the cloud form), and the application checks them with Supabase before saving them in a configuration file in its data folder, outside the source code and private to the Windows user. The Edge Functions run inside Supabase with the service role, whose key never leaves the cloud. Public sign-up is turned off in Supabase Auth, so accounts exist only for the staff and the owner, added by the owner through the staff-access function, and for invited members. In the policies below, “staff or owner” means a user with an active profile and “owner” a user whose active profile has the owner role. A member has no profile, so a member can never read the profiles, the uploads or the logbook entries."))
add(tab("rls", "Row-Level Security Policies", [1.6, 1.3, 3.6], ["Table", "Operation", "Allowed When"], [
    ["profiles", "Select", "The user is staff or owner."],
    ["profiles", "Update", "The profile is the user's own (name and photo only), or the user is an owner (to enable or disable staff accounts)."],
    ["logbook_uploads", "Select", "The user is staff or owner."],
    ["logbook_uploads", "Insert, Update", "The upload's staff_id is the signed-in user."],
    ["logbook_uploads", "Delete", "The upload's staff_id is the signed-in user, or the user is an owner."],
    ["logbook_entries", "Select", "The user is staff or owner."],
    ["logbook_entries", "Insert", "The entry belongs to an upload of the signed-in user."],
    ["logbook_entries", "Update, Delete", "The entry belongs to an upload of the signed-in user, or the user is an owner."],
    ["devices", "Select", "The user is staff or owner."],
    ["devices", "Insert, Update", "The device's owner_id is the signed-in user."],
    ["member_accounts", "Select", "The row's user_id is the signed-in user, or the user is an owner."],
    ["member_accounts", "Update", "The user is an owner; a member may change only push_token, contact and avatar_path in their own row (enforced by a trigger)."],
    ["member_accounts", "Insert, Delete", "The user is an owner."],
    ["member_payments", "Select", "The payment belongs to the signed-in member's account, or the user is an owner."],
    ["member_payments", "Insert, Update, Delete", "The user is an owner."],
    ["rates, announcements, gym_info", "Select", "Any signed-in user."],
    ["rates, announcements, gym_info", "Insert, Update, Delete", "The user is an owner."],
    ["staff_members (view)", "Select", "The user is staff or owner. The view leaves out push tokens and sign-in IDs."],
    ["Storage: avatars", "Select", "The file is in the user's own folder, or the user is an owner, or the user is staff and the folder belongs to a member."],
    ["Storage: avatars", "Insert, Update, Delete", "The file is in the user's own folder."],
]))

add(("h3", "Desktop Database"))
add(("p", "The desktop database is a single SQLite file on the gym's computer. SQLite stores dates as text in the form YYYY-MM-DD and date-times as YYYY-MM-DD HH:MM:SS, and the local API keeps the member status up to date whenever members are listed. Beside the database file, the application's data folder holds neofit-config.json, with the secret that signs the tokens and the cloud connection, and, when the administrator keeps the sign-in, neofit-session.bin, which holds the token encrypted with Electron safeStorage."))
add(dtab("t-members", "members",
         "Holds the gym's members and their current plans.",
         "id", "None", [
    ["id", "INTEGER", "8", "Internal identifier, assigned automatically."],
    ["member_id", "TEXT", "10", "Member ID shown to the staff, in the form M-001. Unique; the next free number is assigned automatically."],
    ["name", "TEXT", "100", "Full name of the member: letters, spaces and . ' - only, with at least two letters. Required."],
    ["contact", "TEXT", "20", "Contact number of the member, with 7 to 15 digits. Optional; empty when not given."],
    ["email", "TEXT", "255", "Email address, used for the member screens. Required on the desktop; empty for a member that staff added without one; no two members share one."],
    ["plan", "TEXT", "60", "Plan in the form “Regular Plan - Monthly (No Treadmill)”: category, period and treadmill option. Required."],
    ["status", "TEXT", "15", "Active, Expiring Soon, Expired or Pending, computed from the dates. Default Active."],
    ["joined_date", "DATE", "10", "Start of the current plan; may be later than today, which makes the member Pending."],
    ["expiry_date", "DATE", "10", "End of the current plan."],
    ["address", "TEXT", "150", "Address of the member. Default empty."],
    ["photo", "TEXT", "2 MB", "Photo of the member, stored as a base64 image."],
    ["cloud_id", "TEXT", "36", "ID of the member's row in the cloud member_accounts table. Empty until the member is first published."],
    ["invited_at", "DATETIME", "19", "Date and time the invite was sent. Empty when the member has not been invited."],
    ["created_at", "DATETIME", "19", "Date and time the member was added. Default: now."],
    ["updated_at", "DATETIME", "19", "Date and time the member was last changed. Default: now."],
]))
add(dtab("t-dpayments", "member_payments",
         "Holds every payment of every member: the first payment and each renewal. The revenue engine counts each payment on its payment date.",
         "id", "member_id references members(id)", [
    ["id", "TEXT", "36", "UUID of the payment, generated on the desktop and kept in the cloud copy."],
    ["member_id", "INTEGER", "8", "The member who paid. Required."],
    ["receipt_no", "TEXT", "14", "Receipt number in the form YYYY-MMDD-NN, where NN is one more than the highest number used that day; YYYY-MMDD-Snn for a payment taken in from a phone. Unique."],
    ["amount", "REAL", "8", "Amount actually paid, in pesos; filled in from the rate of the plan and changed when the member pays a different amount. Required."],
    ["plan", "TEXT", "60", "Plan the payment was for. Required."],
    ["period_start", "DATE", "10", "First day covered by the payment."],
    ["period_end", "DATE", "10", "Last day covered by the payment."],
    ["paid_at", "DATETIME", "19", "Date and time the payment was recorded; the payment is counted as revenue on this date. Default: now."],
]))
add(dtab("t-rates", "rates",
         "Holds NeoFit's official rate table, which the revenue engine and the member forms use.",
         "id", "None (category and type together are unique)", [
    ["id", "INTEGER", "8", "Identifier of the rate, assigned automatically."],
    ["category", "TEXT", "20", "“Regular Plan” or “Student/Senior Plan”. Required."],
    ["type", "TEXT", "15", "“No Treadmill” or “With Treadmill”. Required."],
    ["monthly", "REAL", "8", "Price of one month, in pesos. Default 0."],
    ["semi", "REAL", "8", "Price of half a month, in pesos. Default 0."],
    ["daily", "REAL", "8", "Price of one day, in pesos. Default 0."],
]))
add(dtab("t-users", "users",
         "Holds the desktop application's account, used to sign in to the local API.",
         "id", "None", [
    ["id", "INTEGER", "8", "Identifier of the account, assigned automatically."],
    ["email", "TEXT", "255", "Sign-in email address. Unique and required."],
    ["password", "TEXT", "60", "bcrypt hash of the password; the password itself is never stored. Required."],
    ["role", "TEXT", "10", "Role of the account; “admin” for the administrator. Required."],
    ["owner_verified", "INTEGER", "1", "1 when Supabase has confirmed this email and password as the gym owner's on this computer; only then does the password work offline. Default 0."],
    ["recovery_hash", "TEXT", "60", "No longer used; kept for databases made by earlier versions and always empty."],
    ["session_version", "INTEGER", "8", "Number written into every token; raised by Sign Out and by a password change, so that older tokens are refused. Default 0."],
    ["created_at", "DATETIME", "19", "Date and time the account was created. Default: now."],
]))
add(dtab("t-settings", "settings",
         "Holds the gym's details in a single row.",
         "id (always 1)", "None", [
    ["id", "INTEGER", "8", "Always 1, so that the table has one row."],
    ["gym_name", "TEXT", "100", "Name of the gym. Default “NeoFit Fitness Gym”."],
    ["contact", "TEXT", "50", "Contact number of the gym."],
    ["address", "TEXT", "150", "Address of the gym."],
]))
add(dtab("t-backup", "logbook_entries_backup",
         "Holds a local copy of every logbook entry that the desktop application adds or edits, so that entries can be recovered if the cloud data is lost.",
         "id", "None (id and upload_id copy the cloud IDs)", [
    ["id", "TEXT", "36", "ID of the entry in the cloud logbook_entries table."],
    ["date", "TEXT", "10", "Logbook date of the entry. Required."],
    ["name", "TEXT", "100", "Member name. Required."],
    ["amount", "REAL", "8", "Amount paid, in pesos. Default 0."],
    ["upload_id", "TEXT", "36", "ID of the upload the entry belongs to."],
    ["created_at", "TEXT", "25", "Date and time the entry was created in the cloud."],
]))
add(dtab("t-outbox", "sync_outbox",
         "Lists the changes to members, payments and rates that still have to be published to the cloud database.",
         "id", "None", [
    ["id", "INTEGER", "8", "Identifier of the item, assigned automatically."],
    ["entity", "TEXT", "10", "Kind of record: “member”, “payment” or “rates”. Required."],
    ["record_id", "TEXT", "36", "ID of the changed record; empty for the rates, which are published as a whole."],
    ["action", "TEXT", "6", "“upsert” to add or update the cloud copy, “delete” to remove it. Required."],
    ["queued_at", "DATETIME", "19", "Date and time the change was queued. Default: now."],
    ["attempts", "INTEGER", "8", "Number of failed attempts to publish the change. Default 0."],
]))

add(("h3", "Mobile Local Storage"))
add(("p", "The mobile application keeps the records below on the phone. Apart from the entries of pages that are waiting to be uploaded and the details of the signed-in user, they hold no member data."))
add(tab("local", "Mobile Local Storage", [1.4, 1.2, 2.3, 1.6], ["Record", "Stored In", "Contents", "Removed When"], [
    ["Offline queue", "AsyncStorage", "A list of queued pages. Each item has an ID, the upload (date, staff, totals), its entries (name, amount, original text, duplicate flag) and the time it was queued.", "The page is uploaded successfully."],
    ["Scan counter", "AsyncStorage", "The number of Gemini scans used and the start of the current scan day (8:00 AM).", "Reset at 8:00 AM each day."],
    ["Session", "Secure Store", "The Supabase session of the signed-in user, so that the user stays signed in.", "The user signs out, or the server refuses the session."],
    ["Last identity", "Secure Store", "The role and the profile or member account of the last confirmed sign-in, used when the server cannot be reached at launch.", "The user signs out, or the sign-in is refused."],
    ["Password note", "Secure Store", "A mark that a member signed in with an email code and has not yet created a password.", "The password is saved, or the member signs out."],
    ["Last sync time", "AsyncStorage", "The time a page last reached the cloud database, shown in the sync status.", "Replaced at each upload."],
    ["Notifications seen", "AsyncStorage", "For each member account, the time the member last opened the notifications, used to count the unread ones on the bell.", "Replaced each time the member opens the notifications."],
]))

add(("h2", "Entity-Relationship Diagram"))
add(("p", "The diagrams below use crow's foot notation: two bars mean “exactly one”, a crow's foot with a bar means “one or more”, and a crow's foot with a circle means “zero or more”."))
add(("h3", "Cloud Database"))
add(fig("erd-cloud", "Cloud Database Entity-Relationship Diagram", "fig/erd-cloud.png", 6.5))
add(("p", "Every account in Supabase Auth has exactly one profile, which extends it with a name, a role and an active flag. A profile can scan many logbook uploads, and each upload belongs to the one profile that scanned it. An upload contains one or more entries, and deleting an upload deletes its entries. A profile may also own devices, a table that is reserved for a later version. An account in Supabase Auth can also belong to at most one member account, linked when the member is invited, and a member account has zero or more payments, which are deleted with it. The rates, announcements and gym_info tables stand alone; gym_info always has exactly one row."))
add(("h3", "Desktop Database"))
add(fig("erd-desktop", "Desktop Database Entity-Relationship Diagram", "fig/erd-desktop.png", 6.0))
add(("p", "Each member has one or more payments in the member_payments table, starting with the payment made when the member joined. The rates, users, settings and sync_outbox tables stand alone: the rate of a plan is found by matching its category and treadmill option to a row of the rates table, not through a foreign key, and an outbox item refers to its record by ID only. The logbook_entries_backup table mirrors entries of the cloud database and keeps their cloud IDs."))

# ============================ 4. Detailed Design ============================
add(("h1", "Detailed Design"))
add(("p", "This section describes how the components work together to carry out the main functions of the system. Sequence diagrams show the messages exchanged, in time order, for the functions with the most interaction; the rules that the functions apply are given in tables. The table below traces each functional requirement of the SRS to its design."))
add(tab("trace", "Requirements Traceability", [1.9, 2.9, 1.7], ["Use Case", "Design Elements", "Detailed Design"], [
    ["User Authentication and Role-Based Access", "LoginScreen, AuthContext, RootNavigator, desktop Login view, ElectronMain, users table", "Section 4.1"],
    ["Logbook Page Capture", "CameraScreen, ScanLimiter", "Section 4.2"],
    ["Hybrid AI OCR Extraction", "ReviewScreen, GeminiService, ML Kit, OcrParser", "Sections 4.2 and 4.3"],
    ["Entry Validation and Review", "ReviewScreen, RateValidator", "Section 4.4"],
    ["Offline Queue and Synchronization", "ReviewScreen, OfflineQueue, StaffHistoryScreen", "Section 4.5"],
    ["Owner Revenue Monitoring", "DashboardScreen, OwnerHistoryScreen, OwnerSettingsScreen, DataService, member_payments table", "Section 4.6"],
    ["Staff Account Management", "StaffManagementScreen, desktop Staff view, staff-access function, profiles table", "Sections 4.6 and 4.14"],
    ["Member Management", "Members view, LocalApiServer, MemberSync, staff Members screens, member-desk function, members and member_payments tables", "Sections 4.7, 4.11 and 4.15"],
    ["Rates and Announcements Management", "Rates view, MemberSync, GymInfoService, rates, announcements and gym_info tables", "Section 4.8"],
    ["Logbook Management", "LogbookView, Logbook API, LogbookSync, Connect to the cloud form", "Section 4.9"],
    ["Revenue Analytics and Reports", "RevenueView, RevenueEngine, NameMatcher, ReportExporter", "Section 4.10"],
    ["Member Sign-In and Membership Status", "MemberLoginScreen, SetPasswordScreen, AuthContext, MemberHomeScreen, NotificationsScreen, MemberRatesScreen, MemberAccountScreen, MemberService, member-access function", "Sections 4.1, 4.11, 4.12 and 4.16"],
    ["Member Payment History and Receipts", "MemberPaymentsScreen, ReceiptScreen, MemberService, member_payments table", "Section 4.12"],
    ["Membership Renewal Reminders", "NotificationService, send-reminders function, Expo Push Service, NotificationsScreen", "Sections 4.12 and 4.13"],
]))

add(("h2", "Sign In and Role-Based Access"))
add(fig("sd-signin", "Sign In Sequence Diagram", "fig/sd-signin.png", 6.5))
add(("p", "A user signs in to the mobile application as follows:"))
add(("numbered", [
    "The user enters an email and a password on LoginScreen, which calls AuthContext.signIn.",
    "AuthContext asks Supabase Auth to verify the credentials. If they are wrong, LoginScreen shows an error and the user stays on the screen.",
    "With a valid session, AuthContext loads the user's profile from the profiles table.",
    "If the profile's is_active flag is false, AuthContext signs the user out at once and LoginScreen explains that the account has been disabled.",
    "Otherwise RootNavigator shows the tabs of the user's role: StaffTabs for the staff, OwnerTabs for the owner. The session is kept in Secure Store, so the user stays signed in until signing out.",
]))
add(("p", "Closing the application, a weak signal or an expired hourly token must not sign the user out. The Supabase client keeps the session in Secure Store and renews it while the application is in the foreground, and after every confirmed sign-in AuthContext also keeps the last identity: the role with the profile, or the member account. When the application opens, restore reads the saved session and loads the profile or the member account. If the server cannot be reached, the application opens with the last identity instead of the sign-in screen, and revalidate checks the sign-in again when the application returns to the foreground and when the connection returns. Only a definite answer signs the user out: a disabled account, an account without access, or a saved session that the server refuses."))
add(("p", "The desktop application signs in with the gym owner's account. Its Login view sends the email and password to POST /api/login. The local API signs in to Supabase Auth with them, within 6 seconds, and reads the profile as that user: only an active profile with the owner role is accepted, and a password Supabase refuses is refused even if the computer saved it. It then keeps the confirmed email and a bcrypt hash of the password in the users table (owner_verified = 1), and returns a JWT that carries the account's session_version. When Supabase cannot be reached, the local API compares the password with that hash instead, and only if the owner was confirmed on this computer before; the first sign-in on a computer therefore needs the internet. When the confirmed login differs from the one saved for the cloud connection, the Login view saves it, which restarts the application. Eight wrong passwords for one address within 15 minutes lock that address for 5 minutes, and after 60 wrong passwords in one minute from any addresses, further attempts are turned away before the password is checked; both answer with HTTP 429. The token lasts 24 hours, or 30 days when “Keep me signed in on this computer” is selected, which it is by default. ApiClient keeps the token in memory and sends it with every request; when a request is refused because the token is missing, expired or no longer current, the application returns to the Login view. The desktop keeps the administrator signed in as follows:"))
add(("numbered", [
    "With “Keep me signed in”, ElectronMain saves the token in neofit-session.bin in the application's data folder, encrypted with Electron safeStorage, which uses the data protection of the signed-in Windows user. The token is never kept in the page's storage, and nothing is saved when encryption is not available.",
    "When the application starts, it reads the saved token and calls GET /api/session, which returns a new token, so a kept sign-in lasts another 30 days from every start. While this check runs, the window shows “Starting…” instead of the Login view.",
    "Every request is checked against the session_version in the users table. Sign Out (POST /api/logout) and a password reset raise the version, so every saved sign-in of the account stops working at once; Sign Out also deletes the saved file. A deleted account is refused as well.",
]))
add(("p", "A forgotten desktop password is reset with the internet. “Forgot password?” asks for the gym owner's email address: POST /api/email-reset/request emails a code, and POST /api/email-reset/verify checks it with Supabase, accepts only an active owner account, and sets the new password in Supabase Auth, so it is also the owner's new password on the phone. The local API then saves the new hash, raises the session version and signs the administrator in; five wrong codes lock the reset for 15 minutes. A development run without the cloud keys has a local administrator account instead, created on the first start with POST /api/setup."))
add(("p", "A member signs in on MemberLoginScreen, the first screen of the mobile application, as shown in the figure below:"))
add(fig("sd-member", "Member Sign In Sequence Diagram", "fig/sd-member.png", 6.5))
add(("numbered", [
    "The member enters an email address and a password, and AuthContext.signInMember asks Supabase Auth to verify them. A wrong password and an unknown address give the same message.",
    "For the first sign-in or a forgotten password, the member asks for a code instead. requestMemberCode asks Supabase Auth to email a one-time code with new accounts disabled, so that only invited addresses receive one, and the screen does not reveal whether an address was invited.",
    "The member types the code, and verifyMemberCode checks it. SetPasswordScreen then requires a new password of at least 8 characters, which setMemberPassword saves with Supabase Auth.",
    "The account has no profile, so AuthContext loads the member's row from member_accounts, and RootNavigator shows MemberTabs. An account that has neither a profile nor a member account is signed out at once, and a staff or owner account that signs in here opens its own screens; after a sign-in with an email code it must create a password first.",
]))
add(("p", "The application knows whether a password is still needed from a has_password mark saved in the account's Supabase Auth user data together with the password, and from a note kept on the phone after a code sign-in until the new password is saved, so closing the application does not skip the step. On MemberAccountScreen, changeMemberPassword verifies the current password before it saves a new one. The session and the last identity are kept in Secure Store, as for the staff and the owner."))

add(("h2", "Online Logbook Reading"))
add(fig("sd-online", "Online Logbook Reading Sequence Diagram", "fig/sd-online.png", 6.5))
add(("p", "The staff member sets the log date on CameraScreen, which also shows the number of Gemini scans left, and captures the page. ReviewScreen resizes the image to a width of 1,600 pixels and compresses it, then calls GeminiService. GeminiService sends the image to Gemini 2.5 Flash with a prompt that describes the logbook layout and lists NeoFit's valid amounts, asking for a JSON list of entries with a low temperature (0.1) so that the model does not invent values. When the entries arrive, ReviewScreen uses up one scan from ScanLimiter, asks RateValidator to flag unusual amounts, and shows the rows for review with the label “Gemini 2.5 AI”."))

add(("h2", "Offline Logbook Reading"))
add(fig("sd-offline", "Offline Logbook Reading Sequence Diagram", "fig/sd-offline.png", 6.5))
add(("p", "When GeminiService reports a failure (no connection, an API error, a time-out or no scans left), ReviewScreen reads the page with ML Kit on the phone and passes the raw text to OcrParser. The screen shows a warning that the local results may be less accurate and labels the rows “Local ML Kit”. OcrParser turns each line of text into an entry with the rules below."))
add(tab("parse", "OCR Text Cleanup Rules", [0.45, 3.1, 2.95], ["No.", "Rule", "Example"], [
    ["1", "Remove the row number or bullet at the start of the line.", "“3. AJ – 60” becomes “AJ – 60”"],
    ["2", "Remove the payment method written after the amount: G-Cash, GCash, GC or Cash.", "“Ian – 450 – G-Cash” becomes “Ian – 450”"],
    ["3", "Split the line into a name and the number at its end.", "“Ian – 450” gives name “Ian”, amount 450"],
    ["4", "Remove the peso sign (written as P or Php) and punctuation from the amount.", "“P450.” becomes “450”"],
    ["5", "Replace letters that OCR confuses with digits: O, Q, D → 0; I, l, | → 1; S → 5; B → 8; Z → 2.", "“1S0” becomes “150”"],
    ["6", "Leave the amount empty when no number can be read, instead of guessing.", "“Janice” gives an empty amount"],
    ["7", "Mark lines with the same name and amount as possible duplicates.", "Two lines “Rose – 90” are both marked"],
]))

add(("h2", "Entry Validation and Review"))
add(("p", "ReviewScreen shows the page image above an editable table of entries, and the total of the page at the bottom. Each row can be edited, deleted or added by hand. Two kinds of flags help the user find mistakes before confirming:"))
add(("bullets", [
    "**Unusual amount:** RateValidator marks an amount with “amount?” when it is not one of the official rates in the table below, for example 75 when the daily rates are 60, 70, 80 and 90.",
    "**Possible duplicate:** a row is marked “DUP” when the same name and amount appear more than once on the page.",
]))
add(tab("rates", "Official NeoFit Rate Table", [2.0, 1.5, 1.0, 1.0, 1.0], ["Plan Category", "Option", "Monthly (PHP)", "Semi-Monthly (PHP)", "Daily (PHP)"], [
    ["Regular Plan", "No Treadmill", "700", "350", "70"],
    ["Regular Plan", "With Treadmill", "900", "450", "90"],
    ["Student/Senior Plan", "No Treadmill", "600", "300", "60"],
    ["Student/Senior Plan", "With Treadmill", "800", "400", "80"],
]))
add(("p", "Flags never block saving: a flagged value may be correct, for example a discounted payment. When the user taps Confirm & Save, rows without a name are ignored, at least one named row is required, and the application asks the user to confirm the number of entries, the log date and the total before the page is saved."))

add(("h2", "Saving, Offline Queue and Synchronization"))
add(fig("sd-save", "Save and Synchronization Sequence Diagram", "fig/sd-save.png", 6.5))
add(("p", "Saving a confirmed page follows these steps:"))
add(("numbered", [
    "ReviewScreen creates the upload with a new UUID, the log date, the user's ID, the number of entries and the total, and checks the connection with NetInfo.",
    "If the phone is online, it inserts the upload and then its entries into the cloud database, with is_synced set to true.",
    "If the phone is offline, or either insert fails, it adds the upload and its entries to the offline queue instead. The page is never lost, because the queue item is removed only after a successful upload.",
    "The Upload Success screen shows the date, the number of entries, the total and the time, whichever path was taken.",
    "OfflineQueue.syncQueue then uploads every queued page with upsert operations, so that a page uploaded twice does not create duplicate rows. Synchronization also runs when the staff open or refresh the History screen, where queued pages are labelled “Pending Sync” and uploaded pages “Synced”.",
]))

add(("h2", "Owner Monitoring and Staff Accounts"))
add(("p", "The owner's Dashboard computes four totals from the total_amount of the uploads in the cloud database and the desk payments in member_payments, leaving out a payment whose member is written in the logbook on the same day: today, this week from Monday, this month from the first day, and this year from January 1. It also shows the daily totals of the last seven days in a chart and a summary of today. The Revenue History screen lists all uploads, newest first, with the date, the staff member, the number of entries and the total; tapping an upload opens its entries. The Settings screen exports the latest 100 uploads as a CSV file that can be opened in a spreadsheet."))
add(("p", "The Staff Management screen lists the staff accounts with the number of active and disabled accounts. Disabling an account sets is_active to false in the profiles table, which Row-Level Security allows only for an owner; the staff member can no longer sign in, but the uploads made with the account remain. Enabling the account sets the flag back to true. The owner adds accounts as described in Section 4.14."))

add(("h2", "Member Management"))
add(("p", "On the Members view, the administrator adds, edits, renews, views and deletes members. New members receive the next free member ID (M-001, M-002 and so on). Every payment, the first one and each renewal, is saved as a row of the member_payments table with the amount, the plan, the period it covers and a receipt number in the form YYYY-MMDD-NN, where NN is one more than the highest number used that day (for example 2026-0915-02), so a new number never repeats one already given. The amount is filled in from the rate of the selected plan and can be changed when the member pays a different amount; the payment is counted as revenue on its payment date. A renewal starts the new period on the day after the current one ends, so paid days are kept. The Renew dialog sends the end date it showed; if the member was renewed in the meantime, for example by a double click, a retry or another screen, the local API refuses the request (HTTP 409) and adds no second period or payment. The member's status is computed from the plan dates with the rules below, and it is updated whenever members are listed."))
add(tab("status", "Member Status Rules", [1.5, 5.0], ["Status", "Condition"], [
    ["Pending", "The joined date is later than today: the plan has not started."],
    ["Expired", "The expiry date is earlier than today."],
    ["Expiring Soon", "The expiry date is today or within the next seven days."],
    ["Active", "Any other case."],
]))
add(("p", "The desktop Dashboard summarizes the active members, today's logbook entries and revenue, and lists the members whose plans have expired or will expire soon, so that the staff can remind them to renew."))
add(("p", "The member form and the local API apply the same input rules, so a wrong value cannot be saved from the screen or by any other request. The form drops characters that a field does not accept as they are typed and explains the rule when the member is saved; a member saved earlier with a value that breaks a rule is asked for a correction the next time it is edited."))
add(tab("input", "Member Input Rules", [1.5, 5.0], ["Field", "Rule"], [
    ["Name", "Letters of any language, spaces and the marks . ' -, with at least two letters; no digits or symbols. Repeated spaces are reduced to one."],
    ["Contact number", "Optional. When given: digits with spaces, dashes or brackets, and a + or ( at the start, with 7 to 15 digits; no letters."],
    ["Email address", "Required, in the form name@domain; no two members may share one, since members sign in with it."],
    ["Start date", "Any date, including a later one; a member whose plan has not started is Pending (Table __STATUS__)."],
]))
add(("p", "The Member Details window also shows the member's access to the member screens, “Not invited yet” or “Invited”, with the email address and the Send Invite button described in Section 4.11. Deleting a member who has been invited also removes the member's cloud copy and sign-in account."))

add(("h2", "Rates and Announcements Management"))
add(("p", "The Rates view shows the four rows of the rate table with their monthly, semi-monthly and daily prices as editable fields. Save Rates writes the changes to the rates table, and Reset Default restores the official rates in Table " + "__RATES__" + ". The revenue engine reloads the rates after every change, so revenue computations, the revenue report and the automatic amount in the member forms always use the current prices. The mobile application checks amounts against the same official rates. Saving the rates also queues them in the outbox, so that the rates in the member screens follow the desktop."))
add(("p", "Below the rate table, the administrator posts announcements for members with a title and a message, and removes old ones. The local API writes them directly to the announcements table in the cloud database, so posting requires an internet connection. The member screens show the announcements newest first."))
add(("p", "Between the rate table and the announcements, Gym hours and contact for members sets what the members see in the gym card of their Home screen: for each day of the week, Sunday to Saturday, a Closed box or the opening and closing times, and the address, phone number, email address, Facebook page link and an optional note. When no hours have been saved yet, the form starts at 6:00 AM to 9:00 PM with Sunday closed, for the administrator to check before saving, and says the hours are not set yet until they are saved. Save Gym Information sends the details to the local API, where GymInfoService checks them with the rules below; the details are then written straight to the single row of the gym_info table, like the announcements, with no copy on the computer and no outbox item. Members see the change the next time they open Home."))
add(tab("gyminfo", "Gym Information Input Rules", [1.5, 5.0], ["Field", "Rule"], [
    ["Hours", "Seven days, Sunday to Saturday. A day is either closed or has an opening and a closing time in 24-hour HH:MM form, and the closing time must be after the opening time."],
    ["Address", "Optional; at most 150 characters."],
    ["Phone", "Optional; only digits, spaces, dashes and brackets, with a + allowed at the start, and 7 to 15 digits."],
    ["Email", "Optional; a valid email address of at most 255 characters."],
    ["Facebook page link", "Optional; must start with https://, because the members' phones open it; at most 255 characters."],
    ["Note", "Optional; at most 200 characters, such as “Closed on holidays”."],
]))

add(("h2", "Logbook Management"))
add(fig("sd-logbook", "Logbook Entry Correction Sequence Diagram", "fig/sd-logbook.png", 6.0))
add(("p", "The Logbook view lists the synchronized entries of a selected date, with a calendar that shows the total of every day that has entries. When the administrator corrects an entry, the local API updates it in the cloud database, recomputes the number of entries and the total of its upload, mirrors the entry into the local backup table, and clears the logbook cache so that the revenue views show the new values. Adding entries by hand creates a new upload for the date; deleting an entry recomputes the totals of its upload, and an upload left without entries is deleted. The date picker, the calendar and the month arrows stop at the current day and month, and the local API refuses a new entry dated in the future, since a logbook page is written after the payments it lists."))
add(("p", "Logbook, and the announcements and the gym information in the Rates view, need the cloud connection. While none is saved on the computer, they show the Connect to the cloud form instead. Because the installer carries the project address and public key, the form asks only for the owner's email address and password. ElectronMain checks them by signing in to Supabase, saves them in neofit-config.json and restarts the application so that the local API uses them; a kept sign-in survives the restart. The Login view does the same after the first owner sign-in on the computer and after a password change."))

add(("h2", "Revenue Analytics and Reports"))
add(fig("sd-revenue", "Revenue Reconciliation Sequence Diagram", "fig/sd-revenue.png", 6.5))
add(("p", "When the administrator opens the Revenue view and chooses a month, the local API gets the logbook uploads through LogbookSync, which queries Supabase only when its cached copy is older than 60 seconds, and passes them to RevenueEngine. RevenueEngine reads the members, their payments and the rates from SQLite and the entries of the month's uploads from Supabase, then builds a daily breakdown with the rules below."))
add(tab("recon", "Revenue Reconciliation Rules", [1.6, 2.5, 2.4], ["Source", "Counted", "Skipped When"], [
    ["Logbook uploads", "The total amount of every upload, on the upload's date.", "Never; the logbook is the primary record."],
    ["Member payments", "The amount of every payment in the member_payments table, on its payment date.", "A logbook entry on the same date has the member's name."],
]))
add(("p", "Two names match when they are equal after removing extra spaces and ignoring case, when one contains the other, or when their Levenshtein distance, the number of single-letter changes needed to turn one into the other, is at most 2 or 30% of the length of the longer name. This tolerates the small differences between a handwritten name and the name in the member records, such as “Rose” and “Rose Garcia”."))
add(("p", "The result gives, for each day, the revenue and count from the logbook and from payments, and their total; the month's revenue by plan; and the comparison with the previous period. RevenueView shows them as a chart and breakdowns, and Download Report asks ReportExporter to produce the same figures as a Word document. A yearly view adds up the twelve months in the same way. The month arrows stop at the current month, since no revenue exists for a month that has not started."))

add(("h2", "Member Invitations and Data Publishing"))
add(fig("sd-invite", "Member Invitation Sequence Diagram", "fig/sd-invite.png", 6.5))
add(("p", "The administrator invites a member from the Member Details window as follows:"))
add(("numbered", [
    "The administrator enters or confirms the member's email address and taps Send Invite. MembersView sends POST /api/members/:id/invite to the local API.",
    "The local API saves the email address and publishes the member at once: it upserts the member's row in member_accounts and the member's payments in member_payments, and stores the new cloud ID in the members table.",
    "The local API then calls the member-access Edge Function with the owner's session. The function checks that the caller is staff or an owner and asks Supabase Auth to create the member's sign-in account, already confirmed, and to email a one-time code to the address.",
    "The function stores the new account's ID in user_id and the time in invited_at, and the Member Details window shows the status “Invited”.",
    "The member enters the code in the mobile application and creates a password; the member screens then load the member's own row, which Row-Level Security allows because its user_id is the member's account.",
]))
add(("p", "If the computer is offline, the invite is not sent and the window shows a notice. Sending an invite again to the same member sends a new code instead of creating a second account; only the administrator may give a new address, in this window, and the existing account then takes it and keeps its password. If the address was changed on the member's phone in the meantime, nothing is overwritten."))
add(("p", "After the invite, the copies are kept up to date through the outbox. Every change that a member can see, such as an edited member, a renewal or a new payment of an invited member, or a change of the rates, adds an item to the sync_outbox table. MemberSync sends the pending items in the order they were queued, after every change and every five minutes, with upsert operations, so that sending an item twice never creates a duplicate. An item is removed only after the cloud database accepts it; a failed item stays in the outbox and its attempts are counted. Deleting an invited member queues a delete, which removes the cloud copy, and asks the member-access function to remove the sign-in account. Every member is published, invited or not, and members saved before the cloud connection existed are queued when the desktop starts."))

add(("h2", "Member Screens"))
add(("p", "After sign-in, the member screens read only the cloud copies. The table below lists what each screen shows and where its data comes from. Row-Level Security limits every query to the member's own rows, so even a changed request cannot return the records of another member."))
add(tab("member-screens", "Member Screens and Their Data", [1.4, 3.0, 2.1], ["Screen", "Shows", "Reads"], [
    ["Member Sign In", "Email and password fields and the Sign In button; the way to get an email code; staff and owner sign in", "Supabase Auth (password)"],
    ["Email Code", "Email field and Send Code, then the code field, Sign In and Resend code", "Supabase Auth (email code, no new accounts)"],
    ["Create Password", "New password typed twice and Save Password; shown after every code sign-in", "Supabase Auth (update password)"],
    ["Home", "Notification bell with the number of unread notifications; plan on two lines, member ID, status, days left with a bar of the time left, start and end dates; last payment; gym card with Open now or Closed now, the hours, the note and the contact details", "member_accounts, member_payments, announcements, gym_info"],
    ["Notifications", "Plan warning with the renewal price when the plan ends within seven days or has ended; the announcements, newest first, with their dates", "rates, announcements"],
    ["Payments", "Number of payments and amount paid this year; payments grouped by year, each with a date tile, amount, period and receipt number; the current payment marked", "member_payments"],
    ["Receipt", "Ticket with the gym's name, amount, PAID stamp and receipt number; date paid, member, plan, period and place of payment; Save as PDF and Share", "member_payments, member_accounts"],
    ["Rates & News", "Monthly, Semi-monthly and Daily switch; the price of each plan for the chosen period, with the member's own plan marked; dated announcements", "rates, announcements"],
    ["Account", "Photo, contact number, email address and password, which the member can change; name and member ID (view only); Sign Out", "member_accounts, Storage, Supabase Auth"],
]))
add(("p", "The days left are counted from today to the expiry date. The bar on Home shows the part of the current period that is left, measured from the start of the period of the latest payment, so a member who renews every month does not see an empty bar; for a plan that has not started, the box shows “Starts” instead of “Started”. The plan “Regular Plan - Semi-Monthly (With Treadmill)” is shown as “Regular Plan” over “Semi-Monthly · With treadmill”. On Payments, the payment whose period covers today is marked “Current”, and year headings with each year's total appear once there are payments in more than one year. Rates & News opens on the period that the member pays, and the “Your plan” mark appears only on the member's own plan and only while that period is shown. When the plan expires within seven days or has expired, the Home screen shows the status, and the Notifications screen opens with a warning to renew at the front desk with the price of the member's plan from the rates, even if the member has not allowed push notifications. The number on the bell is the count of announcements posted after the member last opened the notifications, plus one for the plan warning when the member has not opened the notifications that day; the time of the last opening is kept on the phone for each member account, so opening the list clears the number. The gym card compares the phone's clock with the day's hours: during the hours it shows “Open now” and the closing time, such as “Until 9:00 PM”, and outside them “Closed now” and the next opening, such as “Opens tomorrow at 6:00 AM”. Until the administrator sets the hours, it shows “Hours coming soon” and asks the member to check at the front desk, never “Closed”. Tapping the phone number, the email address or the Facebook page opens the phone's dialer, email application or the page; the Facebook link is shown only when it is an https address. If the gym information cannot be loaded, Home leaves the card out and still shows the membership. The receipt is drawn as a page in the application and saved as a PDF file with Expo Print, or shared with Expo Sharing; it states that it is a payment acknowledgment and not an official receipt of the Bureau of Internal Revenue. The member screens have no payment function: every screen that mentions renewal sends the member to the front desk."))

add(("h2", "Renewal Reminders"))
add(fig("sd-reminder", "Renewal Reminder Sequence Diagram", "fig/sd-reminder.png", 6.3))
add(("p", "Every day at 8:00 AM, Philippine time, pg_cron starts the send-reminders Edge Function. The function selects the member accounts that have a push token and whose expiry date is exactly 7, 3 or 1 day away, skips any account whose last_reminder_on is already today, and sends each remaining member one push notification through the Expo Push Service, with the messages below. The Expo Push Service passes the notification to Firebase Cloud Messaging, which delivers it to the phone. Each reminder is sent with high priority on the application's “Renewal reminders” notification channel, so that Android is less likely to delay it while the phone is idle. The function then sets last_reminder_on to today. When the member taps the notification, NotificationService opens the Home screen, which loads the current membership."))
add(tab("reminders", "Renewal Reminder Messages", [1.0, 2.4, 3.1], ["Days Left", "Title", "Message"], [
    ["7", "Your membership expires in 7 days", "Your plan ends on {expiry date}. Renew at the front desk on your next visit."],
    ["3", "Your membership expires in 3 days", "Your {plan} plan ends on {weekday}, {expiry date}. Renew at the NeoFit front desk to keep it active."],
    ["1", "Your membership expires tomorrow", "Your plan ends tomorrow, {expiry date}. Renew at the NeoFit front desk to keep it active."],
]))
add(("p", "Because the desktop publishes the new expiry date after every renewal, a member who has already renewed is no longer selected for the old date. If the Expo Push Service reports that a push token is no longer valid, for example after the application was removed from the phone, the function clears the token so that no more reminders are sent to it."))

add(("h2", "Staff Accounts"))
add(("p", "The owner adds a staff member with a full name and an email address, on the Staff tab of the phone or on the Staff view of the desktop. The staff-access Edge Function checks that the caller is an owner, refuses an address that already belongs to a member or to another account, creates the sign-in account already confirmed, and has Supabase Auth email a one-time code to it; the database trigger creates the profile with the role “staff”. The staff member enters the code in the mobile application and creates a password, so the owner never knows it. If the email cannot be sent, the account is kept and Send code tries again; the same button serves a staff member who has lost the code or forgotten the password, on an active account only."))

add(("h2", "Front-Desk Member Work on the Phone"))
add(("p", "The staff Members tab lists every member from the staff_members view, with search by name, member number or phone and filters for Active, Expiring Soon and Expired. Staff never write the member tables. They send a request to the member-desk Edge Function, which checks the caller, takes the price from the rates table, never from the phone, and calls a database function that hands out the member number and the receipt number under one lock. A new member gets the first payment in the same transaction; an email address sends the invite at once, and a member without one can be given one later. A renewal is refused if someone else renewed the member at the same moment."))
add(("p", "The new or changed rows carry an empty desk_applied_at. Every five minutes, at start, and before it adds or edits a member, the desktop pulls these rows, adds the members and payments to its own database and marks them applied. A renewal moves the plan and end date only when it ends later than the desktop's record. If a member number was also used on the computer for a member that had not yet reached the cloud, that member takes the next free number."))

add(("h2", "Profile Photos and Own Details"))
add(("p", "Members change their photo and contact number, and staff and the owner their photo and name, in the mobile application. A photo is taken with the camera or chosen from the gallery, resized, and saved as a JPEG of at most 1 MB in the private avatars bucket, in the folder of the sign-in account. Triggers allow a member to change only the push token, contact number and photo, and mark the change for the desktop, which copies the number and the photo into its own record and clears the mark; the Members view and the staff list show the photo. A member changes the email address by giving the current password and then the codes emailed to the new and the current address; database triggers copy the confirmed address to member_accounts and stop an older desktop copy from putting the previous one back. Removing a member deletes the member's photos."))

# ============================ 5. Human Interface Design ============================
add(("h1", "Human Interface Design"))
add(("p", "This section presents the screens of the system and explains the purpose and controls of each. The screens are the interface designs of the system, shown with sample data. The mobile application uses a dark theme with a mint accent, large touch targets and bottom tabs that depend on the role; the desktop application uses a sidebar with six views and offers light and dark modes. Amounts are shown in Philippine pesos and dates in the Philippine format."))

add(("h2", "Mobile Application"))
add(("h3", "Login Screen"))
add(fig("ui-login", "Login Screen", "fig/ui-m-login.png", 2.3))
add(("p", "The Login screen is where the staff and the owner sign in; it is reached from the Member Sign In screen, which the mobile application opens first. It has an email field, a password field and a Sign In button. Errors, such as a wrong password or a disabled account, appear above the fields. After a successful sign-in the session is saved, so the user does not have to sign in again each time the application opens. Below the form, the link “Back to member sign in” returns to the Member Sign In screen."))

add(("h3", "Scan and Processing Screens"))
add(fig("ui-scan", "Scan and Processing Screens", "fig/ui-m-camera+m-processing.png", 4.6))
add(("p", "The Scan screen (a) shows the camera with a frame for aligning the logbook page. Above it, arrows move the log date to an earlier day or back to today, and a badge shows how many Gemini scans are left and when they reset. At the bottom are the shutter button and a gallery button for importing a photo. A tip reminds the user to use good lighting. After capture, the Processing screen (b) shows a progress indicator while the page is being read."))

add(("h3", "Review Screen"))
add(fig("ui-review", "Review Screen", "fig/ui-m-review+m-review-offline.png", 4.6))
add(("p", "The Review screen shows the log date, a thumbnail of the page and the extracted entries as editable rows of name and amount, each with a delete button. The header gives the number of entries, the OCR engine used and the scans used today. Amounts that are not official rates are marked “amount?” and repeated rows “DUP”. The total updates as the user edits, and Confirm & Save starts the save. Screen (a) shows a page read online by Gemini; screen (b) shows the same page read offline by ML Kit, with a warning that the local results may be less accurate."))

add(("h3", "Upload Success and Staff History Screens"))
add(fig("ui-history", "Upload Success and Staff History Screens", "fig/ui-m-success+m-staffhistory.png", 4.6))
add(("p", "The Upload Success screen (a) confirms the save and shows the log date, the number of entries, the total and the time. Its buttons start the next scan or open the history. The staff's History screen (b) lists the user's uploads, with Today and All Time tabs. Each card shows the date, the number of entries, the total, the time and a badge: “Synced” for pages in the cloud database and “Pending Sync” for pages still in the offline queue. Pulling the list down refreshes it and uploads any queued pages."))

add(("h3", "Owner Dashboard and Revenue History Screens"))
add(fig("ui-owner", "Owner Dashboard and Revenue History Screens", "fig/ui-m-dashboard+m-ownerhistory.png", 4.6))
add(("p", "The owner's Dashboard (a) greets the owner and shows four cards with the revenue of today, this week, this month and this year, a chart of the last seven days, and a summary of today's revenue and entries. The Revenue History screen (b) lists all uploads from all staff, newest first; each card shows the date, the staff member who scanned the page, the number of entries and the total. Tapping a card opens the entries of that page."))

add(("h3", "Staff Management and Settings Screens"))
add(fig("ui-settings", "Staff Management and Settings Screens", "fig/ui-m-staffmgmt+m-settings.png", 4.6))
add(("p", "The Staff Management screen (a) has Add staff, the number of active, disabled and total staff accounts, and a card for each staff member with the name, email, status and, when set, the photo. Send code emails a new sign-in code, and the other button disables or enables the account. The Settings screen (b) shows the owner's profile, where the photo, name and password are changed, and offers the upload of waiting pages, Export Reports (CSV) and Sign Out."))

add(("h3", "Members and New Member Screens"))
add(fig("ui-mdesk", "Members and New Member Screens", "fig/ui-m-members+m-addmember.png", 4.6))
add(("p", "The staff Members screen (a) has Add member, a search box, filters by status and a card for each member with the photo or initials, name, member number, plan, end date and status. Tapping a card opens the member, where staff renew the plan and send or resend the invite. The New member screen (b) takes the full name and, optionally, the mobile number and the email address, and three rows of buttons choose the plan; the price and the days it covers are shown before Add member records the member and the first payment."))

add(("h3", "Member Sign In Screen"))
add(fig("ui-mlogin", "Member Sign In Screen", "fig/ui-m-member-login.png", 2.3))
add(("p", "The Member Sign In screen has an email field, a password field and a Sign In button, the link “First time or forgot your password? Get an email code”, a note that members without access should ask the front desk for an invite, and the way to the staff and owner sign-in."))

add(("h3", "Email Code and Create Password Screens"))
add(fig("ui-mcode", "Email Code and Create Password Screens", "fig/ui-m-member-code+m-member-password.png", 4.6))
add(("p", "The Email Code screen (a) is used for the first sign-in and for a forgotten password. After the member sends the email address, it takes the code from the email, signs the member in, and offers a new code once the waiting time has passed. The Create Your Password screen (b) follows every code sign-in and cannot be skipped: the member types a password of at least 8 characters twice and saves it."))

add(("h3", "Home and Notifications Screens"))
add(fig("ui-mhome", "Home and Notifications Screens", "fig/ui-m-member-home+m-member-notifications.png", 4.6))
add(("p", "The Home screen (a) greets the member by first name and has the notification bell at the top right; a red number on the bell counts the unread notifications, up to “9+”. Below it is the membership card: the plan on two lines, the member ID, the status badge, the days left in large numbers in the colour of the status, a bar of the time left in the current period, and a box with the start and end dates of the plan. The last payment opens its receipt. The gym card shows “Open now” with the closing time or “Closed now” with the next opening, today's hours, a “See all hours” link that opens the whole week, the note, and the address, phone number, email address and Facebook page; the last three open the dialer, the email application and the page. The tabs at the bottom open Home, Payments, Rates and Account. Tapping the bell opens the Notifications screen (b). When the plan ends within seven days or has ended, a warning at the top asks the member to renew at the front desk on the next visit, gives the price of the member's plan and states that payments are not made in the application. The announcements follow, newest first, each with its title, date and message; with neither, the screen says “No notifications yet.”"))

add(("h3", "Member Account Screen"))
add(fig("ui-maccount", "Member Account Screen", "fig/ui-m-member-account.png", 2.3))
add(("p", "The Account screen shows the member's name, email address and member ID. The member taps the picture to change the photo, opens Contact number or Email to change them, changes the password by typing the current one and the new one twice, and signs out with the Sign Out button, after confirming. The name is changed only at the front desk."))

add(("h3", "My Payments and Receipt Screens"))
add(fig("ui-mpay", "My Payments and Receipt Screens", "fig/ui-m-member-payments+m-member-receipt.png", 4.6))
add(("p", "The My Payments screen (a) shows the number of payments this year and the amount paid this year, and lists the member's payments, newest first, grouped by year with each year's total. Each row has a date tile with the day and the month, the amount, the period covered and the receipt number; the payment whose period covers today has a filled tile and the tag “Current”. Tapping a payment opens the Receipt screen (b), drawn as a ticket: the gym's name, the amount, the receipt number and a PAID stamp above a tear line, then the date paid, the member, the plan on two lines, the period and the place of payment, with Save as PDF and Share buttons below the note that it is not an official BIR receipt."))

add(("h3", "Renewal Reminder and Rates Screens"))
add(fig("ui-mrates", "Renewal Reminder and Rates Screens", "fig/ui-m-member-reminder+m-member-rates.png", 4.6))
add(("p", "Renewal reminders (a) appear on the phone like other notifications, with the NeoFit icon, even when the application is closed; tapping one opens the Home screen. The Rates & News screen (b) has a Monthly, Semi-monthly and Daily switch that opens on the period the member pays. It shows one card per plan with the price for the chosen period, marks the member's own plan with “Your plan” only under that period, and lists the announcements posted by the administrator, newest first, each with its date."))

add(("h2", "Desktop Application"))
add(("p", "Every view of the desktop application shares the same layout: the NeoFit logo and the navigation sidebar on the left, with the light or dark mode switch and the version number at the bottom, and the content of the selected view on the right. The sidebar also holds Sign Out. The application opens on its Login view, which has the same fields as the mobile Login screen, the box “Keep me signed in on this computer”, selected by default, and the link “Forgot password?”, which emails a code to the gym owner. It asks for the gym owner's account, the same email and password as on the phone. When an update has been downloaded, a notice offers “Restart now”."))
add(("h3", "Dashboard"))
add(fig("ui-d-dashboard", "Desktop Dashboard", "fig/ui-d-dashboard.png", 6.3))
add(("p", "The Dashboard gives the administrator an overview of the gym. Six cards show the active members, today's logbook entries, the total members, and the revenue of today, this month and this year. Below them, Today's Logbook Entries lists the entries scanned today with their name, amount, and the time and staff member of the scan, and Membership Alerts lists the members whose plans have expired or will expire soon. The Add New Member button opens the member form."))

add(("h3", "Members"))
add(fig("ui-d-members", "Members View", "fig/ui-d-members.png", 6.3))
add(("p", "The Members view lists all members with their ID, name, address, plan, plan expiry and status. A search box finds members by name or ID, and a filter shows only one status. Each row has Details, Edit and Delete buttons. The member form, opened by Add New Member or Edit, collects the name, contact number, address, photo, plan, dates and payment amount, which is filled in from the rate table, and the email address, which the member uses for the member screens. The contact number and the photo are optional; the email address is required. The list shows each member's photo or initials, and members that staff added on the phone appear within a few minutes."))

add(("h3", "Member Details and App Invite"))
add(fig("ui-d-invite", "Member Details and App Invite", "fig/ui-d-member-invite.png", 6.3))
add(("p", "The Details button opens the Member Details window with the member's plan, status, joined date, plan expiry and last payment. Its Member App Access section shows whether the member has been invited, the member's email address and the Send Invite button, and it explains what the member will see. The Edit and Renew buttons open the member form; renewing records a new payment with its receipt number."))

add(("h3", "Rates"))
add(fig("ui-d-rates", "Rates View", "fig/ui-d-rates.png", 6.3))
add(("p", "The Rates view shows NeoFit's official rates as a table of editable prices: one row for each plan category and treadmill option, and one column each for the monthly, semi-monthly and daily price. Save Rates stores the changes, and Reset Default restores the official rates. A note explains that the changes apply at once to revenue computations, the revenue report, the member forms and the rates in the member screens. Below the gym details, Announcements for Members lists the posted announcements with their dates and Remove buttons, and Post Announcement adds a new one with a title and a message. Gym hours and contact for members, above the announcements, has a table of the seven days with a Closed box and the opening and closing times of each day, and fields for the address, phone, email, Facebook page link and an optional note, saved with Save Gym Information."))

add(("h3", "Revenue"))
add(fig("ui-d-revenue", "Revenue View", "fig/ui-d-revenue.png", 6.3))
add(("p", "The Revenue view shows the reconciled revenue of the selected month. The top panel gives the total revenue, its change from the previous period, arrows for moving between months, tabs for revenue, logbook entries and payments, and a chart of the daily totals with the peak day marked. Below it are the month's and the year's revenue, the revenue breakdown by source (member payments and logbook scans) and the plan breakdown. Download Report saves the same figures as a Word document."))

add(("h3", "Staff"))
add(fig("ui-d-staff", "Staff View", "fig/ui-d-staff.png", 6.3))
add(("p", "The Staff view adds a staff account from a full name and an email address with Add and send code, and lists the accounts with Send code, Disable and Enable buttons. It needs the cloud connection."))

add(("h3", "Logbook"))
add(fig("ui-d-logbook", "Logbook View", "fig/ui-d-logbook.png", 6.3))
add(("p", "The Logbook view shows the entries synchronized from the mobile application. A date picker opens a calendar that shows the total of each day with entries. For the selected date, the view gives the number of entries and their total, and it lists each entry with its name, amount, source and time, with Edit and Delete buttons. The administrator can also add entries by hand, for example for a page that was not scanned, and delete all the entries of a date."))

FIG_ENTRIES = [(FIGURES[k]["label"], FIGURES[k]["name"]) for k in FIG_ORDER]
TAB_ENTRIES = [(TABLES[k]["label"], TABLES[k]["name"]) for k in TAB_ORDER]

# fill in cross-references that depend on numbering
for i, (kind, payload) in enumerate(DOC):
    if isinstance(payload, str) and "__RATES__" in payload:
        DOC[i] = (kind, payload.replace("Table __RATES__", TABLES["rates"]["label"]))
TABLES["input"]["rows"] = [[f, r.replace("Table __STATUS__", TABLES["status"]["label"])] for f, r in TABLES["input"]["rows"]]


def without_interface():
    """The SDD without Section 5 (Human Interface Design), for the version submitted before the system is
    built. Section 5 comes last, so the figures and tables before it keep their numbers. Returns the
    blocks and the entries of the lists of figures and tables."""
    cut = DOC.index(("h1", "Human Interface Design"))
    swaps = [
        (", the interaction of the components in each main function, and the design of the user interfaces.",
         ", and the interaction of the components in each main function."),
        (" The screens in Section 5 are the interface designs of the planned system, shown with sample data.",
         " The prototype screens of the system are presented in the SRS."),
        ("it gives the UI/UX Designer the screen designs to follow;",
         "it gives the UI/UX Designer the screens, data and controls that each interface must provide;"),
    ]
    doc = list(DOC[:cut])
    for a, b in swaps:
        hits = [i for i, (k, p) in enumerate(doc) if isinstance(p, str) and a in p]
        assert len(hits) == 1, a
        k, p = doc[hits[0]]
        doc[hits[0]] = (k, p.replace(a, b))
    figs = {p for k, p in doc if k == "figure"}
    tabs = {p for k, p in doc if k == "table"}
    return (doc, [(FIGURES[k]["label"], FIGURES[k]["name"]) for k in FIG_ORDER if k in figs],
            [(TABLES[k]["label"], TABLES[k]["name"]) for k in TAB_ORDER if k in tabs])
