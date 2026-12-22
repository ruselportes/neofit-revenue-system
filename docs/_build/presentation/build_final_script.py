# -*- coding: utf-8 -*-
"""Final defense script: docs/presentation/final-defense/Final-Defense-Script.docx (Tahoma only, WPS-safe).
Matches the deck made by build_final_defense.py: who presents each slide and what to say, the live demonstration
step by step with its checklist and backup plan, and the expected questions."""
from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

OUT = Path(__file__).parent.parent.parent / "presentation" / "final-defense" / "Final-Defense-Script.docx"
TITLE = "Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym"
JAY, LIZA, RUSEL, EFREN, CARL, RAYLA = ("Jay Mark A. Reños", "Liza Mae C. Sugala", "Rusel R. Portes",
                                       "Efren S. Cabudbud Jr.", "Carl Vey P. Sente", "Rayla G. Lanaza")

SLIDES = [
    (1, "Cover", JAY, [
        f"Good day, panel. We are presenting the {TITLE}.",
        "Our team: Jay Mark Reños, project manager; Liza Mae Sugala, systems analyst; Rusel Portes, team leader and lead "
        "developer; Efren Cabudbud, database and QA; Carl Vey Sente, UI/UX; and Rayla Lanaza, documentation.",
        "Today we show the finished system, how we tested it, and then a live demonstration."]),
    (2, "NeoFit's revenue lives in a paper logbook", LIZA, [
        "NeoFit writes every payment in a paper logbook, one “name – amount” line per entry. Those pages are the gym's only "
        "record of its revenue.",
        "That causes four problems. The revenue is added up by hand, page by page. Wrong amounts and double entries slip into "
        "the totals; on this page, 75 is not a NeoFit rate and Ian is written twice. Paper is hard to search and easy to lose. "
        "And typing every line into a system would be slow and tiring for the staff.",
        "So our answer is: NeoFit keeps the logbook, and the system reads the page."]),
    (3, "Objectives", LIZA, [
        "Our general objective was to turn NeoFit's handwritten logbook into accurate, searchable revenue records and analytics.",
        "We had seven specific objectives: read the logbook from a photo, online and offline; check every amount against "
        "NeoFit's rates before saving; keep working without internet; show daily, weekly, monthly and yearly revenue with "
        "reports; manage members and rates in one desktop app; give members their own plan, payments, receipts and renewal "
        "reminders; and protect the records by role.",
        "All seven are built, and you will see each of them in the demonstration."]),
    (4, "System architecture", RUSEL, [
        "The system has two apps that share one cloud record.",
        "The Android app is used by the staff, the owner and invited members. The Windows desktop app is used by the "
        "administrator at the front desk. Both connect to Supabase: a PostgreSQL database with sign-in, row-level security, "
        "Edge Functions and photo storage.",
        "The desktop keeps its own SQLite database and a local API that only that computer can reach, so it keeps working "
        "when the internet is down and syncs afterwards.",
        "Four outside services support it: Gemini 2.5 Flash reads the page online, Google ML Kit reads it on the phone "
        "offline, Expo Push sends the renewal reminders, and Expo EAS and GitHub Releases deliver the updates."]),
    (5, "Scan a logbook page", CARL, [
        "This is the staff side of the phone app.",
        "One, sign in; the app stays signed in. Two, capture: line up the page in the frame, choose the date, and see how "
        "many AI scans are left today. Three, review: the AI results are editable rows; the amount 75 is flagged because it "
        "is not a NeoFit rate. Four, saved: the date, the number of entries and the total. Five, my uploads: each page shows "
        "if it is synced or still waiting."]),
    (6, "Members, revenue and staff", CARL, [
        "The front-desk staff can also find, add and renew members on the phone.",
        "The owner gets a dashboard with today's, this week's, this month's and this year's revenue and a seven-day chart; "
        "a revenue history that shows which staff member scanned each page; and staff accounts, where the owner adds, "
        "disables or re-enables staff."]),
    (7, "Members see their own membership", CARL, [
        "Invited members sign in with their email and password.",
        "My membership shows the plan, the days left, the dates, the last payment and the gym's hours and contacts. The bell "
        "opens notifications: a renewal warning with the price, and the announcements. Payments lists only the member's own "
        "payments; each has a receipt that can be saved as PDF or shared. Rates shows NeoFit's prices with the member's plan "
        "marked.",
        "Members get a reminder 7, 3 and 1 day before their plan ends, and they renew at the front desk."]),
    (8, "Dashboard and members", EFREN, [
        "This is the desktop app on the gym's Windows computer.",
        "The dashboard shows the active members, today's logbook entries and revenue, and the members whose plans are "
        "expiring or expired.",
        "Members is where the administrator searches, filters, adds, edits, renews and invites members. Every payment gets "
        "its own receipt number."]),
    (9, "Revenue, logbook, rates and staff", EFREN, [
        "Revenue shows the daily chart with the peak day, totals by source and by plan, and downloads a Word report. "
        "When a member renews at the desk and is also written in the logbook, the payment is counted once, not twice.",
        "Logbook shows the scans from the phones by date; the administrator can add, edit or delete entries.",
        "Rates is NeoFit's price list. Every amount check and revenue computation uses it.",
        "Staff is where the administrator adds staff accounts and disables them."]),
    (10, "Records stay safe and correct", RUSEL, [
        "Six things keep the records safe and correct.",
        "Role-based access: the staff scan and serve members, only the owner sees the revenue, and the database rules enforce "
        "this, not only the screens. Members are invite-only: there is no public sign-up, and a member sees only their own "
        "records. No lost pages: without internet, a confirmed page waits on the phone and syncs later. Each payment is "
        "counted once. One owner account: the desktop signs in with the owner's phone account, and still opens without internet. And "
        "updates install by themselves on the phone and on the desktop."]),
    (11, "How we tested the system", EFREN, [
        "Our Software Test Documentation has 75 test cases that cover all fourteen functional requirements, each with steps "
        "and expected results.",
        "We also wrote 451 automated tests for the shared rules, the desktop, the phone and the cloud functions; all of them "
        "pass.",
        "We attacked our own system with scripts on an isolated copy: the desktop API, the cloud database rules and the Edge "
        "Functions. 164 attacks were blocked and none got through. The first run found three small problems in the cloud "
        "rules; we fixed them and ran the attacks again.",
        "The table shows how we measure the AI's accuracy on at least 30 real NeoFit pages, and the targets. "
        "[Before the defense: fill in the Result column on the slide and read the results here. If the test is not done yet, "
        "say when it will be run with NeoFit.]"]),
    (12, "Technology stack", RUSEL, [
        "The phone app is React Native with Expo and TypeScript, for Android. The desktop app is Electron, React and Vite, "
        "with a local Express API and SQLite. The cloud is Supabase. The page is read by Gemini 2.5 Flash online and ML Kit "
        "offline. Expo Push sends the reminders, and Expo EAS and GitHub Releases deliver the updates.",
        "Everything runs on free service tiers, on the phones and computer NeoFit already has."]),
    (13, "Live demonstration", JAY, [
        "Now we will show one day at NeoFit, live. Rusel drives the staff and owner phone, Efren drives the desktop, and Carl "
        "drives the member phone. The steps on this slide are the order we follow. [Then switch to the phones and the "
        "desktop. The full steps are in the Live Demonstration section below.]"]),
    (14, "Conclusion and recommendations", RAYLA, [
        "In conclusion: NeoFit keeps its paper logbook, and one photo replaces both the tallying and the encoding. Every "
        "amount is checked against the rates, the owner sees the revenue at once, and members are reminded before their "
        "plans end.",
        "The system has limits: it needs readable handwriting and good light, the offline reading is less accurate, there are "
        "five online AI scans a day on the free quota, it serves one branch on Android phones, and it does not take online "
        "payments.",
        "We recommend training the AI on more NeoFit pages, adding online payment such as GCash, supporting more branches, "
        "adding attendance and check-ins, and offering the app on iPhone."]),
    (15, "Salamat", JAY, [
        "Thank you, panel. We welcome your questions and suggestions."]),
]

# ------------------------------------------------------------------ live demonstration
DEMO_ROLES = [("Narrator (says what is happening)", JAY), ("Staff and owner phone", RUSEL),
              ("Desktop app", EFREN), ("Member phone", CARL), ("Backup recording and timer", RAYLA),
              ("Hands the sample page and watches the projector", LIZA)]

CHECKLIST = [
    "Phones charged; the phone app on the newest update (Account screen shows the version).",
    "Desktop app on the newest version; the gym computer or laptop connected to the projector.",
    "A way to show the phone on the projector (screen mirroring or a document camera), tested in the room.",
    "Wi-Fi works in the room; a mobile hotspot ready as a backup.",
    "Signed in before the defense: the staff account on phone 1, the owner account ready, a member account on phone 2.",
    "AI scans left for the day: do not use them up while practicing on the defense day (5 per day, reset at 8:00 AM).",
    "A printed sample logbook page with clear handwriting, one amount that is not a rate (75) and one name written twice.",
    "A member on the desktop whose plan ends soon, linked to the member account on phone 2.",
    "Test accounts and sample data only. Never show real member names or passwords on the projector.",
    "The backup video NeoFit-Demo-Backup.mp4 (in the final-defense folder, 2:46) copied to the laptop and opened once, "
    "so it plays without the internet.",
]

DEMO = [
    ("1 · Scan today's logbook page", RUSEL, [
        "Sign in as staff (already signed in). Open Scan; point out today's date and the AI scans left.",
        "Photograph the sample page inside the frame.",
        "Say: “Gemini reads the names and amounts in a few seconds.”"],
     "The Review screen lists the names and amounts; 75 is flagged “amount?”."),
    ("2 · Review and save", RUSEL, [
        "Change the flagged 75 to 70. Point out the repeated name.",
        "Delete the repeated row, then tap Confirm & Save."],
     "Upload Successful shows the date, the number of entries and the total."),
    ("3 · Scan with no internet", RUSEL, [
        "Turn on airplane mode. Scan the page again (or a second page); ML Kit reads it on the phone.",
        "Save it; My uploads shows the page as pending.",
        "Turn airplane mode off; the page changes to synced."],
     "The page is never lost; it uploads by itself when the connection returns."),
    ("4 · Check the revenue", RUSEL, [
        "Sign in as the owner (or switch to the owner phone).",
        "Show the dashboard: today's revenue now includes the page. Open Revenue history: the upload shows the staff name."],
     "The owner sees the new total at once, without adding anything by hand."),
    ("5 · Renew a member on the desktop", EFREN, [
        "Open Logbook: today's scan has arrived from the phone.",
        "Open Members, find the member whose plan ends soon, and renew the plan. Show the new receipt number.",
        "Open Revenue: show today's total and the breakdown. Say that a renewal also written in the logbook is counted once."],
     "The renewal is saved with a receipt and appears in the revenue."),
    ("6 · The member sees the renewal", CARL, [
        "On the member phone, open Home and pull down to refresh: the new end date and days left.",
        "Open Payments: the new payment is on top. Open its receipt and tap Save as PDF.",
        "Open the bell to show the notifications and announcements."],
     "The member sees only their own records, updated from the front desk."),
]

BACKUP = [
    ("No internet in the room", "Use the mobile hotspot. If there is still no connection, do step 3 (offline scan) first and "
     "say the page will sync later; show the desktop's own data, which works offline."),
    ("The AI reads badly or is slow", "Say that every row is checked by a person before saving; fix the rows live. If it takes "
     "more than 30 seconds, switch to the offline reader or play the video from 0:06."),
    ("No AI scans left today", "Show the counter as a feature (the free quota), then scan offline with ML Kit."),
    ("The member phone does not update", "Pull down to refresh; wait a few seconds for the desktop to sync. If it still does "
     "not update, play the video from 2:10."),
    ("A device or the projector fails", "Play the backup video and narrate it. To show one step only, jump to its start time "
     "(see Backup video below)."),
]

# Start of each step in docs/presentation/final-defense/NeoFit-Demo-Backup.mp4.
VIDEO_STEPS = [
    ("0:06", "Scan today's page", "Staff signs in, photographs the page; Gemini reads it; DUP and AMOUNT? flags."),
    ("0:32", "Review and save", "75 changed to 70, the repeated Ian deleted; total ₱1,300."),
    ("0:39", "No internet", "Saved offline, History shows 1 page waiting; back online, Upload waiting pages, synced."),
    ("1:04", "Renew at the desk", "Staff renew Rose Garcia on the phone Members tab; receipt number; plan ends Jan 25."),
    ("1:22", "Owner's revenue", "Owner dashboard, Revenue history, the page's entries scanned by Ana Reyes."),
    ("1:43", "Desktop records", "Desktop sign-in, Dashboard, Logbook with today's scans, Members, Revenue."),
    ("2:10", "The member sees it", "Rose signs in: new end date and days left, notifications, Payments, receipt."),
]

QUESTIONS = [
    ("How accurate is the AI?",
     "Give the numbers from the accuracy test on real NeoFit pages. The safeguards: every amount is checked against NeoFit's "
     "rates, repeated lines are flagged, an unreadable amount is left blank instead of guessed, and nothing is saved until a "
     "person confirms the page.", RUSEL),
    ("Why scan instead of typing the entries directly?",
     "Typing every line is the slow, tiring part we remove. One photo per page replaces both the tally and the encoding, "
     "and the staff keep the logbook they already use.", LIZA),
    ("What if there is no internet?",
     "The phone reads the page offline with ML Kit and keeps the confirmed page until the connection returns. The desktop "
     "has its own database and works offline too.", RUSEL),
    ("Why only five AI scans per day?",
     "To stay within the free Gemini quota, so NeoFit pays nothing. After five, the offline reader still works.", RUSEL),
    ("How do you stop a payment from being counted twice?",
     "The revenue matches the logbook scans with the payments recorded at the desk, so a renewal that is also written in the "
     "logbook is counted once. Repeated lines on a page are flagged during review.", EFREN),
    ("How did you test the security?",
     "Database row-level security limits each role. We ran attack scripts on an isolated copy against the desktop API, the "
     "cloud rules and the Edge Functions: 164 blocked, none got through after fixing three small issues the first run found.",
     RUSEL),
    ("How do you protect members' personal data?",
     "We follow the Data Privacy Act of 2012. Members are invite-only, each sees only their own records, connections are "
     "encrypted, passwords are hashed, and the tests used test accounts, not real records.", EFREN),
    ("Why both a desktop app and a cloud database?",
     "The desktop is the front desk's tool and must keep working when the internet is down, so it has its own database. "
     "The cloud is the shared record that the phones, the owner and the members read.", EFREN),
    ("How do members get an account?",
     "Only the administrator or staff can invite a member. The member sets a password with a code sent to their email.",
     CARL),
    ("Why Android only?",
     "NeoFit's staff, owner and members use Android phones, and the scanning features were built and tested on Android. "
     "An iPhone version is one of our recommendations.", CARL),
    ("How is the system updated and maintained?",
     "Phone changes arrive over the air without reinstalling. The desktop app downloads new versions by itself and offers "
     "to restart.", RUSEL),
    ("What does NeoFit need, and what does it cost?",
     "Android phones and one Windows computer, which NeoFit already has. The services run on free tiers.", JAY),
    ("Did you meet the schedule and the objectives?",
     "Yes: all seven objectives are built, as the demonstration showed. The documents (SPMP, SRS, SDD and STD) match the "
     "finished system.", JAY),
]

TOPICS = [("Problem and requirements", LIZA), ("AI, scanning, sync, security and code", RUSEL),
          ("Database, desktop app, testing and data", EFREN), ("Screens, design and member app", CARL),
          ("Schedule, documents, scope and limitations", f"{JAY}, {RAYLA}")]

# ------------------------------------------------------------------ document
doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Inches(8.5), Inches(11)
for side in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
    setattr(sec, side, Inches(1))


def set_font(style, size, bold=None, color=None):
    style.font.name = "Tahoma"
    rpr = style.element.get_or_add_rPr()
    rf = rpr.get_or_add_rFonts()
    for a in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        rf.attrib.pop(qn(a), None)
    for a in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rf.set(qn(a), "Tahoma")
    style.font.size = Pt(size)
    if bold is not None: style.font.bold = bold
    if color: style.font.color.rgb = RGBColor.from_string(color)


normal = doc.styles["Normal"]
set_font(normal, 12)
normal.paragraph_format.space_after = Pt(6)
normal.paragraph_format.line_spacing = 1.15
for name, size in (("Title", 22), ("Heading 1", 16), ("Heading 2", 14)):
    st = doc.styles[name]
    set_font(st, size, bold=True, color="111827")
    st.paragraph_format.space_before = Pt(0 if name == "Title" else 14)
    st.paragraph_format.space_after = Pt(4)
    st.paragraph_format.keep_with_next = True
set_font(doc.styles["List Bullet"], 12)
set_font(doc.styles["List Number"], 12)


def shade(cell, fill):
    shd = OxmlElement("w:shd"); shd.set(qn("w:val"), "clear"); shd.set(qn("w:color"), "auto"); shd.set(qn("w:fill"), fill)
    cell._tc.get_or_add_tcPr().append(shd)


def table(rows, widths):
    t = doc.add_table(rows=len(rows), cols=len(rows[0]))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.LEFT
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = t.cell(r, c); cell.width = widths[c]
            p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(2)
            run = p.add_run(val); run.font.size = Pt(11)
            if r == 0: run.bold = True; shade(cell, "E3F1EA")


def ranges(ns):
    out, i = [], 0
    while i < len(ns):
        j = i
        while j + 1 < len(ns) and ns[j + 1] == ns[j] + 1: j += 1
        out.append(str(ns[i]) if i == j else f"{ns[i]}–{ns[j]}"); i = j + 1
    return ", ".join(out)


def label(text, color="08694F"):
    p = doc.add_paragraph(); p.paragraph_format.keep_with_next = True
    r = p.add_run(text); r.bold = True; r.font.color.rgb = RGBColor.from_string(color)
    return p


doc.add_paragraph("Final Defense Script", style="Title")
p = doc.add_paragraph(); r = p.add_run("IT 428 Capstone Project · Final Defense and System Demonstration · 15 slides")
r.font.color.rgb = RGBColor.from_string("5B6270")
p = doc.add_paragraph(); r = p.add_run(TITLE); r.italic = True

doc.add_paragraph("Who presents what", style="Heading 1")
order, nums, titles = [], {}, {}
for n, t, who, _ in SLIDES:
    if who not in nums: order.append(who)
    nums.setdefault(who, []).append(n); titles.setdefault(who, []).append(t)
table([["Presenter", "Slides", "Topics"]] + [[w, ranges(nums[w]), "; ".join(titles[w])] for w in order],
      [Inches(2.1), Inches(0.9), Inches(3.5)])
doc.add_paragraph()
doc.add_paragraph("Suggested timing: slides 1 to 12 in about 15 minutes, the live demonstration in about 10 minutes, "
                  "then slides 14 and 15 and the questions. Adjust to the time the panel gives.")

doc.add_paragraph("Script", style="Heading 1")
for n, t, who, lines in SLIDES:
    doc.add_paragraph(f"Slide {n} · {t}", style="Heading 2")
    label(f"Presenter: {who}")
    for line in lines:
        doc.add_paragraph(line)

doc.add_paragraph("Live Demonstration", style="Heading 1")
doc.add_paragraph("The demonstration follows one day at NeoFit, in the order of slide 13. Use test accounts and sample data "
                  "only. Say what you are doing before each tap, and wait for the screen to change before you talk on.")
doc.add_paragraph("Roles", style="Heading 2")
table([["Role", "Member"]] + [[a, b] for a, b in DEMO_ROLES], [Inches(3.6), Inches(2.9)])
doc.add_paragraph("Checklist before the defense", style="Heading 2")
for item in CHECKLIST:
    doc.add_paragraph(item, style="List Bullet")
doc.add_paragraph("Steps", style="Heading 2")
for title, who, steps, expected in DEMO:
    label(f"Step {title} · {who}", "111827")
    for st in steps:
        doc.add_paragraph(st, style="List Bullet")
    p = doc.add_paragraph(); r = p.add_run("The panel should see: "); r.bold = True
    r.font.color.rgb = RGBColor.from_string("08694F"); p.add_run(expected)
doc.add_paragraph("If something goes wrong", style="Heading 2")
table([["Problem", "What to do"]] + [[a, b] for a, b in BACKUP], [Inches(2.0), Inches(4.5)])

doc.add_paragraph("Backup video", style="Heading 2")
doc.add_paragraph("NeoFit-Demo-Backup.mp4 (2:46, 1080p, no sound, captions on screen) shows the same day at NeoFit in seven "
                  "steps. It was recorded on a test setup with sample data and test accounts: the phone app ran in a "
                  "browser, the camera showed a printed-style sample page, and Gemini read it for real. Rayla plays it; the "
                  "narrator talks over it. Say so if the panel asks: “This is a recording of the system on test data.”")
doc.add_paragraph("In the video the staff member renews the member on the phone; in the live demo the desktop renews. Both "
                  "are real ways to renew, and both save a payment with its own receipt number.")
table([["Starts at", "Step", "What it shows"]] + [[a, b, c] for a, b, c in VIDEO_STEPS],
      [Inches(0.9), Inches(1.6), Inches(4.0)])

doc.add_paragraph("Expected questions", style="Heading 1")
doc.add_paragraph("Short answers to the questions the panel is most likely to ask, with who answers each one.")
for q, a, who in QUESTIONS:
    p = doc.add_paragraph(); p.paragraph_format.keep_with_next = True; p.paragraph_format.space_before = Pt(8)
    r = p.add_run(f"Q: {q}"); r.bold = True
    p = doc.add_paragraph(); r = p.add_run(f"A ({who.split()[0]}): "); r.bold = True; r.font.color.rgb = RGBColor.from_string("08694F")
    p.add_run(a)

doc.add_paragraph("Q&A guide", style="Heading 1")
doc.add_paragraph("Who answers which kind of question from the panel:")
table([["Topic", "Answered by"]] + [[t, w] for t, w in TOPICS], [Inches(3.2), Inches(3.3)])

zoom = doc.settings.element.find(qn("w:zoom"))
if zoom is not None: zoom.set(qn("w:percent"), "100")
doc.core_properties.title = "Final Defense Script"
doc.core_properties.author = "Capstone Team"
doc.save(OUT)
print("saved", OUT)
