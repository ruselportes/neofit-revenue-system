# Software Test Documentation

*for*

**Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym**



## 1. Overview

This Software Test Document (STD) describes how the Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym will be tested. It states what will be tested and how, the environment and the tools, the roles and the schedule, the criteria for passing, and the test cases that verify the functional requirements and use cases of the Software Requirements Specification (SRS), together with its performance requirements. The design that the tests check is described in the Software Design Description (SDD), and the schedule follows the Software Project Management Plan (SPMP).

The test cases are written before the system is tested. Their actual results and pass or fail status are left empty and will be filled in when each test is run.


### 1.1. System Overview

NeoFit Fitness Gym records every member visit and payment by hand in a paper logbook, one “name – amount” line per entry, and adds up its revenue page by page. The system keeps the logbook and turns it into revenue records. The staff photograph a page with the Android application; an AI optical character recognition (OCR) engine reads the names and amounts online with Google Gemini 2.5 Flash or offline with Google ML Kit; each amount is checked against NeoFit's rate table; and the staff confirm the entries before they are saved to the Supabase cloud database or kept in an offline queue.

![Figure 1.0 System Overview](assets/std/overview.png)

*Figure 1.0 System Overview*

The owner follows the revenue on the phone. The staff also add and renew members on the phone. The administrator uses a Windows desktop application to manage members, payments, rates, announcements, staff accounts and logbook entries and to view reconciled revenue with a Word report. Invited members use the member screens of the Android application to see their own membership, payments and receipts, NeoFit's rates and announcements, and they receive push reminders before their plans expire. Members pay only at the front desk; the system has no online payment. The Android application is installed from an APK file on the system's download page and receives over-the-air updates, and the desktop application is installed with a Windows installer and updates itself.


### 1.2. Test Approach

Testing follows the three development iterations of the SPMP. Each iteration ends with a software test of its features, and defects found are fixed and retested before the next iteration. The following levels of testing are used:

- **Unit testing:** the developers test the logic of each module with automated tests, such as the OCR text cleanup, the rate check, the revenue reconciliation, the member input rules and the session rules.
- **Functional testing:** the test cases in Section 3 are run by hand on the phones and the desktop computer, following their steps and test data.
- **Integration testing:** the mobile application, the desktop application and the cloud database are tested together, for example a page scanned on a phone that appears in the desktop Logbook and Revenue views.
- **Security and privacy testing:** role-based access, Row-Level Security with two member accounts, the recovery key and the saved sign-in are tested directly against the database and the local API.
- **OCR accuracy testing:** the AI reading is measured on real NeoFit logbook pages (Section 2.1.1).
- **Performance testing:** the times in the SRS performance requirements are measured (Section 2.1.2).
- **Usability and user acceptance testing:** NeoFit's owner, staff and some members use the system on their own devices and sign the acceptance form.
- **Regression testing:** after each fix, the failed test case and the test cases of the affected features are run again.


#### 1.2.1. Roles and Schedule

The roles follow the SPMP. The Database & QA Lead prepares this document, runs the tests and records the results and defects; the Lead Developer fixes defects and runs the unit tests; the UI/UX Designer leads usability testing with the NeoFit staff; the Systems Analyst leads the user acceptance test with NeoFit; and the Project Manager approves the results of each test phase. The test phases are scheduled as follows.

| Test Phase | Schedule | Test Cases |
|---|---|---|
| Software Test I: capture, AI OCR and review | November 2 – 6, 2026 | TC-13 to TC-21 |
| Software Test II: offline sync, cloud database, roles and owner tools | December 7 – 11, 2026 | TC-02 to TC-05,<br>TC-12, TC-22 to TC-27 |
| Software Test III: desktop, revenue and member access | February 1 – 5, 2027 | TC-01, TC-06 to TC-11,<br>TC-28 to TC-75 |
| OCR accuracy and performance tests | During each software test | Sections 2.1.1 and 2.1.2 |
| User acceptance testing at NeoFit | February 8 – 12, 2027 | All, as chosen by NeoFit |
| Regression testing after final revisions | February 22 – March 5, 2027 | Failed and affected cases |

*Table 1.0 Test Schedule*


#### 1.2.2. Pass and Fail Criteria

A test case passes when every expected result is observed; it fails when any expected result is not observed or an unexpected error appears, and the failure is recorded as a defect with its steps and severity. The system is accepted for deployment when the following criteria are met:

- All test cases of the functional requirements pass, or the remaining failures are minor and accepted by NeoFit and the Project Manager.
- No critical defect remains open: no lost page, no saved entry without confirmation, no invented amount, no payment counted twice, and no member able to see another member's records.
- The OCR accuracy and performance targets in Sections 2.1.1 and 2.1.2 are met.
- NeoFit's representative signs the Project Acceptance Form after the user acceptance test.


### 1.3. Definition, Acronyms, and Abbreviations

The table below defines the terms, acronyms and abbreviations used in this document. Terms defined in the SRS and the SDD keep the same meaning here.

| Terms | Definition |
|---|---|
| The system | The Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym, tested in this document. |
| STD | Software Test Document. This document. |
| SRS, SDD, SPMP | Software Requirements Specification, Software Design Description and Software Project Management Plan. |
| Test Case | A set of preconditions, steps, test data and expected results that checks one behavior of the system. |
| Test Data | The accounts, logbook pages, members and values used to run a test case. |
| Expected Result | What the system must do when the steps are followed, taken from the SRS and the SDD. |
| Actual Result | What the system did when the test was run; filled in during testing. |
| Defect | A difference between the expected and the actual result. |
| Regression Testing | Running earlier test cases again after a change, to make sure nothing that worked is broken. |
| UAT | User Acceptance Testing. Testing by NeoFit to confirm that the system meets its needs. |
| OCR | Optical Character Recognition. Technology that converts the text in an image into machine-readable text. |
| OCR Accuracy | The share of names and amounts on a page that the system reads exactly as a person transcribes them. |
| Logbook | The paper notebook in which the gym staff handwrite the daily member visits and payments, one “name – amount” line per entry. |
| Upload | One captured logbook page together with the entries saved from it. |
| Offline Queue | Storage on the phone that holds confirmed pages until they can be uploaded. |
| Reconciliation | Combining the revenue from the logbook scans and the member payments so that each payment is counted only once. |
| RLS | Row-Level Security. A database feature that restricts which records each user may read or change. |
| Email Code | A one-time number emailed to an invited member or a staff or owner account, used to sign in for the first time or after the password is forgotten. |
| Recovery Key | A one-time key, shown once when the desktop account is created, with which the administrator sets a new password. |
| APK | Android Package. The installer file of the Android application, offered on the system's download page. |
| Over-the-Air Update | A new version of the mobile application's screens and logic that the phone downloads by itself, without a new APK. |
| Push Notification | A message sent to a phone that appears even when the application is closed. |

*Table 2.0 Definition of Terms*


## 2. Test Plan

This section states the features that are tested and those that are not, the OCR accuracy and performance tests, and the tools and environment of the tests.


### 2.1. Features to be Tested

Every functional requirement of the SRS is tested through its use case. The table below lists the test cases of each requirement; some test cases check more than one requirement.

| Feature | Test Cases |
|---|---|
| User Authentication and Role-Based Access | TC-01 to TC-12, TC-50, TC-61 to TC-65, TC-67, TC-68, TC-75 |
| Logbook Page Capture | TC-13 to TC-15 |
| Hybrid AI OCR Extraction | TC-15 to TC-18 |
| Entry Validation and Review | TC-19 to TC-21 |
| Offline Queue and Synchronization | TC-22, TC-23 |
| Owner Revenue Monitoring | TC-24 to TC-26, TC-73 |
| Staff Account Management | TC-04, TC-12, TC-27, TC-65, TC-66 |
| Member Management | TC-28 to TC-35, TC-70 to TC-72, TC-74, TC-75 |
| Rates and Announcements Management | TC-36 to TC-39, TC-54, TC-55 |
| Logbook Management | TC-40 to TC-43 |
| Revenue Analytics and Reports | TC-44 to TC-46 |
| Member Sign-In and Membership Status | TC-11, TC-47 to TC-55, TC-60 to TC-62, TC-68, TC-69, TC-74 |
| Member Payment History and Receipts | TC-56, TC-57, TC-60 |
| Membership Renewal Reminders | TC-52, TC-53, TC-58, TC-59 |

*Table 3.0 Requirements and Test Cases*

The quality attributes of the SRS are tested as well: reliability (no lost pages, no payment counted twice, input rules), availability (offline scanning, staying signed in without signal), security (roles, Row-Level Security, the recovery key and the encrypted saved sign-in), maintainability (installation from the download page, over-the-air updates and desktop updates) and portability (Android 7.0 or later and Windows 10 or later).


#### 2.1.1. OCR Accuracy Test

The accuracy of the AI reading is measured on real NeoFit logbook pages, collected with the gym's consent. The test set has at least 30 pages from different days and staff handwriting, including crowded, rotated and two-column pages. For each page, two team members transcribe every line by hand and agree on the correct names and amounts; this transcription is the reference. Each page is then read once online with Gemini 2.5 Flash and once offline with ML Kit, and the entries are compared with the reference before anyone edits them.

| Measure | How It Is Counted | Acceptance Level |
|---|---|---|
| Amount accuracy, online | Amounts read exactly ÷ amounts in the reference | At least 95% |
| Name accuracy, online | Names that identify the same person ÷ names in the reference | At least 90% |
| Amount accuracy, offline | Same count, ML Kit with text cleanup | At least 75% |
| Invented amounts | Amounts given where the reference has none or cannot be read | 0 |
| Rate-check usefulness | Wrong amounts flagged “amount?” ÷ all wrong amounts not in the rate table | At least 90% |
| Corrections per page | Rows the staff must edit, add or delete, online | At most 2 on average |

*Table 4.0 OCR Accuracy Measures and Acceptance Levels*

The results are recorded per page and per engine in the test record when the test is run, with the page conditions that caused errors. Pages that fall below the levels are used to improve the AI prompt and the cleanup rules, and the test is repeated in the next software test.


#### 2.1.2. Performance Targets

The times below are the performance requirements of the SRS. Each is measured at least five times on the minimum hardware of the test environment with a normal mobile or Wi-Fi connection; the target is met when every measurement is within it.

| Operation | Target |
|---|---|
| Sign in | Within 5 seconds |
| Read one page online (Gemini 2.5 Flash) | Entries shown within 30 seconds |
| Read one page offline (ML Kit) | Entries shown within 5 seconds |
| Save a confirmed page while online | Within 10 seconds |
| Synchronize a queued page after the connection returns | Within 10 seconds per page |
| Open the owner's revenue dashboard | Within 5 seconds |
| Open a desktop view (members, rates, logbook) | Within 3 seconds, with up to 1,000 members |
| Compute and display one month of revenue analytics | Within 5 seconds |
| Generate the Word revenue report | Within 10 seconds |
| Open the member's Home or Payments screen | Within 3 seconds |
| Save a receipt as a PDF file | Within 5 seconds |
| Send the daily renewal reminders | All reminders sent within 10 minutes after 8:00 AM |

*Table 5.0 Performance Targets*


### 2.2. Features not to be Tested

The following are outside the tests of this document:

- The internal workings of the external services: the Gemini API, ML Kit, Supabase, the Expo Push Service, Expo EAS and GitHub Releases. Only the system's use of them is tested.
- Online payment, which the system does not offer: members pay and renew at the front desk.
- Other phone platforms: the mobile application is offered only for Android.
- Several gym branches: the system serves one branch.
- Load beyond the size of NeoFit: tests use up to 1,000 members and the uploads of one gym.


### 2.3. Testing Tools and Environment

The tests run in the environment below. A separate Supabase project with test accounts and sample data is used, so that NeoFit's real records are not changed; the accounts are staff A, B and C, one owner, and members M1 to M4 with test email inboxes.

| Item | Description |
|---|---|
| Android phones | At least two phones, one with Android 7.0 to 9 and one with a newer Android version<br>Rear camera with autofocus; 3 GB RAM |
| Desktop computer | Windows 10 or later, 64-bit; 4 GB RAM; 1366 × 768 display<br>The desktop application installed with its installer |
| Cloud services | Supabase test project with the cloud tables, Row-Level Security and the Edge Functions<br>Gemini API key; Expo Push Service; Expo EAS update channel |
| Network | Gym Wi-Fi and mobile data; airplane mode for the offline tests |
| Test data | Real NeoFit logbook pages (with consent) and prepared test pages P1 to P6<br>Test accounts and members with known plans and payments |

*Table 6.0 Test Environment*

| Tool | Use |
|---|---|
| Vitest | Automated unit tests of the mobile, desktop and shared modules |
| Supabase dashboard and API | Checking records and Row-Level Security with each account's session |
| Android Emulator | Extra checks of screen sizes and Android versions |
| Stopwatch and screen recording | Measuring the performance targets |
| Spreadsheet | OCR accuracy counts, manual tallies and the defect log |
| Microsoft Word and a PDF viewer | Checking the revenue report and the receipts |
| Git and GitHub | Versions under test and defect tracking |

*Table 7.0 Testing Tools*


## 3. Test Cases

Each test case below gives its identifier, its title, the requirement it verifies, the preconditions, the steps, the test data and the expected result. The Actual Result and Status rows are filled in when the test is run; Status is Pass or Fail.


### 3.1. Test Case #1

| Item | Details |
|---|---|
| Test Case ID | TC-01 |
| Title | Staff Sign-In and Staff Screens |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | An active staff account exists in the cloud authentication service. The phone is online. |
| Test Steps | 1. Open the mobile application and tap “Staff and owner sign in”.<br>2. Enter the staff email address and password.<br>3. Tap Sign In. |
| Test Data | Active staff account A |
| Expected Result | The staff screens open with the tabs Scan, Members, History and Account only. Dashboard, Staff and Settings are not shown. |
| Actual Result |  |
| Status |  |

*Table 8.0 TC-01 Staff Sign-In and Staff Screens*


### 3.2. Test Case #2

| Item | Details |
|---|---|
| Test Case ID | TC-02 |
| Title | Owner Sign-In and Owner Screens |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | An active owner account exists. The phone is online. |
| Test Steps | 1. Open the staff and owner sign-in screen.<br>2. Enter the owner email address and password.<br>3. Tap Sign In. |
| Test Data | Owner account |
| Expected Result | The owner screens open with the tabs Dashboard, Scan, History, Staff and Settings. |
| Actual Result |  |
| Status |  |

*Table 9.0 TC-02 Owner Sign-In and Owner Screens*


### 3.3. Test Case #3

| Item | Details |
|---|---|
| Test Case ID | TC-03 |
| Title | Wrong Staff or Owner Password |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | An active staff account exists. |
| Test Steps | 1. Enter the staff email address with a wrong password and tap Sign In.<br>2. Enter an address that has no account and any password, and tap Sign In. |
| Test Data | Active staff account A; wrong password; unknown address |
| Expected Result | Both attempts show an error, the user stays on the sign-in screen, and no screen of any role opens. |
| Actual Result |  |
| Status |  |

*Table 10.0 TC-03 Wrong Staff or Owner Password*


### 3.4. Test Case #4

| Item | Details |
|---|---|
| Test Case ID | TC-04 |
| Title | Disabled Staff Account Refused |
| Requirement | User Authentication and Role-Based Access; Staff Account Management |
| Preconditions | Staff account B has been disabled by the owner (Test Case #27). |
| Test Steps | 1. Sign in on the phone with staff account B and the correct password. |
| Test Data | Disabled staff account B |
| Expected Result | The system refuses access, signs the account out at once and explains that the account has been disabled. |
| Actual Result |  |
| Status |  |

*Table 11.0 TC-04 Disabled Staff Account Refused*


### 3.5. Test Case #5

| Item | Details |
|---|---|
| Test Case ID | TC-05 |
| Title | Owner Changes Password and Profile |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The owner is signed in on the phone. |
| Test Steps | 1. Open Settings, open Name, change it and save.<br>2. Open Password, enter a new password and save.<br>3. Sign out and sign in with the new password. |
| Test Data | Owner account; new name; new password of at least 8 characters |
| Expected Result | The new name appears in Settings and on new uploads. The old password is refused and the new one is accepted. |
| Actual Result |  |
| Status |  |

*Table 12.0 TC-05 Owner Changes Password and Profile*


### 3.6. Test Case #6

| Item | Details |
|---|---|
| Test Case ID | TC-06 |
| Title | Desktop First-Run Setup and Recovery Key |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The desktop application is installed on a computer where it has never been opened. |
| Test Steps | 1. Open the desktop application.<br>2. Enter an email address and a password of at least 8 characters and create the account.<br>3. Try to continue before ticking “I saved my recovery key”.<br>4. Copy or save the key, tick the box and continue. |
| Test Data | Administrator email address and password |
| Expected Result | A recovery key of 20 characters in four groups of five, without 0, O, 1, I or L, is shown once. Continue stays disabled until the box is ticked, and the dashboard then opens. |
| Actual Result |  |
| Status |  |

*Table 13.0 TC-06 Desktop First-Run Setup and Recovery Key*


### 3.7. Test Case #7

| Item | Details |
|---|---|
| Test Case ID | TC-07 |
| Title | Desktop Keep Me Signed In |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The administrator account exists. The desktop application is closed. |
| Test Steps | 1. Open the application, sign in with “Keep me signed in on this computer” ticked.<br>2. Close the application fully and open it again.<br>3. Open the file neofit-session.bin in the application's data folder with a text editor.<br>4. Sign in again with the box unticked, close and reopen the application. |
| Test Data | Administrator account |
| Expected Result | After step 2 the dashboard opens without the password, after a short “Starting…” screen. The saved file is not readable as plain text. After step 4 the Login view opens. |
| Actual Result |  |
| Status |  |

*Table 14.0 TC-07 Desktop Keep Me Signed In*


### 3.8. Test Case #8

| Item | Details |
|---|---|
| Test Case ID | TC-08 |
| Title | Desktop Sign Out Cancels the Saved Sign-In |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The administrator is signed in with “Keep me signed in”. |
| Test Steps | 1. Click Sign out in the sidebar.<br>2. Close and reopen the application.<br>3. Enter a wrong password eight times, then the correct one.<br>4. Wait 5 minutes and sign in with the correct password. |
| Test Data | Administrator account |
| Expected Result | The Login view opens and asks for the password. The saved sign-in file is deleted, and the earlier token is refused by the local API. After eight wrong passwords even the correct one is refused with a message to wait; after 5 minutes it signs in. |
| Actual Result |  |
| Status |  |

*Table 15.0 TC-08 Desktop Sign Out Cancels the Saved Sign-In*


### 3.9. Test Case #9

| Item | Details |
|---|---|
| Test Case ID | TC-09 |
| Title | Desktop Password Reset with the Recovery Key |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The administrator account has a saved recovery key. A second window or a saved sign-in from before the reset exists. |
| Test Steps | 1. On the Login view click “Forgot password?”.<br>2. Enter the email address, the recovery key typed in lower case without dashes, and a new password.<br>3. Save the new key that is shown.<br>4. Try the old key again.<br>5. Sign in, click Recovery key in the sidebar and enter a wrong password, then the correct one. |
| Test Data | Administrator email address; saved recovery key; new password |
| Expected Result | The new password works and the old one does not. A new key is shown once. Every saved sign-in made before the reset is refused. The old key is refused. In the sidebar, the wrong password shows an error and the administrator stays signed in; the correct one shows a new key once. |
| Actual Result |  |
| Status |  |

*Table 16.0 TC-09 Desktop Password Reset with the Recovery Key*


### 3.10. Test Case #10

| Item | Details |
|---|---|
| Test Case ID | TC-10 |
| Title | Recovery Key Lockout |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The administrator account exists. |
| Test Steps | 1. On “Forgot password?” enter the correct email address and a wrong key five times.<br>2. Enter the correct key at once.<br>3. Enter a wrong email address with any key. |
| Test Data | Five wrong keys; the correct key |
| Expected Result | Each wrong attempt shows the same message for a wrong email address and a wrong key. After the fifth wrong key the reset is locked for 15 minutes, even for the correct key. |
| Actual Result |  |
| Status |  |

*Table 17.0 TC-10 Recovery Key Lockout*


### 3.11. Test Case #11

| Item | Details |
|---|---|
| Test Case ID | TC-11 |
| Title | Phone Stays Signed In Without Signal |
| Requirement | User Authentication and Role-Based Access; Member Sign-In and Membership Status |
| Preconditions | Staff account A and member account M1 have each signed in once with a connection. |
| Test Steps | 1. Close the application fully.<br>2. Turn on airplane mode and open the application.<br>3. Turn the connection back on and wait.<br>4. Repeat with the member account. |
| Test Data | Staff account A; member account M1 |
| Expected Result | The application opens on the user's own screens without the sign-in screen, and stays signed in when the connection returns. |
| Actual Result |  |
| Status |  |

*Table 18.0 TC-11 Phone Stays Signed In Without Signal*


### 3.12. Test Case #12

| Item | Details |
|---|---|
| Test Case ID | TC-12 |
| Title | Phone Signs Out When the Account Is Refused |
| Requirement | User Authentication and Role-Based Access; Staff Account Management |
| Preconditions | Staff account A is signed in on a phone that is offline. |
| Test Steps | 1. While the phone is offline, the owner disables staff account A.<br>2. Turn the phone's connection back on, or bring the application back to the front. |
| Test Data | Staff account A |
| Expected Result | When the server answers, the application signs the user out and shows that the account has been disabled. |
| Actual Result |  |
| Status |  |

*Table 19.0 TC-12 Phone Signs Out When the Account Is Refused*


### 3.13. Test Case #13

| Item | Details |
|---|---|
| Test Case ID | TC-13 |
| Title | Capture a Page with the Camera |
| Requirement | Logbook Page Capture |
| Preconditions | The staff member is signed in and camera access is allowed. AI scans are left for the day. |
| Test Steps | 1. Open Scan.<br>2. Keep today's date, align the page in the frame and tap the shutter. |
| Test Data | Logbook page P1 (legible, 12 lines) |
| Expected Result | The camera view shows the frame guide and the number of AI scans left. The image passes to the Processing screen with today's date. |
| Actual Result |  |
| Status |  |

*Table 20.0 TC-13 Capture a Page with the Camera*


### 3.14. Test Case #14

| Item | Details |
|---|---|
| Test Case ID | TC-14 |
| Title | Import from the Gallery and Select an Earlier Date |
| Requirement | Logbook Page Capture |
| Preconditions | The staff member is signed in and gallery access is allowed. |
| Test Steps | 1. Open Scan and move the log date back two days.<br>2. Try to move the date past today.<br>3. Tap the gallery button and choose a photo of a page. |
| Test Data | Photo of logbook page P2 |
| Expected Result | The earlier date is kept for the page. The date cannot move past today. The imported photo is read like a captured page. |
| Actual Result |  |
| Status |  |

*Table 21.0 TC-14 Import from the Gallery and Select an Earlier Date*


### 3.15. Test Case #15

| Item | Details |
|---|---|
| Test Case ID | TC-15 |
| Title | Daily AI Scan Limit |
| Requirement | Logbook Page Capture; Hybrid AI OCR Extraction |
| Preconditions | Five online scans have been used since 8:00 AM. |
| Test Steps | 1. Open Scan and capture a page while online.<br>2. Repeat after 8:00 AM the next day. |
| Test Data | Any logbook page |
| Expected Result | The counter shows that no AI scans are left and when the count resets; the page is read offline with ML Kit. After 8:00 AM the counter is back to five. |
| Actual Result |  |
| Status |  |

*Table 22.0 TC-15 Daily AI Scan Limit*


### 3.16. Test Case #16

| Item | Details |
|---|---|
| Test Case ID | TC-16 |
| Title | Online Reading with Gemini 2.5 Flash |
| Requirement | Hybrid AI OCR Extraction |
| Preconditions | The phone is online and AI scans are left. |
| Test Steps | 1. Capture logbook page P1.<br>2. Wait for the review screen. |
| Test Data | Page P1 and its manual transcription |
| Expected Result | The entries appear within 30 seconds, labelled “Gemini 2.5 AI”, with names and amounts that match the transcription; one AI scan is used. |
| Actual Result |  |
| Status |  |

*Table 23.0 TC-16 Online Reading with Gemini 2.5 Flash*


### 3.17. Test Case #17

| Item | Details |
|---|---|
| Test Case ID | TC-17 |
| Title | Offline Reading with ML Kit and Text Cleanup |
| Requirement | Hybrid AI OCR Extraction |
| Preconditions | The phone is in airplane mode. |
| Test Steps | 1. Capture a page whose lines include “3. AJ – 60”, “Ian – 450 – G-Cash” and “P450.”. |
| Test Data | Test page P3 with row numbers, payment tags and peso signs |
| Expected Result | The entries appear within 5 seconds, labelled “Local ML Kit”, with a warning that the results may be less accurate. Row numbers, payment tags and peso signs are removed (SDD cleanup rules). |
| Actual Result |  |
| Status |  |

*Table 24.0 TC-17 Offline Reading with ML Kit and Text Cleanup*


### 3.18. Test Case #18

| Item | Details |
|---|---|
| Test Case ID | TC-18 |
| Title | Unreadable Amount Left Blank |
| Requirement | Hybrid AI OCR Extraction |
| Preconditions | The phone is online or offline. |
| Test Steps | 1. Capture a page with a line whose amount is smudged or missing. |
| Test Data | Test page P4 with the line “Janice” and a smudged amount |
| Expected Result | The entry keeps the name and leaves the amount empty; no amount is guessed. |
| Actual Result |  |
| Status |  |

*Table 25.0 TC-18 Unreadable Amount Left Blank*


### 3.19. Test Case #19

| Item | Details |
|---|---|
| Test Case ID | TC-19 |
| Title | Amount Not in the Rate Table Flagged |
| Requirement | Entry Validation and Review |
| Preconditions | Entries have been extracted from a page. |
| Test Steps | 1. Read a page that contains the amounts 70 and 75.<br>2. Look at the review screen. |
| Test Data | Test page P5 with 70 and 75 |
| Expected Result | 75 is marked “amount?”; 70 is not marked. The flag does not block saving. |
| Actual Result |  |
| Status |  |

*Table 26.0 TC-19 Amount Not in the Rate Table Flagged*


### 3.20. Test Case #20

| Item | Details |
|---|---|
| Test Case ID | TC-20 |
| Title | Repeated Lines Flagged |
| Requirement | Entry Validation and Review |
| Preconditions | The phone is offline. |
| Test Steps | 1. Read a page with the line “Rose – 90” written twice. |
| Test Data | Test page P6 |
| Expected Result | Both lines are marked “DUP”. |
| Actual Result |  |
| Status |  |

*Table 27.0 TC-20 Repeated Lines Flagged*


### 3.21. Test Case #21

| Item | Details |
|---|---|
| Test Case ID | TC-21 |
| Title | Edit, Delete, Add and Confirm Entries |
| Requirement | Entry Validation and Review |
| Preconditions | The review screen shows extracted entries. |
| Test Steps | 1. Edit one amount, delete one row and add one row by hand.<br>2. Delete every name and tap Confirm and Save.<br>3. Restore the names, tap Confirm and Save, and confirm. |
| Test Data | Entries of page P1 |
| Expected Result | The total updates after every edit. With no named entry the system asks for at least one entry. The confirmation shows the number of entries, the date and the total before saving. |
| Actual Result |  |
| Status |  |

*Table 28.0 TC-21 Edit, Delete, Add and Confirm Entries*


### 3.22. Test Case #22

| Item | Details |
|---|---|
| Test Case ID | TC-22 |
| Title | Save a Page While Online |
| Requirement | Offline Queue and Synchronization |
| Preconditions | A page has been confirmed and the phone is online. |
| Test Steps | 1. Confirm and save the page.<br>2. Open History. |
| Test Data | Page P1 |
| Expected Result | The success screen shows the date, entries, total and time within 10 seconds; the upload is in the cloud database and History shows it as synced. |
| Actual Result |  |
| Status |  |

*Table 29.0 TC-22 Save a Page While Online*


### 3.23. Test Case #23

| Item | Details |
|---|---|
| Test Case ID | TC-23 |
| Title | Offline Queue and Later Synchronization |
| Requirement | Offline Queue and Synchronization |
| Preconditions | The phone is in airplane mode. |
| Test Steps | 1. Confirm and save two pages.<br>2. Close the application, turn the connection on and open History.<br>3. Pull the list down to refresh twice. |
| Test Data | Pages P2 and P3 |
| Expected Result | Both pages are kept on the phone and History shows them as pending. After the connection returns they upload within 10 seconds per page, and refreshing twice creates no duplicate uploads or entries. |
| Actual Result |  |
| Status |  |

*Table 30.0 TC-23 Offline Queue and Later Synchronization*


### 3.24. Test Case #24

| Item | Details |
|---|---|
| Test Case ID | TC-24 |
| Title | Owner Dashboard Totals |
| Requirement | Owner Revenue Monitoring |
| Preconditions | Uploads exist for today, earlier this week, this month and this year. |
| Test Steps | 1. Sign in as the owner and open Dashboard.<br>2. Add up the same uploads by hand. |
| Test Data | Test uploads with known totals |
| Expected Result | The totals for today, this week from Monday, this month and this year match the manual tally, the dashboard opens within 5 seconds, and the chart shows the last seven days. |
| Actual Result |  |
| Status |  |

*Table 31.0 TC-24 Owner Dashboard Totals*


### 3.25. Test Case #25

| Item | Details |
|---|---|
| Test Case ID | TC-25 |
| Title | Owner Revenue History and Entries |
| Requirement | Owner Revenue Monitoring |
| Preconditions | Uploads from two staff accounts exist. |
| Test Steps | 1. Open History as the owner.<br>2. Tap one upload. |
| Test Data | Uploads by staff A and staff C |
| Expected Result | Every upload is listed, newest first, with its date, staff member, number of entries and total; the upload opens its entries. |
| Actual Result |  |
| Status |  |

*Table 32.0 TC-25 Owner Revenue History and Entries*


### 3.26. Test Case #26

| Item | Details |
|---|---|
| Test Case ID | TC-26 |
| Title | Export Revenue Records as CSV |
| Requirement | Owner Revenue Monitoring |
| Preconditions | Uploads exist. |
| Test Steps | 1. Open Settings and tap Export Reports (CSV).<br>2. Open the file in a spreadsheet. |
| Test Data | Existing uploads |
| Expected Result | A CSV file of the latest uploads is produced and opens with one row per upload and the same totals as History. |
| Actual Result |  |
| Status |  |

*Table 33.0 TC-26 Export Revenue Records as CSV*


### 3.27. Test Case #27

| Item | Details |
|---|---|
| Test Case ID | TC-27 |
| Title | Disable and Re-enable a Staff Account |
| Requirement | Staff Account Management |
| Preconditions | The owner is signed in; staff account B is active. |
| Test Steps | 1. Open Staff, disable staff account B and confirm.<br>2. Re-enable the account. |
| Test Data | Staff account B |
| Expected Result | The counts of active and disabled accounts change. While disabled, the account cannot sign in (Test Case #4) and its earlier uploads remain; after re-enabling it can sign in again. |
| Actual Result |  |
| Status |  |

*Table 34.0 TC-27 Disable and Re-enable a Staff Account*


### 3.28. Test Case #28

| Item | Details |
|---|---|
| Test Case ID | TC-28 |
| Title | Add a Member with a Payment Receipt |
| Requirement | Member Management |
| Preconditions | The administrator is signed in to the desktop application. |
| Test Steps | 1. Open Members and click Add New Member.<br>2. Enter a name, an email address, the plan Regular Plan - Monthly (No Treadmill) and today's start date; leave the contact number and photo empty.<br>3. Save. |
| Test Data | Name “Ana Reyes”; email anareyes@example.com |
| Expected Result | The member gets the next free member ID, the payment is recorded with the amount of the rate and a receipt number in the form YYYY-MMDD-NN, and the status is Active. |
| Actual Result |  |
| Status |  |

*Table 35.0 TC-28 Add a Member with a Payment Receipt*


### 3.29. Test Case #29

| Item | Details |
|---|---|
| Test Case ID | TC-29 |
| Title | Member Name and Contact Number Rules |
| Requirement | Member Management |
| Preconditions | The member form is open. |
| Test Steps | 1. Type “Ian3 Reyes!” in the name.<br>2. Save a name with one letter.<br>3. Type “0917abc1234” in the contact number.<br>4. Save a contact number with 6 digits, then one with 11 digits.<br>5. Save “Niño Peña” as the name. |
| Test Data | Names and contact numbers listed in the steps |
| Expected Result | Digits, symbols and letters are dropped as typed; a one-letter name and a 6-digit number are refused with the rule; 09171234567 and “Niño Peña” are saved. The local API refuses the same wrong values sent directly. |
| Actual Result |  |
| Status |  |

*Table 36.0 TC-29 Member Name and Contact Number Rules*


### 3.30. Test Case #30

| Item | Details |
|---|---|
| Test Case ID | TC-30 |
| Title | Member Email Required and Unique |
| Requirement | Member Management |
| Preconditions | Member Ana Reyes exists with anareyes@example.com. |
| Test Steps | 1. Save a new member without an email address.<br>2. Save a new member with anareyes@example.com. |
| Test Data | Email addresses listed in the steps |
| Expected Result | Both are refused: the first asks for the email address, the second names the member who already uses the address. Nothing is saved. |
| Actual Result |  |
| Status |  |

*Table 37.0 TC-30 Member Email Required and Unique*


### 3.31. Test Case #31

| Item | Details |
|---|---|
| Test Case ID | TC-31 |
| Title | Future Start Date and Member Status |
| Requirement | Member Management |
| Preconditions | The member form is open. |
| Test Steps | 1. Add a member whose plan starts in five days.<br>2. Check members whose plans end in three days, ended yesterday and end in a month. |
| Test Data | Start date today + 5 days; existing test members |
| Expected Result | The new member is Pending. The others are Expiring Soon, Expired and Active, following the status rules of the SDD. |
| Actual Result |  |
| Status |  |

*Table 38.0 TC-31 Future Start Date and Member Status*


### 3.32. Test Case #32

| Item | Details |
|---|---|
| Test Case ID | TC-32 |
| Title | Renew a Membership |
| Requirement | Member Management |
| Preconditions | An active member's plan ends in 3 days; an expired member exists. |
| Test Steps | 1. Open Details of the active member and click Renew.<br>2. Renew the expired member.<br>3. Open the Renew dialog for a member in two windows, renew in the first, then renew in the second. |
| Test Data | Two test members |
| Expected Result | Each renewal records a new payment with a new receipt number. The active member's new period starts the day after the current one ends; the expired member's starts today. The second window's renewal is refused and adds no second payment. |
| Actual Result |  |
| Status |  |

*Table 39.0 TC-32 Renew a Membership*


### 3.33. Test Case #33

| Item | Details |
|---|---|
| Test Case ID | TC-33 |
| Title | Delete a Member |
| Requirement | Member Management |
| Preconditions | An invited member exists. |
| Test Steps | 1. Click Delete on the member.<br>2. Cancel, then delete again and confirm.<br>3. Try to sign in on the phone as that member. |
| Test Data | Invited test member |
| Expected Result | The system asks for confirmation first. After deleting, the member, the cloud copy and the sign-in account are removed, and the member can no longer sign in. |
| Actual Result |  |
| Status |  |

*Table 40.0 TC-33 Delete a Member*


### 3.34. Test Case #34

| Item | Details |
|---|---|
| Test Case ID | TC-34 |
| Title | Invite a Member to the Member Screens |
| Requirement | Member Management |
| Preconditions | A member with an email address exists and has not been invited. |
| Test Steps | 1. Open Details and click Send Invite.<br>2. Click Send a new code later.<br>3. Disconnect the computer and try again. |
| Test Data | Member M1 with a test inbox |
| Expected Result | The status shows Invited and the member receives a one-time code by email. A second invite sends a new code without a second account. Offline, a notice is shown and nothing is sent. |
| Actual Result |  |
| Status |  |

*Table 41.0 TC-34 Invite a Member to the Member Screens*


### 3.35. Test Case #35

| Item | Details |
|---|---|
| Test Case ID | TC-35 |
| Title | Desktop Dashboard Alerts |
| Requirement | Member Management |
| Preconditions | Members with expired and expiring plans exist, and entries were scanned today. |
| Test Steps | 1. Open Dashboard. |
| Test Data | Test members and today's uploads |
| Expected Result | The cards show active members, today's entries and revenue; Membership Alerts lists the expired and expiring members; today's entries show name, amount, time and staff member. |
| Actual Result |  |
| Status |  |

*Table 42.0 TC-35 Desktop Dashboard Alerts*


### 3.36. Test Case #36

| Item | Details |
|---|---|
| Test Case ID | TC-36 |
| Title | Edit, Reset and Publish Rates |
| Requirement | Rates and Announcements Management |
| Preconditions | The administrator is signed in; the computer is online. |
| Test Steps | 1. Change the Regular No Treadmill monthly rate to 750 and click Save Rates.<br>2. Open Rates & News on a member's phone.<br>3. Click Reset Default and save.<br>4. Repeat the change while offline, then reconnect. |
| Test Data | Rate 750 |
| Expected Result | Revenue and the member form use 750, and the member screens show it. Reset restores the official rates. Offline, the rates are saved locally and published when the connection returns. |
| Actual Result |  |
| Status |  |

*Table 43.0 TC-36 Edit, Reset and Publish Rates*


### 3.37. Test Case #37

| Item | Details |
|---|---|
| Test Case ID | TC-37 |
| Title | Post and Remove Announcements |
| Requirement | Rates and Announcements Management |
| Preconditions | The computer is online. |
| Test Steps | 1. Post an announcement with a title and a message.<br>2. Remove it after confirming.<br>3. Disconnect and open Rates. |
| Test Data | Title “Holiday hours on Nov 1–2” |
| Expected Result | The announcement appears in the member's Notifications and Rates & News with its date, and the number on the bell goes up by one; it disappears after removal. Offline, posting and removing are disabled with a notice. |
| Actual Result |  |
| Status |  |

*Table 44.0 TC-37 Post and Remove Announcements*


### 3.38. Test Case #38

| Item | Details |
|---|---|
| Test Case ID | TC-38 |
| Title | Set the Gym Hours and Contact Details |
| Requirement | Rates and Announcements Management |
| Preconditions | The administrator is signed in; the desktop is connected to the cloud database; no gym details have been saved yet. |
| Test Steps | 1. Open Rates and look at Gym hours and contact for members.<br>2. Set Sunday to 7:00 AM to 12:00 PM and keep Monday to Saturday at 6:00 AM to 9:00 PM; enter the address, phone, email, Facebook link and note; click Save Gym Information.<br>3. Open Home on a member's phone.<br>4. Tick Closed for Sunday and save again. |
| Test Data | Phone 0908 305 2660; Facebook link https://www.facebook.com/…; note “Closed on holidays.” |
| Expected Result | The form first shows 6:00 AM to 9:00 PM for Monday to Saturday with Sunday closed and says the hours are not set yet. After saving, a message confirms it, the not-set note is gone, and the member's gym card shows the saved hours and contact details. After the second save, Sunday shows Closed in the member's week. |
| Actual Result |  |
| Status |  |

*Table 45.0 TC-38 Set the Gym Hours and Contact Details*


### 3.39. Test Case #39

| Item | Details |
|---|---|
| Test Case ID | TC-39 |
| Title | Gym Information Rules |
| Requirement | Rates and Announcements Management |
| Preconditions | The administrator is on the Rates view with the gym details form. |
| Test Steps | 1. Set Monday to close at 6:00 AM, the same time it opens, and save.<br>2. Fix Monday; enter the phone “09A8-305”, then a phone with 5 digits, and save each.<br>3. Fix the phone; enter the email “neofit@gym” and save.<br>4. Fix the email; enter the Facebook link “http://facebook.com/neofit” and save.<br>5. Send PUT /api/gym-info with only five days of hours. |
| Test Data | Invalid values given in the steps |
| Expected Result | Nothing is saved in each case, and the system explains the rule: “Monday: the closing time must be after the opening time.”, the contact number rule, an invalid email address, “The Facebook link must start with https://” and “Give the hours for all seven days.” |
| Actual Result |  |
| Status |  |

*Table 46.0 TC-39 Gym Information Rules*


### 3.40. Test Case #40

| Item | Details |
|---|---|
| Test Case ID | TC-40 |
| Title | View Logbook Entries by Date |
| Requirement | Logbook Management |
| Preconditions | Synchronized uploads exist; the computer is online. |
| Test Steps | 1. Open Logbook and open the calendar.<br>2. Select a day with entries. |
| Test Data | Test uploads |
| Expected Result | The calendar marks the days with entries and their totals; the day lists each entry with its name, amount, source and time, and the view opens within 3 seconds. |
| Actual Result |  |
| Status |  |

*Table 47.0 TC-40 View Logbook Entries by Date*


### 3.41. Test Case #41

| Item | Details |
|---|---|
| Test Case ID | TC-41 |
| Title | Add, Edit and Delete Logbook Entries |
| Requirement | Logbook Management |
| Preconditions | A day with entries is selected. |
| Test Steps | 1. Add two entries by hand.<br>2. Edit one amount.<br>3. Delete one entry.<br>4. Delete all entries for the date and confirm. |
| Test Data | Two manual entries |
| Expected Result | Each change reaches the cloud database and the day's totals are recomputed; Revenue shows the new values. Deleting all entries asks for confirmation first. |
| Actual Result |  |
| Status |  |

*Table 48.0 TC-41 Add, Edit and Delete Logbook Entries*


### 3.42. Test Case #42

| Item | Details |
|---|---|
| Test Case ID | TC-42 |
| Title | No Future Logbook Dates |
| Requirement | Logbook Management |
| Preconditions | The Logbook view is open on the current month. |
| Test Steps | 1. Try to pick tomorrow in the date picker.<br>2. Try the next-month arrow.<br>3. Send an entry dated tomorrow to the local API. |
| Test Data | Tomorrow's date |
| Expected Result | Future days cannot be picked, the arrow is disabled at the current month, and the API refuses the entry with a message. |
| Actual Result |  |
| Status |  |

*Table 49.0 TC-42 No Future Logbook Dates*


### 3.43. Test Case #43

| Item | Details |
|---|---|
| Test Case ID | TC-43 |
| Title | Connect the Desktop to the Cloud |
| Requirement | Logbook Management |
| Preconditions | The installed application has no saved cloud connection. |
| Test Steps | 1. Open Logbook.<br>2. Enter a wrong owner password and connect.<br>3. Enter the correct owner email address and password and connect. |
| Test Data | Owner cloud account |
| Expected Result | The Connect to the cloud form asks only for the owner's email address and password. A wrong password is refused with a message. The correct login is saved, the application restarts, and Logbook and announcements work. |
| Actual Result |  |
| Status |  |

*Table 50.0 TC-43 Connect the Desktop to the Cloud*


### 3.44. Test Case #44

| Item | Details |
|---|---|
| Test Case ID | TC-44 |
| Title | Revenue Reconciliation Counts Each Payment Once |
| Requirement | Revenue Analytics and Reports |
| Preconditions | On one day, member Ana Reyes paid ₱700 at the desk and the logbook page of that day has “Ana – 700”; another member paid ₱450 with no logbook line. |
| Test Steps | 1. Open Revenue for the month.<br>2. Open the breakdown of that day.<br>3. Compare with a manual tally. |
| Test Data | The payments and uploads in the preconditions |
| Expected Result | Ana's payment is counted once, from the logbook; the ₱450 payment is counted from member payments. The month's total matches the manual tally. |
| Actual Result |  |
| Status |  |

*Table 51.0 TC-44 Revenue Reconciliation Counts Each Payment Once*


### 3.45. Test Case #45

| Item | Details |
|---|---|
| Test Case ID | TC-45 |
| Title | Revenue Month Limits and Offline Revenue |
| Requirement | Revenue Analytics and Reports |
| Preconditions | Revenue is open on the current month. |
| Test Steps | 1. Try the next-month arrow.<br>2. Disconnect the computer and reopen Revenue. |
| Test Data | Current month |
| Expected Result | The arrow is disabled at the current month. Offline, the revenue from the desktop's own records is shown, and the logbook scans are added when the connection returns. |
| Actual Result |  |
| Status |  |

*Table 52.0 TC-45 Revenue Month Limits and Offline Revenue*


### 3.46. Test Case #46

| Item | Details |
|---|---|
| Test Case ID | TC-46 |
| Title | Download the Word Revenue Report |
| Requirement | Revenue Analytics and Reports |
| Preconditions | Revenue data exists for the month. |
| Test Steps | 1. Click Download Report.<br>2. Open the file in Microsoft Word. |
| Test Data | Month with test data |
| Expected Result | A .docx report is produced within 10 seconds with the same totals and breakdowns as the Revenue view. |
| Actual Result |  |
| Status |  |

*Table 53.0 TC-46 Download the Word Revenue Report*


### 3.47. Test Case #47

| Item | Details |
|---|---|
| Test Case ID | TC-47 |
| Title | Member Sign-In with Email and Password |
| Requirement | Member Sign-In and Membership Status |
| Preconditions | Member M1 has been invited and has a password. |
| Test Steps | 1. Open the application on the Member Sign In screen and sign in.<br>2. Sign in with a wrong password.<br>3. Sign in with an address that is not a member. |
| Test Data | Member M1; wrong password; unknown address |
| Expected Result | The correct sign-in opens Home within 5 seconds. Both wrong attempts give the same message, so the screen does not reveal who is a member. |
| Actual Result |  |
| Status |  |

*Table 54.0 TC-47 Member Sign-In with Email and Password*


### 3.48. Test Case #48

| Item | Details |
|---|---|
| Test Case ID | TC-48 |
| Title | First Sign-In with an Email Code |
| Requirement | Member Sign-In and Membership Status |
| Preconditions | Member M2 has been invited and has never signed in. |
| Test Steps | 1. Tap “Get an email code”, enter the address and tap Send Code.<br>2. Type the code and sign in.<br>3. Close the application on Create Your Password and reopen it.<br>4. Save a password of 7 characters, then one of 8 characters typed twice. |
| Test Data | Member M2; emailed code |
| Expected Result | The code signs the member in. Create Your Password appears again after reopening and cannot be skipped. 7 characters are refused; 8 are saved and Home opens. |
| Actual Result |  |
| Status |  |

*Table 55.0 TC-48 First Sign-In with an Email Code*


### 3.49. Test Case #49

| Item | Details |
|---|---|
| Test Case ID | TC-49 |
| Title | Forgotten Password and Code Errors |
| Requirement | Member Sign-In and Membership Status |
| Preconditions | Member M1 has a password. |
| Test Steps | 1. Ask for a code, then ask again at once.<br>2. Type a wrong code.<br>3. Use “I already have a code” with the code from the invite.<br>4. Create a new password. |
| Test Data | Member M1; wrong code |
| Expected Result | A new code can be asked for only after the waiting time. A wrong or expired code shows one clear error. A correct code leads to Create Your Password, and the old password stops working. |
| Actual Result |  |
| Status |  |

*Table 56.0 TC-49 Forgotten Password and Code Errors*


### 3.50. Test Case #50

| Item | Details |
|---|---|
| Test Case ID | TC-50 |
| Title | Staff Code Sign-In; No Reveal |
| Requirement | Member Sign-In and Membership Status; User Authentication and Role-Based Access |
| Preconditions | Staff account A exists; one address has never been invited. |
| Test Steps | 1. On the Member Sign In screen, ask for a code for the staff address and use it.<br>2. Sign in on the same screen with the staff email address and password.<br>3. Ask for a code for the address that was never invited. |
| Test Data | Staff account A; uninvited address |
| Expected Result | The staff code leads to Create Your Password and then to the staff screens. The staff password opens the staff screens. The uninvited address receives no email, and the screen does not say whether it is invited. |
| Actual Result |  |
| Status |  |

*Table 57.0 TC-50 Staff Code Sign-In; No Reveal*


### 3.51. Test Case #51

| Item | Details |
|---|---|
| Test Case ID | TC-51 |
| Title | Member Changes the Password |
| Requirement | Member Sign-In and Membership Status |
| Preconditions | Member M1 is signed in. |
| Test Steps | 1. Open Account and change the password with a wrong current password.<br>2. Change it with the correct current password.<br>3. Sign out and sign in with the new password. |
| Test Data | Member M1 |
| Expected Result | A wrong current password is refused. With the correct one the new password is saved and works; the name and member ID cannot be edited. |
| Actual Result |  |
| Status |  |

*Table 58.0 TC-51 Member Changes the Password*


### 3.52. Test Case #52

| Item | Details |
|---|---|
| Test Case ID | TC-52 |
| Title | Member Home Screen |
| Requirement | Member Sign-In and Membership Status; Membership Renewal Reminders |
| Preconditions | Member M1 has a Regular Plan - Semi-Monthly (With Treadmill) from Sep 15 to Sep 30 and today is Sep 27. |
| Test Steps | 1. Open Home.<br>2. Change the plan dates on the desktop so the plan starts next week, and refresh Home. |
| Test Data | Member M1 with the dates given |
| Expected Result | Home shows the bell, “Regular Plan” over “Semi-Monthly · With treadmill”, the member ID, Expiring Soon, 3 days left with a bar of the time left, Started Sep 15, 2026 and Plan ends Sep 30, 2026, the last payment and the gym card; it shows no renewal notice and no announcement. For the later plan the box shows “Starts” and the status is Pending. |
| Actual Result |  |
| Status |  |

*Table 59.0 TC-52 Member Home Screen*


### 3.53. Test Case #53

| Item | Details |
|---|---|
| Test Case ID | TC-53 |
| Title | Notification Bell and Plan Warning |
| Requirement | Member Sign-In and Membership Status; Membership Renewal Reminders |
| Preconditions | Member M1's plan ends in 3 days; two announcements are posted; M1 has never opened the notifications on this phone. |
| Test Steps | 1. Open Home and read the number on the bell.<br>2. Tap the bell.<br>3. Go back to Home.<br>4. Post a new announcement on the desktop and refresh Home.<br>5. Open the notifications, then set the phone's date to the next day and open Home.<br>6. Sign in on the same phone as member M2, whose plan is active, and open Home. |
| Test Data | Members M1 and M2 |
| Expected Result | The bell shows 3. Notifications lists first the warning “Your plan ends soon.” with ₱450.00 and the note that payments are not made in the app, then the announcements, newest first, with their dates. Back on Home the bell has no number. After the new post it shows 1. On the next day it shows 1 again for the plan warning. M2's count is kept apart from M1's and has no plan warning. |
| Actual Result |  |
| Status |  |

*Table 60.0 TC-53 Notification Bell and Plan Warning*


### 3.54. Test Case #54

| Item | Details |
|---|---|
| Test Case ID | TC-54 |
| Title | Gym Card: Open, Closed and Not Set |
| Requirement | Member Sign-In and Membership Status; Rates and Announcements Management |
| Preconditions | The gym hours are Sunday closed and Monday to Saturday 6:00 AM to 9:00 PM, with the address, phone, email, Facebook link and note set. |
| Test Steps | 1. Open Home on a Monday at 10:00 AM.<br>2. Tap “See all hours”.<br>3. Open Home on a Monday at 5:00 AM, a Monday at 10:00 PM and a Saturday at 10:00 PM.<br>4. Tap the phone number, the email address and Facebook.<br>5. Clear the hours in the cloud database and open Home. |
| Test Data | Phone clock set to the times given |
| Expected Result | At 10:00 AM the card shows “Open now” and “Until 9:00 PM”, and Today 6:00 AM – 9:00 PM; the week lists Monday to Sunday with Sunday Closed. At 5:00 AM it shows “Closed now” and “Opens today at 6:00 AM”, at 10:00 PM “Opens tomorrow at 6:00 AM”, and on Saturday night “Opens Monday at 6:00 AM”. The phone number opens the dialer, the email address the email application and Facebook the gym's page. With no hours, the card shows “Hours coming soon” and “Ask at the front desk.”, never “Closed now”. |
| Actual Result |  |
| Status |  |

*Table 61.0 TC-54 Gym Card: Open, Closed and Not Set*


### 3.55. Test Case #55

| Item | Details |
|---|---|
| Test Case ID | TC-55 |
| Title | Rates and News for the Member |
| Requirement | Member Sign-In and Membership Status; Rates and Announcements Management |
| Preconditions | Member M1 pays semi-monthly for the Regular Plan with treadmill. |
| Test Steps | 1. Open Rates & News.<br>2. Switch to Monthly and Daily. |
| Test Data | Member M1 |
| Expected Result | The screen opens on Semi-monthly; “Your plan” marks only Regular Plan / With Treadmill, and only under Semi-monthly. Prices follow the chosen period, and the announcements show their dates. |
| Actual Result |  |
| Status |  |

*Table 62.0 TC-55 Rates and News for the Member*


### 3.56. Test Case #56

| Item | Details |
|---|---|
| Test Case ID | TC-56 |
| Title | Member Payment History |
| Requirement | Member Payment History and Receipts |
| Preconditions | Member M1 has three payments this year and two last year; one covers today. |
| Test Steps | 1. Open Payments. |
| Test Data | Member M1 |
| Expected Result | The screen opens within 3 seconds with “3 payments” and the amount paid this year. The payments are grouped by year with each year's total; the payment that covers today has a filled date tile and the tag “Current”. |
| Actual Result |  |
| Status |  |

*Table 63.0 TC-56 Member Payment History*


### 3.57. Test Case #57

| Item | Details |
|---|---|
| Test Case ID | TC-57 |
| Title | Receipt, PDF and Share |
| Requirement | Member Payment History and Receipts |
| Preconditions | Member M1 is signed in and has payments. |
| Test Steps | 1. Tap a payment.<br>2. Tap Save as PDF and open the file.<br>3. Tap Share and choose a messaging application.<br>4. Turn on airplane mode and open Payments. |
| Test Data | Member M1 |
| Expected Result | The receipt shows the gym's name, amount, PAID stamp, receipt number, date paid, member, plan on two lines, period and place of payment, and the note that it is not an official BIR receipt. The PDF is saved within 5 seconds with the same details. Offline, a notice asks the member to try again when connected. |
| Actual Result |  |
| Status |  |

*Table 64.0 TC-57 Receipt, PDF and Share*


### 3.58. Test Case #58

| Item | Details |
|---|---|
| Test Case ID | TC-58 |
| Title | Renewal Reminders 7, 3 and 1 Days Before |
| Requirement | Membership Renewal Reminders |
| Preconditions | Members M1, M2 and M3 have allowed notifications; their plans end in 7, 3 and 1 days. |
| Test Steps | 1. Run the send-reminders function at 8:00 AM, or start it by hand.<br>2. Tap one notification. |
| Test Data | Members M1 to M3 with the dates given |
| Expected Result | Each member receives one notification with the message of their day, within 10 minutes after 8:00 AM, even with the application closed. Tapping it opens Home. |
| Actual Result |  |
| Status |  |

*Table 65.0 TC-58 Renewal Reminders 7, 3 and 1 Days Before*


### 3.59. Test Case #59

| Item | Details |
|---|---|
| Test Case ID | TC-59 |
| Title | Reminder Once per Day and Special Cases |
| Requirement | Membership Renewal Reminders |
| Preconditions | Reminders were sent today (Test Case #58). |
| Test Steps | 1. Run the function again the same day.<br>2. Renew M2 on the desktop and run it the next day.<br>3. Deny notifications for member M4 whose plan ends in 3 days.<br>4. Remove the application from M3's phone and run the function. |
| Test Data | Members M1 to M4 |
| Expected Result | No second reminder is sent the same day; M2 gets no reminder for the old date; M4 gets no notification but the bell on Home counts the plan warning and Notifications shows it; M3's invalid push token is cleared. |
| Actual Result |  |
| Status |  |

*Table 66.0 TC-59 Reminder Once per Day and Special Cases*


### 3.60. Test Case #60

| Item | Details |
|---|---|
| Test Case ID | TC-60 |
| Title | Member Privacy with Two Member Accounts |
| Requirement | Member Sign-In and Membership Status; Member Payment History and Receipts |
| Preconditions | Members M1 and M2 are invited and have payments. |
| Test Steps | 1. Sign in as M1 and note the payments shown.<br>2. With M1's session, request M2's member_accounts and member_payments rows through the Supabase API.<br>3. Sign in as M2 and repeat in the other direction. |
| Test Data | Members M1 and M2 |
| Expected Result | Each member sees only their own membership and payments. Row-Level Security returns no rows of the other member, and M1 cannot change any field except their own push token, contact number and photo. |
| Actual Result |  |
| Status |  |

*Table 67.0 TC-60 Member Privacy with Two Member Accounts*


### 3.61. Test Case #61

| Item | Details |
|---|---|
| Test Case ID | TC-61 |
| Title | Members Cannot Read the Logbook or Staff Data |
| Requirement | Member Sign-In and Membership Status; User Authentication and Role-Based Access |
| Preconditions | Member M1 is signed in. |
| Test Steps | 1. With M1's session, request the profiles, logbook_uploads and logbook_entries tables through the Supabase API.<br>2. Try to insert an announcement.<br>3. Try to change the hours and the phone number in gym_info. |
| Test Data | Member M1 |
| Expected Result | Every request returns no rows or is refused; members have no access to the logbook, the uploads, the staff profiles or the records of other members, and gym_info is unchanged, although M1 can read it. |
| Actual Result |  |
| Status |  |

*Table 68.0 TC-61 Members Cannot Read the Logbook or Staff Data*


### 3.62. Test Case #62

| Item | Details |
|---|---|
| Test Case ID | TC-62 |
| Title | Install the Android Application from the Download Page |
| Requirement | User Authentication and Role-Based Access; Member Sign-In and Membership Status |
| Preconditions | An Android phone (Android 7.0 or later) without the application; the download page is published. |
| Test Steps | 1. Open the download page on the phone and download the APK.<br>2. Allow installation from this source and install it.<br>3. Open the application. |
| Test Data | Test phones with an older and a newer Android version |
| Expected Result | The APK downloads and installs, and the application opens on the Member Sign In screen. |
| Actual Result |  |
| Status |  |

*Table 69.0 TC-62 Install the Android Application from the Download Page*


### 3.63. Test Case #63

| Item | Details |
|---|---|
| Test Case ID | TC-63 |
| Title | Over-the-Air Update of the Mobile Application |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The application is installed; a new over-the-air update has been published to its channel. |
| Test Steps | 1. Open the application with a connection.<br>2. Repeat with no connection. |
| Test Data | Test update with a visible text change |
| Expected Result | With a connection an “Updating” window shows while the update downloads, then the application restarts on the new version and the user stays signed in. Without a connection the current version opens. |
| Actual Result |  |
| Status |  |

*Table 70.0 TC-63 Over-the-Air Update of the Mobile Application*


### 3.64. Test Case #64

| Item | Details |
|---|---|
| Test Case ID | TC-64 |
| Title | Automatic Desktop Update |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | An older desktop version is installed; a newer version is published on GitHub Releases. |
| Test Steps | 1. Open the desktop application and wait.<br>2. Click Restart now. |
| Test Data | Older and newer installers |
| Expected Result | The application finds the new version, shows the download progress and offers Restart now. After the restart the new version runs, its number is shown, and the administrator stays signed in. |
| Actual Result |  |
| Status |  |

*Table 71.0 TC-64 Automatic Desktop Update*


### 3.65. Test Case #65

| Item | Details |
|---|---|
| Test Case ID | TC-65 |
| Title | Owner Adds a Staff Account |
| Requirement | Staff Account Management; User Authentication and Role-Based Access |
| Preconditions | The owner is signed in on the phone, and the desktop is connected to the cloud database; two new test inboxes are ready. |
| Test Steps | 1. On the phone, open Staff, tap Add staff, enter a name and an email address and tap Add and send code.<br>2. As the new staff member, get the emailed code, type it and create a password.<br>3. Add a second staff account from the Staff view of the desktop. |
| Test Data | Two new test addresses |
| Expected Result | Each account is listed as active and receives a code. The code leads to Create Your Password and then to the staff screens. |
| Actual Result |  |
| Status |  |

*Table 72.0 TC-65 Owner Adds a Staff Account*


### 3.66. Test Case #66

| Item | Details |
|---|---|
| Test Case ID | TC-66 |
| Title | Staff Sign-In Code and Refused Addresses |
| Requirement | Staff Account Management |
| Preconditions | An active staff account and an invited member exist. |
| Test Steps | 1. Tap Send code on the staff account and use the new code.<br>2. Add staff with the member's email address, then with the staff account's address.<br>3. Disable the account and look for Send code. |
| Test Data | Member M1 address; staff account A address |
| Expected Result | A new code arrives and lets the staff member set a new password. Both additions are refused with the reason. A disabled account has no Send code button. |
| Actual Result |  |
| Status |  |

*Table 73.0 TC-66 Staff Sign-In Code and Refused Addresses*


### 3.67. Test Case #67

| Item | Details |
|---|---|
| Test Case ID | TC-67 |
| Title | Desktop Password Reset by Email Code |
| Requirement | User Authentication and Role-Based Access |
| Preconditions | The desktop is connected to the cloud database and has a saved sign-in. |
| Test Steps | 1. Click “Forgot password?”, enter a staff email address and use its code.<br>2. Repeat with the owner's email address, its code and a new password.<br>3. On a new reset, enter a wrong code five times. |
| Test Data | Staff and owner inboxes |
| Expected Result | The staff code is refused. The owner's code sets the new administrator password, signs in and cancels older saved sign-ins. After five wrong codes the reset is locked for 15 minutes; the recovery key still works. |
| Actual Result |  |
| Status |  |

*Table 74.0 TC-67 Desktop Password Reset by Email Code*


### 3.68. Test Case #68

| Item | Details |
|---|---|
| Test Case ID | TC-68 |
| Title | Profile Photo and Own Details |
| Requirement | Member Sign-In and Membership Status; User Authentication and Role-Based Access |
| Preconditions | Member M1 and staff account A are signed in; the desktop is running and connected. |
| Test Steps | 1. As M1, change the photo and the contact number on Account.<br>2. As staff A, change the photo and name.<br>3. After five minutes open Members on the desktop.<br>4. With M1's session, request another account's photo file. |
| Test Data | Test pictures; 09171234567 |
| Expected Result | Both changes are saved. The desktop shows M1's new photo and number, the owner's Staff tab and the staff Members list show the photos, and the other account's photo is refused. |
| Actual Result |  |
| Status |  |

*Table 75.0 TC-68 Profile Photo and Own Details*


### 3.69. Test Case #69

| Item | Details |
|---|---|
| Test Case ID | TC-69 |
| Title | Member Changes the Email Address |
| Requirement | Member Sign-In and Membership Status |
| Preconditions | Member M1 is signed in and can read both the current and a new inbox. |
| Test Steps | 1. On Account, open Email, enter a wrong password and a new address.<br>2. Enter the correct password, then only the code from the new address.<br>3. Enter the code from the current address.<br>4. Sign out and sign in with the new address. |
| Test Data | Member M1; new test address |
| Expected Result | A wrong password is refused. The address does not change until both codes are accepted. Sign-in works with the new address, and the desktop shows it. |
| Actual Result |  |
| Status |  |

*Table 76.0 TC-69 Member Changes the Email Address*


### 3.70. Test Case #70

| Item | Details |
|---|---|
| Test Case ID | TC-70 |
| Title | Staff Add a Member on the Phone |
| Requirement | Member Management |
| Preconditions | Staff account A is signed in and online; the desktop is running and connected. |
| Test Steps | 1. Open Members, tap Add member, enter a name and mobile number, leave the email empty, choose a plan and confirm.<br>2. Add a second member with an email address.<br>3. After five minutes open Members and Revenue on the desktop. |
| Test Data | Two new members |
| Expected Result | Each member gets the next member number and a receipt number ending in -Snn, at the price of the rate. The first gets no invite; the second is invited. The desktop lists both with their payments. |
| Actual Result |  |
| Status |  |

*Table 77.0 TC-70 Staff Add a Member on the Phone*


### 3.71. Test Case #71

| Item | Details |
|---|---|
| Test Case ID | TC-71 |
| Title | Staff Renew and Invite from the Phone |
| Requirement | Member Management |
| Preconditions | A member whose plan ends soon and who has no email address exists. |
| Test Steps | 1. Search for the member, open the member and tap Renew membership.<br>2. Add an email address and tap Save email and send invite.<br>3. Open the member again and look for a way to change the address. |
| Test Data | Test member; test address |
| Expected Result | The renewal records a payment and moves the end date, on the desktop within a few minutes. The invite is sent. Staff are offered no way to replace the address that is set. |
| Actual Result |  |
| Status |  |

*Table 78.0 TC-71 Staff Renew and Invite from the Phone*


### 3.72. Test Case #72

| Item | Details |
|---|---|
| Test Case ID | TC-72 |
| Title | Member Numbers Stay Unique |
| Requirement | Member Management |
| Preconditions | The desktop is offline. |
| Test Steps | 1. Add a member on the desktop.<br>2. Add a member on a staff phone.<br>3. Reconnect the desktop and wait five minutes. |
| Test Data | Two new members |
| Expected Result | Both members are kept, each with its own member number, on the desktop and on the phone. |
| Actual Result |  |
| Status |  |

*Table 79.0 TC-72 Member Numbers Stay Unique*


### 3.73. Test Case #73

| Item | Details |
|---|---|
| Test Case ID | TC-73 |
| Title | Owner Dashboard Counts Desk Payments |
| Requirement | Owner Revenue Monitoring |
| Preconditions | Today one member paid at the desk and is written in the logbook, and another paid at the desk with no logbook line. |
| Test Steps | 1. Open the owner's Dashboard and add up the day by hand. |
| Test Data | The two payments and the logbook page |
| Expected Result | Today's total counts the first payment once, from the logbook, and adds the second; it matches the desktop's revenue for the day. |
| Actual Result |  |
| Status |  |

*Table 80.0 TC-73 Owner Dashboard Counts Desk Payments*


### 3.74. Test Case #74

| Item | Details |
|---|---|
| Test Case ID | TC-74 |
| Title | Who May Change a Member's Email |
| Requirement | Member Management; Member Sign-In and Membership Status |
| Preconditions | Member M1 is invited. |
| Test Steps | 1. On the desktop, open M1 and give a new address in the invite box.<br>2. With a staff session, send a new address for M1 to the member-access and member-desk functions.<br>3. Open M1 on the desktop, change the address on M1's phone, then save on the desktop. |
| Test Data | New test addresses |
| Expected Result | The administrator's change on the desktop is accepted. The staff requests are refused. The desktop does not overwrite the address that the member changed. |
| Actual Result |  |
| Status |  |

*Table 81.0 TC-74 Who May Change a Member's Email*


### 3.75. Test Case #75

| Item | Details |
|---|---|
| Test Case ID | TC-75 |
| Title | Staff Cannot Write Member Tables |
| Requirement | Member Management; User Authentication and Role-Based Access |
| Preconditions | Staff account A is signed in. |
| Test Steps | 1. With A's session, request the member_accounts and member_payments tables and try to insert and change rows through the Supabase API.<br>2. Request the staff_members view. |
| Test Data | Staff account A |
| Expected Result | Direct reading and writing of the tables returns nothing or is refused. The view lists members without push tokens or sign-in IDs. |
| Actual Result |  |
| Status |  |

*Table 82.0 TC-75 Staff Cannot Write Member Tables*

