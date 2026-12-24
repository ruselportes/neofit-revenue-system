# -*- coding: utf-8 -*-
"""Content of the Software Test Document (IT 428 STD template). The test cases trace to FR-01 to FR-14 and UC-01 to UC-14
of the SRS. Execution columns (actual result, status) stay empty until the tests are run."""

SYSTEM = "Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym"
TITLE_LINES = ["Revenue Collection and Monitoring System with AI-Integrated", "Logbook Scanning for NeoFit Fitness Gym"]  # header
TITLE_PAGE_LINES = ["Revenue Collection and Monitoring System", "with AI-Integrated Logbook Scanning", "for NeoFit Fitness Gym"]  # title page
DOC_TITLE = "Software Test Documentation"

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


# ---------------------------------------------------------------- test cases
# (title, requirement, use case, preconditions, steps, test data, expected result)
TC = [
    # ---- FR-01 User Authentication and Role-Based Access ----
    ("Staff Sign-In and Staff Screens", "FR-01", "UC-01",
     "An active staff account exists in the cloud authentication service. The phone is online.",
     ["Open the mobile application and tap “Staff and owner sign in”.", "Enter the staff email address and password.", "Tap Sign In."],
     "Active staff account A",
     "The staff screens open with the tabs Scan, Members, History and Account only. Dashboard, Staff and Settings are not shown."),
    ("Owner Sign-In and Owner Screens", "FR-01", "UC-01",
     "An active owner account exists. The phone is online.",
     ["Open the staff and owner sign-in screen.", "Enter the owner email address and password.", "Tap Sign In."],
     "Owner account",
     "The owner screens open with the tabs Dashboard, Scan, History, Staff and Settings."),
    ("Wrong Staff or Owner Password", "FR-01", "UC-01",
     "An active staff account exists.",
     ["Enter the staff email address with a wrong password and tap Sign In.", "Enter an address that has no account and any password, and tap Sign In."],
     "Active staff account A; wrong password; unknown address",
     "Both attempts show an error, the user stays on the sign-in screen, and no screen of any role opens."),
    ("Disabled Staff Account Refused", "FR-01, FR-07", "UC-01, UC-07",
     "Staff account B has been disabled by the owner (Test Case #27).",
     ["Sign in on the phone with staff account B and the correct password."],
     "Disabled staff account B",
     "The system refuses access, signs the account out at once and explains that the account has been disabled."),
    ("Owner Changes Password and Profile", "FR-01", "UC-01",
     "The owner is signed in on the phone.",
     ["Open Settings, open Name, change it and save.", "Open Password, enter a new password and save.", "Sign out and sign in with the new password."],
     "Owner account; new name; new password of at least 8 characters",
     "The new name appears in Settings and on new uploads. The old password is refused and the new one is accepted."),
    ("Desktop First Sign-In with the Owner's Account", "FR-01", "UC-01",
     "The desktop application is installed on a computer where it has never been opened. The computer has internet.",
     ["Open the desktop application.", "Sign in with staff account A.", "Sign in with the owner's email address and password.", "After the application restarts, open Logbook."],
     "Staff account A; owner account",
     "The staff account is refused with a message that only the gym owner's account can sign in. The owner's account opens the dashboard; the application restarts once to save the cloud connection, keeps the owner signed in, and Logbook loads without asking for the cloud login."),
    ("Desktop Keep Me Signed In", "FR-01", "UC-01",
     "The administrator account exists. The desktop application is closed.",
     ["Open the application, sign in with “Keep me signed in on this computer” ticked.", "Close the application fully and open it again.", "Open the file neofit-session.bin in the application's data folder with a text editor.", "Sign in again with the box unticked, close and reopen the application."],
     "Owner account",
     "After step 2 the dashboard opens without the password, after a short “Starting…” screen. The saved file is not readable as plain text. After step 4 the Login view opens."),
    ("Desktop Sign Out Cancels the Saved Sign-In", "FR-01", "UC-01",
     "The administrator is signed in with “Keep me signed in”.",
     ["Click Sign out in the sidebar.", "Close and reopen the application.", "Enter a wrong password eight times, then the correct one.", "Wait 5 minutes and sign in with the correct password."],
     "Owner account",
     "The Login view opens and asks for the password. The saved sign-in file is deleted, and the earlier token is refused by the local API. After eight wrong passwords even the correct one is refused with a message to wait; after 5 minutes it signs in."),
    ("Desktop Sign-In Without Internet", "FR-01", "UC-01",
     "The owner has signed in once on this computer with internet and then signed out. A second computer has the application installed but has never been opened.",
     ["Turn off the internet on the first computer.", "Sign in with the owner's password.", "Sign out and sign in with a wrong password.", "Turn off the internet on the second computer and sign in with the owner's account."],
     "Owner account; a wrong password",
     "On the first computer the owner's password opens the dashboard and the wrong password is refused. The second computer refuses the sign-in with a message that the first sign-in on this computer needs the internet."),
    ("Desktop Refuses a Changed Owner Password", "FR-01", "UC-01",
     "The owner has signed in on the desktop. The computer has internet.",
     ["Change the owner's password in Settings on the phone.", "Sign out on the desktop and sign in with the old password.", "Sign in with the new password.", "After the application restarts, open Logbook."],
     "Owner account; old and new passwords",
     "The old password is refused even though the computer saved it. The new password opens the dashboard and the application restarts once to save it for the cloud connection; Logbook still loads."),
    ("Phone Stays Signed In Without Signal", "FR-01, FR-12", "UC-01, UC-12",
     "Staff account A and member account M1 have each signed in once with a connection.",
     ["Close the application fully.", "Turn on airplane mode and open the application.", "Turn the connection back on and wait.", "Repeat with the member account."],
     "Staff account A; member account M1",
     "The application opens on the user's own screens without the sign-in screen, and stays signed in when the connection returns."),
    ("Phone Signs Out When the Account Is Refused", "FR-01, FR-07", "UC-01, UC-07",
     "Staff account A is signed in on a phone that is offline.",
     ["While the phone is offline, the owner disables staff account A.", "Turn the phone's connection back on, or bring the application back to the front."],
     "Staff account A",
     "When the server answers, the application signs the user out and shows that the account has been disabled."),
    # ---- FR-02 Logbook Page Capture ----
    ("Capture a Page with the Camera", "FR-02", "UC-02",
     "The staff member is signed in and camera access is allowed. AI scans are left for the day.",
     ["Open Scan.", "Keep today's date, align the page in the frame and tap the shutter."],
     "Logbook page P1 (legible, 12 lines)",
     "The camera view shows the frame guide and the number of AI scans left. The image passes to the Processing screen with today's date."),
    ("Import from the Gallery and Select an Earlier Date", "FR-02", "UC-02",
     "The staff member is signed in and gallery access is allowed.",
     ["Open Scan and move the log date back two days.", "Try to move the date past today.", "Tap the gallery button and choose a photo of a page."],
     "Photo of logbook page P2",
     "The earlier date is kept for the page. The date cannot move past today. The imported photo is read like a captured page."),
    ("Daily AI Scan Limit", "FR-02, FR-03", "UC-02, UC-03",
     "Five online scans have been used since 8:00 AM.",
     ["Open Scan and capture a page while online.", "Repeat after 8:00 AM the next day."],
     "Any logbook page",
     "The counter shows that no AI scans are left and when the count resets; the page is read offline with ML Kit. After 8:00 AM the counter is back to five."),
    # ---- FR-03 Hybrid AI OCR Extraction ----
    ("Online Reading with Gemini 2.5 Flash", "FR-03", "UC-03",
     "The phone is online and AI scans are left.",
     ["Capture logbook page P1.", "Wait for the review screen."],
     "Page P1 and its manual transcription",
     "The entries appear within 30 seconds, labelled “Gemini 2.5 AI”, with names and amounts that match the transcription; one AI scan is used."),
    ("Offline Reading with ML Kit and Text Cleanup", "FR-03", "UC-03",
     "The phone is in airplane mode.",
     ["Capture a page whose lines include “3. AJ – 60”, “Ian – 450 – G-Cash” and “P450.”."],
     "Test page P3 with row numbers, payment tags and peso signs",
     "The entries appear within 5 seconds, labelled “Local ML Kit”, with a warning that the results may be less accurate. Row numbers, payment tags and peso signs are removed (SDD cleanup rules)."),
    ("Unreadable Amount Left Blank", "FR-03", "UC-03",
     "The phone is online or offline.",
     ["Capture a page with a line whose amount is smudged or missing."],
     "Test page P4 with the line “Janice” and a smudged amount",
     "The entry keeps the name and leaves the amount empty; no amount is guessed."),
    # ---- FR-04 Entry Validation and Review ----
    ("Amount Not in the Rate Table Flagged", "FR-04", "UC-04",
     "Entries have been extracted from a page.",
     ["Read a page that contains the amounts 70 and 75.", "Look at the review screen."],
     "Test page P5 with 70 and 75",
     "75 is marked “amount?”; 70 is not marked. The flag does not block saving."),
    ("Repeated Lines Flagged", "FR-04", "UC-04",
     "The phone is offline.",
     ["Read a page with the line “Rose – 90” written twice."],
     "Test page P6",
     "Both lines are marked “DUP”."),
    ("Edit, Delete, Add and Confirm Entries", "FR-04", "UC-04",
     "The review screen shows extracted entries.",
     ["Edit one amount, delete one row and add one row by hand.", "Delete every name and tap Confirm and Save.", "Restore the names, tap Confirm and Save, and confirm."],
     "Entries of page P1",
     "The total updates after every edit. With no named entry the system asks for at least one entry. The confirmation shows the number of entries, the date and the total before saving."),
    # ---- FR-05 Offline Queue and Synchronization ----
    ("Save a Page While Online", "FR-05", "UC-05",
     "A page has been confirmed and the phone is online.",
     ["Confirm and save the page.", "Open History."],
     "Page P1",
     "The success screen shows the date, entries, total and time within 10 seconds; the upload is in the cloud database and History shows it as synced."),
    ("Offline Queue and Later Synchronization", "FR-05", "UC-05",
     "The phone is in airplane mode.",
     ["Confirm and save two pages.", "Close the application, turn the connection on and open History.", "Pull the list down to refresh twice."],
     "Pages P2 and P3",
     "Both pages are kept on the phone and History shows them as pending. After the connection returns they upload within 10 seconds per page, and refreshing twice creates no duplicate uploads or entries."),
    # ---- FR-06 Owner Revenue Monitoring ----
    ("Owner Dashboard Totals", "FR-06", "UC-06",
     "Uploads exist for today, earlier this week, this month and this year.",
     ["Sign in as the owner and open Dashboard.", "Add up the same uploads by hand."],
     "Test uploads with known totals",
     "The totals for today, this week from Monday, this month and this year match the manual tally, the dashboard opens within 5 seconds, and the chart shows the last seven days."),
    ("Owner Revenue History and Entries", "FR-06", "UC-06",
     "Uploads from two staff accounts exist.",
     ["Open History as the owner.", "Tap one upload."],
     "Uploads by staff A and staff C",
     "Every upload is listed, newest first, with its date, staff member, number of entries and total; the upload opens its entries."),
    ("Export Revenue Records as CSV", "FR-06", "UC-06",
     "Uploads exist.",
     ["Open Settings and tap Export Reports (CSV).", "Open the file in a spreadsheet."],
     "Existing uploads",
     "A CSV file of the latest uploads is produced and opens with one row per upload and the same totals as History."),
    # ---- FR-07 Staff Account Management ----
    ("Disable and Re-enable a Staff Account", "FR-07", "UC-07",
     "The owner is signed in; staff account B is active.",
     ["Open Staff, disable staff account B and confirm.", "Re-enable the account."],
     "Staff account B",
     "The counts of active and disabled accounts change. While disabled, the account cannot sign in (Test Case #4) and its earlier uploads remain; after re-enabling it can sign in again."),
    # ---- FR-08 Member Management ----
    ("Add a Member with a Payment Receipt", "FR-08", "UC-08",
     "The administrator is signed in to the desktop application.",
     ["Open Members and click Add New Member.", "Enter a name, an email address, the plan Regular Plan - Monthly (No Treadmill) and today's start date; leave the contact number and photo empty.", "Save."],
     "Name “Ana Reyes”; email anareyes@example.com",
     "The member gets the next free member ID, the payment is recorded with the amount of the rate and a receipt number in the form YYYY-MMDD-NN, and the status is Active."),
    ("Member Name and Contact Number Rules", "FR-08", "UC-08",
     "The member form is open.",
     ["Type “Ian3 Reyes!” in the name.", "Save a name with one letter.", "Type “0917abc1234” in the contact number.", "Save a contact number with 6 digits, then one with 11 digits.", "Save “Niño Peña” as the name."],
     "Names and contact numbers listed in the steps",
     "Digits, symbols and letters are dropped as typed; a one-letter name and a 6-digit number are refused with the rule; 09171234567 and “Niño Peña” are saved. The local API refuses the same wrong values sent directly."),
    ("Member Email Required and Unique", "FR-08", "UC-08",
     "Member Ana Reyes exists with anareyes@example.com.",
     ["Save a new member without an email address.", "Save a new member with anareyes@example.com."],
     "Email addresses listed in the steps",
     "Both are refused: the first asks for the email address, the second names the member who already uses the address. Nothing is saved."),
    ("Future Start Date and Member Status", "FR-08", "UC-08",
     "The member form is open.",
     ["Add a member whose plan starts in five days.", "Check members whose plans end in three days, ended yesterday and end in a month."],
     "Start date today + 5 days; existing test members",
     "The new member is Pending. The others are Expiring Soon, Expired and Active, following the status rules of the SDD."),
    ("Renew a Membership", "FR-08", "UC-08",
     "An active member's plan ends in 3 days; an expired member exists.",
     ["Open Details of the active member and click Renew.", "Renew the expired member.", "Open the Renew dialog for a member in two windows, renew in the first, then renew in the second."],
     "Two test members",
     "Each renewal records a new payment with a new receipt number. The active member's new period starts the day after the current one ends; the expired member's starts today. The second window's renewal is refused and adds no second payment."),
    ("Delete a Member", "FR-08", "UC-08",
     "An invited member exists.",
     ["Click Delete on the member.", "Cancel, then delete again and confirm.", "Try to sign in on the phone as that member."],
     "Invited test member",
     "The system asks for confirmation first. After deleting, the member, the cloud copy and the sign-in account are removed, and the member can no longer sign in."),
    ("Invite a Member to the Member Screens", "FR-08", "UC-08",
     "A member with an email address exists and has not been invited.",
     ["Open Details and click Send Invite.", "Click Send a new code later.", "Disconnect the computer and try again."],
     "Member M1 with a test inbox",
     "The status shows Invited and the member receives a one-time code by email. A second invite sends a new code without a second account. Offline, a notice is shown and nothing is sent."),
    ("Desktop Dashboard Alerts", "FR-08", "UC-08",
     "Members with expired and expiring plans exist, and entries were scanned today.",
     ["Open Dashboard."],
     "Test members and today's uploads",
     "The cards show active members, today's entries and revenue; Membership Alerts lists the expired and expiring members; today's entries show name, amount, time and staff member."),
    # ---- FR-09 Rates and Announcements ----
    ("Edit, Reset and Publish Rates", "FR-09", "UC-09",
     "The administrator is signed in; the computer is online.",
     ["Change the Regular No Treadmill monthly rate to 750 and click Save Rates.", "Open Rates & News on a member's phone.", "Click Reset Default and save.", "Repeat the change while offline, then reconnect."],
     "Rate 750",
     "Revenue and the member form use 750, and the member screens show it. Reset restores the official rates. Offline, the rates are saved locally and published when the connection returns."),
    ("Post and Remove Announcements", "FR-09", "UC-09",
     "The computer is online.",
     ["Post an announcement with a title and a message.", "Remove it after confirming.", "Disconnect and open Rates."],
     "Title “Holiday hours on Nov 1–2”",
     "The announcement appears in the member's Notifications and Rates & News with its date, and the number on the bell goes up by one; it disappears after removal. Offline, posting and removing are disabled with a notice."),
    ("Set the Gym Hours and Contact Details", "FR-09", "UC-09",
     "The administrator is signed in; the desktop is connected to the cloud database; no gym details have been saved yet.",
     ["Open Rates and look at Gym hours and contact for members.", "Set Sunday to 7:00 AM to 12:00 PM and keep Monday to Saturday at 6:00 AM to 9:00 PM; enter the address, phone, email, Facebook link and note; click Save Gym Information.", "Open Home on a member's phone.", "Tick Closed for Sunday and save again."],
     "Phone 0908 305 2660; Facebook link https://www.facebook.com/…; note “Closed on holidays.”",
     "The form first shows 6:00 AM to 9:00 PM for Monday to Saturday with Sunday closed and says the hours are not set yet. After saving, a message confirms it, the not-set note is gone, and the member's gym card shows the saved hours and contact details. After the second save, Sunday shows Closed in the member's week."),
    ("Gym Information Rules", "FR-09", "UC-09",
     "The administrator is on the Rates view with the gym details form.",
     ["Set Monday to close at 6:00 AM, the same time it opens, and save.", "Fix Monday; enter the phone “09A8-305”, then a phone with 5 digits, and save each.", "Fix the phone; enter the email “neofit@gym” and save.", "Fix the email; enter the Facebook link “http://facebook.com/neofit” and save.", "Send PUT /api/gym-info with only five days of hours."],
     "Invalid values given in the steps",
     "Nothing is saved in each case, and the system explains the rule: “Monday: the closing time must be after the opening time.”, the contact number rule, an invalid email address, “The Facebook link must start with https://” and “Give the hours for all seven days.”"),
    # ---- FR-10 Logbook Management ----
    ("View Logbook Entries by Date", "FR-10", "UC-10",
     "Synchronized uploads exist; the computer is online.",
     ["Open Logbook and open the calendar.", "Select a day with entries."],
     "Test uploads",
     "The calendar marks the days with entries and their totals; the day lists each entry with its name, amount, source and time, and the view opens within 3 seconds."),
    ("Add, Edit and Delete Logbook Entries", "FR-10", "UC-10",
     "A day with entries is selected.",
     ["Add two entries by hand.", "Edit one amount.", "Delete one entry.", "Delete all entries for the date and confirm."],
     "Two manual entries",
     "Each change reaches the cloud database and the day's totals are recomputed; Revenue shows the new values. Deleting all entries asks for confirmation first."),
    ("No Future Logbook Dates", "FR-10", "UC-10",
     "The Logbook view is open on the current month.",
     ["Try to pick tomorrow in the date picker.", "Try the next-month arrow.", "Send an entry dated tomorrow to the local API."],
     "Tomorrow's date",
     "Future days cannot be picked, the arrow is disabled at the current month, and the API refuses the entry with a message."),
    ("Connect the Desktop to the Cloud", "FR-10", "UC-10",
     "The installed application has no saved cloud connection.",
     ["Open Logbook.", "Enter a wrong owner password and connect.", "Enter the correct owner email address and password and connect."],
     "Owner cloud account",
     "The Connect to the cloud form asks only for the owner's email address and password. A wrong password is refused with a message. The correct login is saved, the application restarts, and Logbook and announcements work."),
    # ---- FR-11 Revenue Analytics and Reports ----
    ("Revenue Reconciliation Counts Each Payment Once", "FR-11", "UC-11",
     "On one day, member Ana Reyes paid ₱700 at the desk and the logbook page of that day has “Ana – 700”; another member paid ₱450 with no logbook line.",
     ["Open Revenue for the month.", "Open the breakdown of that day.", "Compare with a manual tally."],
     "The payments and uploads in the preconditions",
     "Ana's payment is counted once, from the logbook; the ₱450 payment is counted from member payments. The month's total matches the manual tally."),
    ("Revenue Month Limits and Offline Revenue", "FR-11", "UC-11",
     "Revenue is open on the current month.",
     ["Try the next-month arrow.", "Disconnect the computer and reopen Revenue."],
     "Current month",
     "The arrow is disabled at the current month. Offline, the revenue from the desktop's own records is shown, and the logbook scans are added when the connection returns."),
    ("Download the Word Revenue Report", "FR-11", "UC-11",
     "Revenue data exists for the month.",
     ["Click Download Report.", "Open the file in Microsoft Word."],
     "Month with test data",
     "A .docx report is produced within 10 seconds with the same totals and breakdowns as the Revenue view."),
    # ---- FR-12 Member Sign-In and Membership Status ----
    ("Member Sign-In with Email and Password", "FR-12", "UC-12",
     "Member M1 has been invited and has a password.",
     ["Open the application on the Member Sign In screen and sign in.", "Sign in with a wrong password.", "Sign in with an address that is not a member."],
     "Member M1; wrong password; unknown address",
     "The correct sign-in opens Home within 5 seconds. Both wrong attempts give the same message, so the screen does not reveal who is a member."),
    ("First Sign-In with an Email Code", "FR-12", "UC-12",
     "Member M2 has been invited and has never signed in.",
     ["Tap “Get an email code”, enter the address and tap Send Code.", "Type the code and sign in.", "Close the application on Create Your Password and reopen it.", "Save a password of 7 characters, then one of 8 characters typed twice."],
     "Member M2; emailed code",
     "The code signs the member in. Create Your Password appears again after reopening and cannot be skipped. 7 characters are refused; 8 are saved and Home opens."),
    ("Forgotten Password and Code Errors", "FR-12", "UC-12",
     "Member M1 has a password.",
     ["Ask for a code, then ask again at once.", "Type a wrong code.", "Use “I already have a code” with the code from the invite.", "Create a new password."],
     "Member M1; wrong code",
     "A new code can be asked for only after the waiting time. A wrong or expired code shows one clear error. A correct code leads to Create Your Password, and the old password stops working."),
    ("Staff Code Sign-In; No Reveal", "FR-12, FR-01", "UC-12, UC-01",
     "Staff account A exists; one address has never been invited.",
     ["On the Member Sign In screen, ask for a code for the staff address and use it.", "Sign in on the same screen with the staff email address and password.", "Ask for a code for the address that was never invited."],
     "Staff account A; uninvited address",
     "The staff code leads to Create Your Password and then to the staff screens. The staff password opens the staff screens. The uninvited address receives no email, and the screen does not say whether it is invited."),
    ("Member Changes the Password", "FR-12", "UC-12",
     "Member M1 is signed in.",
     ["Open Account and change the password with a wrong current password.", "Change it with the correct current password.", "Sign out and sign in with the new password."],
     "Member M1",
     "A wrong current password is refused. With the correct one the new password is saved and works; the name and member ID cannot be edited."),
    ("Member Home Screen", "FR-12, FR-14", "UC-12, UC-14",
     "Member M1 has a Regular Plan - Semi-Monthly (With Treadmill) from Sep 15 to Sep 30 and today is Sep 27.",
     ["Open Home.", "Change the plan dates on the desktop so the plan starts next week, and refresh Home."],
     "Member M1 with the dates given",
     "Home shows the bell, “Regular Plan” over “Semi-Monthly · With treadmill”, the member ID, Expiring Soon, 3 days left with a bar of the time left, Started Sep 15, 2026 and Plan ends Sep 30, 2026, the last payment and the gym card; it shows no renewal notice and no announcement. For the later plan the box shows “Starts” and the status is Pending."),
    ("Notification Bell and Plan Warning", "FR-12, FR-14", "UC-12, UC-14",
     "Member M1's plan ends in 3 days; two announcements are posted; M1 has never opened the notifications on this phone.",
     ["Open Home and read the number on the bell.", "Tap the bell.", "Go back to Home.", "Post a new announcement on the desktop and refresh Home.", "Open the notifications, then set the phone's date to the next day and open Home.", "Sign in on the same phone as member M2, whose plan is active, and open Home."],
     "Members M1 and M2",
     "The bell shows 3. Notifications lists first the warning “Your plan ends soon.” with ₱450.00 and the note that payments are not made in the app, then the announcements, newest first, with their dates. Back on Home the bell has no number. After the new post it shows 1. On the next day it shows 1 again for the plan warning. M2's count is kept apart from M1's and has no plan warning."),
    ("Gym Card: Open, Closed and Not Set", "FR-12, FR-09", "UC-12, UC-09",
     "The gym hours are Sunday closed and Monday to Saturday 6:00 AM to 9:00 PM, with the address, phone, email, Facebook link and note set.",
     ["Open Home on a Monday at 10:00 AM.", "Tap “See all hours”.", "Open Home on a Monday at 5:00 AM, a Monday at 10:00 PM and a Saturday at 10:00 PM.", "Tap the phone number, the email address and Facebook.", "Clear the hours in the cloud database and open Home."],
     "Phone clock set to the times given",
     "At 10:00 AM the card shows “Open now” and “Until 9:00 PM”, and Today 6:00 AM – 9:00 PM; the week lists Monday to Sunday with Sunday Closed. At 5:00 AM it shows “Closed now” and “Opens today at 6:00 AM”, at 10:00 PM “Opens tomorrow at 6:00 AM”, and on Saturday night “Opens Monday at 6:00 AM”. The phone number opens the dialer, the email address the email application and Facebook the gym's page. With no hours, the card shows “Hours coming soon” and “Ask at the front desk.”, never “Closed now”."),
    ("Rates and News for the Member", "FR-12, FR-09", "UC-12, UC-09",
     "Member M1 pays semi-monthly for the Regular Plan with treadmill.",
     ["Open Rates & News.", "Switch to Monthly and Daily."],
     "Member M1",
     "The screen opens on Semi-monthly; “Your plan” marks only Regular Plan / With Treadmill, and only under Semi-monthly. Prices follow the chosen period, and the announcements show their dates."),
    # ---- FR-13 Member Payment History and Receipts ----
    ("Member Payment History", "FR-13", "UC-13",
     "Member M1 has three payments this year and two last year; one covers today.",
     ["Open Payments."],
     "Member M1",
     "The screen opens within 3 seconds with “3 payments” and the amount paid this year. The payments are grouped by year with each year's total; the payment that covers today has a filled date tile and the tag “Current”."),
    ("Receipt, PDF and Share", "FR-13", "UC-13",
     "Member M1 is signed in and has payments.",
     ["Tap a payment.", "Tap Save as PDF and open the file.", "Tap Share and choose a messaging application.", "Turn on airplane mode and open Payments."],
     "Member M1",
     "The receipt shows the gym's name, amount, PAID stamp, receipt number, date paid, member, plan on two lines, period and place of payment, and the note that it is not an official BIR receipt. The PDF is saved within 5 seconds with the same details. Offline, a notice asks the member to try again when connected."),
    # ---- FR-14 Membership Renewal Reminders ----
    ("Renewal Reminders 7, 3 and 1 Days Before", "FR-14", "UC-14",
     "Members M1, M2 and M3 have allowed notifications; their plans end in 7, 3 and 1 days.",
     ["Close the application and lock the phones.", "Run the send-reminders function at 8:00 AM, or start it by hand.", "Tap one notification."],
     "Members M1 to M3 with the dates given",
     "Each member receives one notification with the message of their day, within 10 minutes after 8:00 AM, shown on the phone even with the application closed and the phone locked. Tapping it opens Home."),
    ("Reminder Once per Day and Special Cases", "FR-14", "UC-14",
     "Reminders were sent today (Test Case #58).",
     ["Run the function again the same day.", "Renew M2 on the desktop and run it the next day.", "Deny notifications for member M4 whose plan ends in 3 days.", "Remove the application from M3's phone and run the function."],
     "Members M1 to M4",
     "No second reminder is sent the same day; M2 gets no reminder for the old date; M4 gets no notification but the bell on Home counts the plan warning and Notifications shows it; M3's invalid push token is cleared."),
    # ---- Member privacy (FR-12, FR-13, security) ----
    ("Member Privacy with Two Member Accounts", "FR-12, FR-13", "UC-12, UC-13",
     "Members M1 and M2 are invited and have payments.",
     ["Sign in as M1 and note the payments shown.", "With M1's session, request M2's member_accounts and member_payments rows through the Supabase API.", "Sign in as M2 and repeat in the other direction."],
     "Members M1 and M2",
     "Each member sees only their own membership and payments. Row-Level Security returns no rows of the other member, and M1 cannot change any field except their own push token, contact number and photo."),
    ("Members Cannot Read the Logbook or Staff Data", "FR-12, FR-01", "UC-12, UC-01",
     "Member M1 is signed in.",
     ["With M1's session, request the profiles, logbook_uploads and logbook_entries tables through the Supabase API.", "Try to insert an announcement.", "Try to change the hours and the phone number in gym_info."],
     "Member M1",
     "Every request returns no rows or is refused; members have no access to the logbook, the uploads, the staff profiles or the records of other members, and gym_info is unchanged, although M1 can read it."),
    # ---- Installation and updates (maintainability) ----
    ("Install the Android Application from the Download Page", "MAINTAINABILITY", "UC-01, UC-12",
     "An Android phone (Android 7.0 or later) without the application; the download page is published.",
     ["Open the download page on the phone and download the APK.", "Allow installation from this source and install it.", "Open the application."],
     "Test phones with an older and a newer Android version",
     "The APK downloads and installs, and the application opens on the Member Sign In screen."),
    ("Over-the-Air Update and New Version Alert of the Mobile Application", "MAINTAINABILITY", "UC-01",
     "The application is installed; a new over-the-air update has been published to its channel.",
     ["Open the application with a connection.", "Repeat with no connection.", "Publish a newer APK and its version number on the download page, and open the application with a connection.", "Tap Later and open the application again.", "Tap Download, and install the new APK over the old one."],
     "Test update with a visible text change; an APK with a higher version number",
     "With a connection an “Updating” window shows while the update downloads, then the application restarts on the new version and the user stays signed in. Without a connection a short “Update skipped” notice shows and the current version opens. When the download page offers a newer APK, a “New version available” window shows; Later closes it until the next opening, and Download opens the page. The new APK installs without removing the old one, and the window no longer shows."),
    ("Automatic Desktop Update", "MAINTAINABILITY", "UC-01",
     "An older desktop version is installed; a newer version is published on GitHub Releases.",
     ["Open the desktop application and wait.", "Click Restart now."],
     "Older and newer installers",
     "The application finds the new version, shows the download progress and offers Restart now. After the restart the new version runs, its number is shown, and the administrator stays signed in."),
    # ---- Staff accounts, own details and front-desk work on the phone ----
    ("Owner Adds a Staff Account", "FR-07, FR-01", "UC-07, UC-01",
     "The owner is signed in on the phone, and the desktop is connected to the cloud database; two new test inboxes are ready.",
     ["On the phone, open Staff, tap Add staff, enter a name and an email address and tap Add and send code.", "As the new staff member, get the emailed code, type it and create a password.", "Add a second staff account from the Staff view of the desktop."],
     "Two new test addresses",
     "Each account is listed as active and receives a code. The code leads to Create Your Password and then to the staff screens."),
    ("Staff Sign-In Code and Refused Addresses", "FR-07", "UC-07",
     "An active staff account and an invited member exist.",
     ["Tap Send code on the staff account and use the new code.", "Add staff with the member's email address, then with the staff account's address.", "Disable the account and look for Send code."],
     "Member M1 address; staff account A address",
     "A new code arrives and lets the staff member set a new password. Both additions are refused with the reason. A disabled account has no Send code button."),
    ("Desktop Password Reset by Email Code", "FR-01", "UC-01",
     "The desktop is connected to the cloud database and has a saved sign-in.",
     ["Click “Forgot password?”, enter a staff email address and use its code.", "Repeat with the owner's email address, its code and a new password.", "On a new reset, enter a wrong code five times."],
     "Staff and owner inboxes",
     "The staff code is refused. The owner's code sets the owner's new password, signs in and cancels older saved sign-ins; the new password also works on the phone and the old one no longer does. After five wrong codes the reset is locked for 15 minutes."),
    ("Profile Photo and Own Details", "FR-12, FR-01", "UC-12, UC-01",
     "Member M1 and staff account A are signed in; the desktop is running and connected.",
     ["As M1, change the photo and the contact number on Account.", "As staff A, change the photo and name.", "After five minutes open Members on the desktop.", "With M1's session, request another account's photo file."],
     "Test pictures; 09171234567",
     "Both changes are saved. The desktop shows M1's new photo and number, the owner's Staff tab and the staff Members list show the photos, and the other account's photo is refused."),
    ("Member Changes the Email Address", "FR-12", "UC-12",
     "Member M1 is signed in and can read both the current and a new inbox.",
     ["On Account, open Email, enter a wrong password and a new address.", "Enter the correct password, then only the code from the new address.", "Enter the code from the current address.", "Sign out and sign in with the new address."],
     "Member M1; new test address",
     "A wrong password is refused. The address does not change until both codes are accepted. Sign-in works with the new address, and the desktop shows it."),
    ("Staff Add a Member on the Phone", "FR-08", "UC-08",
     "Staff account A is signed in and online; the desktop is running and connected.",
     ["Open Members, tap Add member, enter a name and mobile number, leave the email empty, choose a plan and confirm.", "Add a second member with an email address.", "After five minutes open Members and Revenue on the desktop."],
     "Two new members",
     "Each member gets the next member number and a receipt number ending in -Snn, at the price of the rate. The first gets no invite; the second is invited. The desktop lists both with their payments."),
    ("Staff Renew and Invite from the Phone", "FR-08", "UC-08",
     "A member whose plan ends soon and who has no email address exists.",
     ["Search for the member, open the member and tap Renew membership.", "Add an email address and tap Save email and send invite.", "Open the member again and look for a way to change the address."],
     "Test member; test address",
     "The renewal records a payment and moves the end date, on the desktop within a few minutes. The invite is sent. Staff are offered no way to replace the address that is set."),
    ("Member Numbers Stay Unique", "FR-08", "UC-08",
     "The desktop is offline.",
     ["Add a member on the desktop.", "Add a member on a staff phone.", "Reconnect the desktop and wait five minutes."],
     "Two new members",
     "Both members are kept, each with its own member number, on the desktop and on the phone."),
    ("Owner Dashboard Counts Desk Payments", "FR-06", "UC-06",
     "Today one member paid at the desk and is written in the logbook, and another paid at the desk with no logbook line.",
     ["Open the owner's Dashboard and add up the day by hand."],
     "The two payments and the logbook page",
     "Today's total counts the first payment once, from the logbook, and adds the second; it matches the desktop's revenue for the day."),
    ("Who May Change a Member's Email", "FR-08, FR-12", "UC-08, UC-12",
     "Member M1 is invited.",
     ["On the desktop, open M1 and give a new address in the invite box.", "With a staff session, send a new address for M1 to the member-access and member-desk functions.", "Open M1 on the desktop, change the address on M1's phone, then save on the desktop."],
     "New test addresses",
     "The administrator's change on the desktop is accepted. The staff requests are refused. The desktop does not overwrite the address that the member changed."),
    ("Staff Cannot Write Member Tables", "FR-08, FR-01", "UC-08, UC-01",
     "Staff account A is signed in.",
     ["With A's session, request the member_accounts and member_payments tables and try to insert and change rows through the Supabase API.", "Request the staff_members view."],
     "Staff account A",
     "Direct reading and writing of the tables returns nothing or is refused. The view lists members without push tokens or sign-in IDs."),
]



def tc_id(n):
    return str(n)


# ---------------------------------------------------------------- document
DOC = []
add = DOC.append

add(("h1", "Overview"))
add(("p", "This Software Test Document (STD) describes how the Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym will be tested. It states what will be tested and how, the environment and the tools, the roles and the schedule, the criteria for passing, and the test cases that verify the functional requirements and use cases of the Software Requirements Specification (SRS), together with its performance requirements. The design that the tests check is described in the Software Design Description (SDD), and the schedule follows the Software Project Management Plan (SPMP)."))
add(("p", "The test cases are written before the system is tested. Their actual results and pass or fail status are left empty and will be filled in when each test is run."))

add(("h2", "System Overview"))
add(("p", "NeoFit Fitness Gym records every member visit and payment by hand in a paper logbook, one “name – amount” line per entry, and adds up its revenue page by page. The system keeps the logbook and turns it into revenue records. The staff photograph a page with the Android application; an AI optical character recognition (OCR) engine reads the names and amounts online with Google Gemini 2.5 Flash or offline with Google ML Kit; each amount is checked against NeoFit's rate table; and the staff confirm the entries before they are saved to the Supabase cloud database or kept in an offline queue."))
add(fig("overview", "System Overview", "fig/overview.png", 6.3))
add(("p", "The owner follows the revenue on the phone. The staff also add and renew members on the phone. The administrator uses a Windows desktop application to manage members, payments, rates, announcements, staff accounts and logbook entries and to view reconciled revenue with a Word report. Invited members use the member screens of the Android application to see their own membership, payments and receipts, NeoFit's rates and announcements, and they receive push reminders before their plans expire. Members pay only at the front desk; the system has no online payment. The Android application is installed from an APK file on the system's download page and receives over-the-air updates, and the desktop application is installed with a Windows installer and updates itself."))

add(("h2", "Test Approach"))
add(("p", "Testing follows the three development iterations of the SPMP. Each iteration ends with a software test of its features, and defects found are fixed and retested before the next iteration. The following levels of testing are used:"))
add(("bullets", [
    "**Unit testing:** the developers test the logic of each module with automated tests, such as the OCR text cleanup, the rate check, the revenue reconciliation, the member input rules and the session rules.",
    "**Functional testing:** the test cases in Section 3 are run by hand on the phones and the desktop computer, following their steps and test data.",
    "**Integration testing:** the mobile application, the desktop application and the cloud database are tested together, for example a page scanned on a phone that appears in the desktop Logbook and Revenue views.",
    "**Security and privacy testing:** role-based access, Row-Level Security with two member accounts, the owner-only desktop sign-in and the saved sign-in are tested directly against the database and the local API.",
    "**OCR accuracy testing:** the AI reading is measured on real NeoFit logbook pages (Section 2.1.1).",
    "**Performance testing:** the times in the SRS performance requirements are measured (Section 2.1.2).",
    "**Usability and user acceptance testing:** NeoFit's owner, staff and some members use the system on their own devices and sign the acceptance form.",
    "**Regression testing:** after each fix, the failed test case and the test cases of the affected features are run again.",
]))
add(("h3", "Roles and Schedule"))
add(("p", "The roles follow the SPMP. The Database & QA Lead prepares this document, runs the tests and records the results and defects; the Lead Developer fixes defects and runs the unit tests; the UI/UX Designer leads usability testing with the NeoFit staff; the Systems Analyst leads the user acceptance test with NeoFit; and the Project Manager approves the results of each test phase. The test phases are scheduled as follows."))
add(tab("schedule", "Test Schedule", [2.6, 1.7, 2.2], ["Test Phase", "Schedule", "Test Cases"], [
    ["Software Test I: capture, AI OCR and review", "November 2 – 6, 2026", "13 to 21"],
    ["Software Test II: offline sync, cloud database, roles and owner tools", "December 7 – 11, 2026", ["2 to 5,", "12, 22 to 27"]],
    ["Software Test III: desktop, revenue and member access", "February 1 – 5, 2027", ["1, 6 to 11,", "28 to 75"]],
    ["OCR accuracy and performance tests", "During each software test", "Sections 2.1.1 and 2.1.2"],
    ["User acceptance testing at NeoFit", "February 8 – 12, 2027", "All, as chosen by NeoFit"],
    ["Regression testing after final revisions", "February 22 – March 5, 2027", "Failed and affected cases"],
]))
add(("h3", "Pass and Fail Criteria"))
add(("p", "A test case passes when every expected result is observed; it fails when any expected result is not observed or an unexpected error appears, and the failure is recorded as a defect with its steps and severity. The system is accepted for deployment when the following criteria are met:"))
add(("bullets", [
    "All test cases of the functional requirements pass, or the remaining failures are minor and accepted by NeoFit and the Project Manager.",
    "No critical defect remains open: no lost page, no saved entry without confirmation, no invented amount, no payment counted twice, and no member able to see another member's records.",
    "The OCR accuracy and performance targets in Sections 2.1.1 and 2.1.2 are met.",
    "NeoFit's representative signs the Project Acceptance Form after the user acceptance test.",
]))

add(("h2", "Definition, Acronyms, and Abbreviations"))
add(("p", "The table below defines the terms, acronyms and abbreviations used in this document. Terms defined in the SRS and the SDD keep the same meaning here."))
add(tab("terms", "Definition of Terms", [2.0, 4.5], ["Terms", "Definition"], [
    ["The system", "The Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym, tested in this document."],
    ["STD", "Software Test Document. This document."],
    ["SRS, SDD, SPMP", "Software Requirements Specification, Software Design Description and Software Project Management Plan."],
    ["Test Case", "A set of preconditions, steps, test data and expected results that checks one behavior of the system."],
    ["Test Data", "The accounts, logbook pages, members and values used to run a test case."],
    ["Expected Result", "What the system must do when the steps are followed, taken from the SRS and the SDD."],
    ["Actual Result", "What the system did when the test was run; filled in during testing."],
    ["Defect", "A difference between the expected and the actual result."],
    ["Regression Testing", "Running earlier test cases again after a change, to make sure nothing that worked is broken."],
    ["UAT", "User Acceptance Testing. Testing by NeoFit to confirm that the system meets its needs."],
    ["OCR", "Optical Character Recognition. Technology that converts the text in an image into machine-readable text."],
    ["OCR Accuracy", "The share of names and amounts on a page that the system reads exactly as a person transcribes them."],
    ["Logbook", "The paper notebook in which the gym staff handwrite the daily member visits and payments, one “name – amount” line per entry."],
    ["Upload", "One captured logbook page together with the entries saved from it."],
    ["Offline Queue", "Storage on the phone that holds confirmed pages until they can be uploaded."],
    ["Reconciliation", "Combining the revenue from the logbook scans and the member payments so that each payment is counted only once."],
    ["RLS", "Row-Level Security. A database feature that restricts which records each user may read or change."],
    ["Email Code", "A one-time number emailed to an invited member or a staff or owner account, used to sign in for the first time or after the password is forgotten."],
    ["APK", "Android Package. The installer file of the Android application, offered on the system's download page."],
    ["Over-the-Air Update", "A new version of the mobile application's screens and logic that the phone downloads by itself, without a new APK."],
    ["Push Notification", "A message sent to a phone that appears even when the application is closed."],
    ["Firebase Cloud Messaging (FCM)", "The Google service through which the Expo Push Service delivers push notifications to Android phones."],
]))

# ---------------- 2. Test Plan ----------------
add(("h1", "Test Plan"))
add(("p", "This section states the features that are tested and those that are not, the OCR accuracy and performance tests, and the tools and environment of the tests."))
add(("h2", "Features to be Tested"))
add(("p", "Every functional requirement of the SRS is tested through its use case. The table below lists the test cases of each requirement; some test cases check more than one requirement. The last row lists the test cases of installation and updates, which verify the maintainability requirement of the SRS."))
trace = {}
for n, t in enumerate(TC, 1):
    for fr in [x.strip() for x in t[1].split(",")]:
        trace.setdefault(fr, []).append(n)


def ranges(nums):
    out, i = [], 0
    while i < len(nums):
        j = i
        while j + 1 < len(nums) and nums[j + 1] == nums[j] + 1:
            j += 1
        if j - i >= 2:
            out.append(f"{tc_id(nums[i])} to {tc_id(nums[j])}")
        else:
            out += [tc_id(x) for x in nums[i:j + 1]]
        i = j + 1
    return ", ".join(out)


FR_NAMES = ["User Authentication and Role-Based Access", "Logbook Page Capture", "Hybrid AI OCR Extraction", "Entry Validation and Review",
            "Offline Queue and Synchronization", "Owner Revenue Monitoring", "Staff Account Management", "Member Management",
            "Rates and Announcements Management", "Logbook Management", "Revenue Analytics and Reports",
            "Member Sign-In and Membership Status", "Member Payment History and Receipts", "Membership Renewal Reminders"]
MAINTAINABILITY = "Maintainability (installation and updates)"  # a quality attribute of the SRS, not a function


def requirement_name(key):
    return MAINTAINABILITY if key == "MAINTAINABILITY" else FR_NAMES[int(key[3:]) - 1]

add(tab("trace", "Requirements and Test Cases", [3.6, 2.9], ["Feature", "Test Case Numbers"],
        [[name, ranges(sorted(set(trace[f"FR-{i:02d}"])))] for i, name in enumerate(FR_NAMES, 1)]
        + [[MAINTAINABILITY, ranges(trace["MAINTAINABILITY"])]], keep_all=True))
add(("p", "The quality attributes of the SRS are tested as well: reliability (no lost pages, no payment counted twice, input rules), availability (offline scanning, staying signed in without signal), security (roles, Row-Level Security, the owner-only desktop sign-in and the encrypted saved sign-in), maintainability (installation from the download page, over-the-air updates, the new version alert and desktop updates) and portability (Android 7.0 or later and Windows 10 or later)."))

add(("h3", "OCR Accuracy Test"))
add(("p", "The accuracy of the AI reading is measured on real NeoFit logbook pages, collected with the gym's consent. The test set has at least 30 pages from different days and staff handwriting, including crowded, rotated and two-column pages. For each page, two team members transcribe every line by hand and agree on the correct names and amounts; this transcription is the reference. Each page is then read once online with Gemini 2.5 Flash and once offline with ML Kit, and the entries are compared with the reference before anyone edits them."))
add(tab("ocr", "OCR Accuracy Measures and Acceptance Levels", [2.4, 2.4, 1.7], ["Measure", "How It Is Counted", "Acceptance Level"], [
    ["Amount accuracy, online", "Amounts read exactly ÷ amounts in the reference", "At least 95%"],
    ["Name accuracy, online", "Names that identify the same person ÷ names in the reference", "At least 90%"],
    ["Amount accuracy, offline", "Same count, ML Kit with text cleanup", "At least 75%"],
    ["Invented amounts", "Amounts given where the reference has none or cannot be read", "0"],
    ["Rate-check usefulness", "Wrong amounts flagged “amount?” ÷ all wrong amounts not in the rate table", "At least 90%"],
    ["Corrections per page", "Rows the staff must edit, add or delete, online", "At most 2 on average"],
]))
add(("p", "The results are recorded per page and per engine in the test record when the test is run, with the page conditions that caused errors. Pages that fall below the levels are used to improve the AI prompt and the cleanup rules, and the test is repeated in the next software test."))

add(("h3", "Performance Targets"))
add(("p", "The times below are the performance requirements of the SRS. Each is measured at least five times on the minimum hardware of the test environment with a normal mobile or Wi-Fi connection; the target is met when every measurement is within it."))
add(tab("perf", "Performance Targets", [3.6, 2.9], ["Operation", "Target"], [
    ["Sign in", "Within 5 seconds"],
    ["Read one page online (Gemini 2.5 Flash)", "Entries shown within 30 seconds"],
    ["Read one page offline (ML Kit)", "Entries shown within 5 seconds"],
    ["Save a confirmed page while online", "Within 10 seconds"],
    ["Synchronize a queued page after the connection returns", "Within 10 seconds per page"],
    ["Open the owner's revenue dashboard", "Within 5 seconds"],
    ["Open a desktop view (members, rates, logbook)", "Within 3 seconds, with up to 1,000 members"],
    ["Compute and display one month of revenue analytics", "Within 5 seconds"],
    ["Generate the Word revenue report", "Within 10 seconds"],
    ["Open the member's Home or Payments screen", "Within 3 seconds"],
    ["Save a receipt as a PDF file", "Within 5 seconds"],
    ["Send the daily renewal reminders", "All reminders sent within 10 minutes after 8:00 AM"],
]))

add(("h2", "Features not to be Tested"))
add(("p", "The following are outside the tests of this document:"))
add(("bullets", [
    "The internal workings of the external services: the Gemini API, ML Kit, Supabase, the Expo Push Service, Firebase Cloud Messaging, Expo EAS and GitHub Releases. Only the system's use of them is tested.",
    "Online payment, which the system does not offer: members pay and renew at the front desk.",
    "Other phone platforms: the mobile application is offered only for Android.",
    "Several gym branches: the system serves one branch.",
    "Load beyond the size of NeoFit: tests use up to 1,000 members and the uploads of one gym.",
]))

add(("h2", "Testing Tools and Environment"))
add(("p", "The tests run in the environment below. A separate Supabase project with test accounts and sample data is used, so that NeoFit's real records are not changed; the accounts are staff A, B and C, one owner, and members M1 to M4 with test email inboxes."))
add(tab("env", "Test Environment", [1.8, 4.7], ["Item", "Description"], [
    ["Android phones", ["At least two phones, one with Android 7.0 to 9 and one with a newer Android version", "Rear camera with autofocus; 3 GB RAM"]],
    ["Desktop computer", ["Windows 10 or later, 64-bit; 4 GB RAM; 1366 × 768 display", "The desktop application installed with its installer"]],
    ["Cloud services", ["Supabase test project with the cloud tables, Row-Level Security and the Edge Functions", "Gemini API key; Expo Push Service with Firebase Cloud Messaging; Expo EAS update channel"]],
    ["Network", "Gym Wi-Fi and mobile data; airplane mode for the offline tests"],
    ["Test data", ["Real NeoFit logbook pages (with consent) and prepared test pages P1 to P6", "Test accounts and members with known plans and payments"]],
]))
add(tab("tools", "Testing Tools", [1.8, 4.7], ["Tool", "Use"], [
    ["Vitest", "Automated unit tests of the mobile, desktop and shared modules"],
    ["Supabase dashboard and API", "Checking records and Row-Level Security with each account's session"],
    ["Android Emulator", "Extra checks of screen sizes and Android versions"],
    ["Stopwatch and screen recording", "Measuring the performance targets"],
    ["Spreadsheet", "OCR accuracy counts, manual tallies and the defect log"],
    ["Microsoft Word and a PDF viewer", "Checking the revenue report and the receipts"],
    ["Git and GitHub", "Versions under test and defect tracking"],
]))

# ---------------- 3. Test Cases ----------------
add(("h1", "Test Cases"))
add(("p", "Each test case below gives its title, the requirement it verifies, the preconditions, the steps, the test data and the expected result. The Actual Result and Status rows are filled in when the test is run; Status is Pass or Fail."))
for n, (title, fr, uc, pre, steps, data, exp) in enumerate(TC, 1):
    add(("h2", f"Test Case #{n}"))
    add(tab(f"tc{n}", f"Test Case #{n} {title}", [1.6, 4.9], None, [
        ["Title", title],
        ["Requirement", "; ".join(requirement_name(x.strip()) for x in fr.split(","))],
        ["Preconditions", pre],
        ["Test Steps", [f"{i}. {s}" for i, s in enumerate(steps, 1)]],
        ["Test Data", data],
        ["Expected Result", exp],
        ["Actual Result", ""],
        ["Status", ""],
    ], kv=True, keep_all=True))

FIG_ENTRIES = [(FIGURES[k]["label"], FIGURES[k]["name"]) for k in FIG_ORDER]
TAB_ENTRIES = [(TABLES[k]["label"], TABLES[k]["name"]) for k in TAB_ORDER]
