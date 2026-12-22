# -*- coding: utf-8 -*-
"""Builds docs/presentation/final-defense/Final-Defense-Presentation.pptx: the 15-slide final defense deck,
with the live system demonstration as slide 13. Same design as the title-hearing deck (build_pptx.py):
Tahoma / Trebuchet MS only, so it opens correctly in WPS.

Screens come from docs/presentation/mockup-source/png (made by docs/presentation/mockup-source/build.py;
run that first on a fresh checkout, the folder is not in git).
The speaker script is made by build_final_script.py."""
from pathlib import Path
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.util import Emu, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

HERE = Path(__file__).parent
PRES = HERE.parent.parent / "presentation"
SCREENS = PRES / "mockup-source" / "png"
ICONS = HERE / "icons"
FRAMES = HERE / "frames"; FRAMES.mkdir(exist_ok=True)
OUT = PRES / "final-defense" / "Final-Defense-Presentation.pptx"; OUT.parent.mkdir(exist_ok=True)

PX = 6350  # EMU per canvas pixel (1920 x 1080 canvas = 13.333 x 7.5 in)
TAHOMA, TREB = "Tahoma", "Trebuchet MS"
DARK, LIGHT, CARD_D, CARD_L = "0A0E1A", "F4F1E8", "131A2B", "FBFAF5"
MINT, TEAL, ORANGE, INK, MUTED = "00E5A0", "08694F", "C2410C", "111827", "4B5563"
TOTAL = 15
TITLE = "Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning for NeoFit Fitness Gym"
FOOT = "NeoFit Fitness Gym · Final defense"
FOOT_SYS = "System screens · sample data"

# Checked before this deck was made (2026-12-20). Update them if the numbers change.
AUTOMATED_TESTS = 451   # npm test: core 87, desktop server 190, renderer 25, mobile 116, Edge Functions 33
TEST_CASES = 75         # STD test cases TC-01 to TC-75, covering FR-01 to FR-14
ATTACKS_BLOCKED = 164   # desktop API 39 + cloud rules 56 + Edge Functions 69, after migration 0008


def E(v): return Emu(int(round(v * PX)))


prs = Presentation()
prs.slide_width, prs.slide_height = E(1920), E(1080)
BLANK = prs.slide_layouts[6]


def new_slide(color):
    s = prs.slides.add_slide(BLANK)
    f = s.background.fill; f.solid(); f.fore_color.rgb = RGBColor.from_string(color)
    return s


def T(t, px, color=INK, bold=False, font=TAHOMA, spc=None):
    return dict(t=t, px=px, c=color, b=bold, font=font, spc=spc)


def text(slide, x, y, w, h, paras, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, line=1.15, gap=6):
    tb = slide.shapes.add_textbox(E(x), E(y), E(w), E(h))
    tf = tb.text_frame; tf.word_wrap = True; tf.auto_size = None; tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    if isinstance(paras, dict):
        paras = [[paras]]
    for i, runs in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align; p.line_spacing = line
        if i > 0: p.space_before = Pt(gap)
        for rs in (runs if isinstance(runs, list) else [runs]):
            r = p.add_run(); r.text = rs["t"]; f = r.font
            f.size = Pt(rs["px"] / 2); f.bold = rs["b"]; f.name = rs["font"]
            f.color.rgb = RGBColor.from_string(rs["c"])
            if rs["spc"]: r.font._element.set("spc", str(rs["spc"]))
    return tb


def rect(slide, x, y, w, h, fill, line=None, radius=0, shape=None):
    kind = shape or (MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE)
    sh = slide.shapes.add_shape(kind, E(x), E(y), E(w), E(h))
    sh.fill.solid(); sh.fill.fore_color.rgb = RGBColor.from_string(fill)
    if line:
        sh.line.color.rgb = RGBColor.from_string(line); sh.line.width = Pt(0.75)
    else:
        sh.line.fill.background()
    if radius and kind == MSO_SHAPE.ROUNDED_RECTANGLE:
        sh.adjustments[0] = min(0.5, radius / min(w, h))
    sh.shadow.inherit = False
    return sh


def header(slide, eyebrow, title, dark=False):
    text(slide, 128, 112, 1664, 34, T(eyebrow.upper(), 24, MINT if dark else TEAL, True, spc=300))
    text(slide, 128, 154, 1664, 80, T(title, 60, "EEF2F7" if dark else INK, True, TREB))


def footer(slide, n, left=FOOT, dark=False):
    c = "7C879B" if dark else "5B6270"
    text(slide, 128, 1000, 1100, 30, T(left, 22, c))
    text(slide, 1392, 1000, 400, 30, T(f"{n:02d} / {TOTAL}", 22, c), align=PP_ALIGN.RIGHT)


def phone_png(name, bg):
    """The screen inside a black phone bezel, on the slide's background colour."""
    out = FRAMES / f"fd-{name}-{bg}.png"
    im = Image.open(SCREENS / f"{name}.png").convert("RGB")
    h = 1400; w = int(im.width * h / im.height); im = im.resize((w, h), Image.LANCZOS)
    bez = 22
    frame = Image.new("RGB", (w + 2 * bez, h + 2 * bez), "#" + bg)
    ImageDraw.Draw(frame).rounded_rectangle([0, 0, frame.width - 1, frame.height - 1], radius=80, fill="#05070D")
    mask = Image.new("L", (w, h), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=60, fill=255)
    frame.paste(im, (bez, bez), mask); frame.save(out)
    return out, frame.height / frame.width


def add_phone(slide, name, x, y, w, bg=LIGHT):
    path, ratio = phone_png(name, bg)
    slide.shapes.add_picture(str(path), E(x), E(y), E(w), E(w * ratio))
    return w * ratio


def desktop_png(name):
    """A desktop screen with rounded corners and a thin dark border."""
    out = FRAMES / f"fd-{name}.png"
    im = Image.open(SCREENS / f"{name}.png").convert("RGB")
    im = im.crop((0, 0, im.width, min(im.height, int(im.width / 1.6))))  # 16:10 from the top
    w = 1600; h = int(im.height * w / im.width); im = im.resize((w, h), Image.LANCZOS)
    b = 6
    frame = Image.new("RGB", (w + 2 * b, h + 2 * b), "#" + LIGHT)
    ImageDraw.Draw(frame).rounded_rectangle([0, 0, frame.width - 1, frame.height - 1], radius=22, fill="#1F2937")
    mask = Image.new("L", (w, h), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=18, fill=255)
    frame.paste(im, (b, b), mask); frame.save(out)
    return out, frame.height / frame.width


def add_desktop(slide, name, x, y, w):
    path, ratio = desktop_png(name)
    slide.shapes.add_picture(str(path), E(x), E(y), E(w), E(w * ratio))
    return w * ratio


def cover_hero():
    """Desktop dashboard with the owner's phone dashboard in front of it."""
    out = FRAMES / "fd-cover-hero.png"
    W, H = 1300, 1000
    c = Image.new("RGB", (W, H), "#" + DARK)
    d = Image.open(SCREENS / "d-dashboard.png").convert("RGB").resize((1180, 738), Image.LANCZOS)
    m = Image.new("L", d.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, d.width - 1, d.height - 1], radius=20, fill=255)
    ImageDraw.Draw(c).rounded_rectangle([114, 64, 114 + 1192, 64 + 750], radius=26, fill="#243049")
    c.paste(d, (120, 70), m)
    p = Image.open(SCREENS / "m-dashboard.png").convert("RGB")
    ph = 760; pw = int(p.width * ph / p.height); p = p.resize((pw, ph), Image.LANCZOS)
    bez = 14
    ImageDraw.Draw(c).rounded_rectangle([0, H - ph - 2 * bez - 10, pw + 2 * bez, H - 10], radius=52, fill="#05070D")
    pm = Image.new("L", (pw, ph), 0); ImageDraw.Draw(pm).rounded_rectangle([0, 0, pw - 1, ph - 1], radius=40, fill=255)
    c.paste(p, (bez, H - ph - bez - 10), pm)
    c.save(out)
    return out


def bullets(slide, x, y, w, h, items, px=28, color="374151", mark="•  ", line=1.3, gap=14):
    return text(slide, x, y, w, h, [[T(mark, px, TEAL, True), T(it, px, color)] for it in items], line=line, gap=gap)


def table(slide, x, y, w, rows, widths, row_h, size=15, dark=True, accent_col=None, head_fill=None):
    tbl = slide.shapes.add_table(len(rows), len(widths), E(x), E(y), E(w), E(len(rows) * row_h)).table
    for i, cw in enumerate(widths):
        tbl.columns[i].width = E(cw)
    for r, vals in enumerate(rows):
        tbl.rows[r].height = E(row_h)
        for c, val in enumerate(vals):
            cell = tbl.cell(r, c); cell.fill.solid()
            if dark:
                fill = head_fill or CARD_D if r == 0 else (DARK if r % 2 else "0E1424")
                color = MINT if (r > 0 and c == accent_col) else "EEF2F7"
            else:
                fill = "E3EDE8" if r == 0 else (CARD_L if r % 2 else "F1EEE4")
                color = TEAL if (r > 0 and c == accent_col) else INK
            cell.fill.fore_color.rgb = RGBColor.from_string(fill)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = E(22); cell.margin_right = E(22)
            tf = cell.text_frame; tf.paragraphs[0].text = ""
            run = tf.paragraphs[0].add_run(); run.text = val
            run.font.name = TAHOMA; run.font.size = Pt(size); run.font.bold = (r == 0)
            run.font.color.rgb = RGBColor.from_string(color)
    return tbl


# ---------------- 1. Cover ----------------
s = new_slide(DARK)
text(s, 128, 196, 900, 34, T("IT 428 · CAPSTONE PROJECT · FINAL DEFENSE", 24, MINT, True, spc=300))
text(s, 128, 246, 860, 420, T("Revenue Collection and Monitoring System with AI-Integrated Logbook Scanning", 64, "EEF2F7", True, TREB), line=1.05)
text(s, 128, 690, 860, 60, T("for NeoFit Fitness Gym", 44, MINT, True, TREB))
s.shapes.add_picture(str(cover_hero()), E(1020), E(170), E(780), E(600))
team = [("J.M. Reños", "Project Manager"), ("L.M. Sugala", "Systems Analyst"), ("R. Portes", "Lead Developer"),
        ("E. Cabudbud Jr.", "Database & QA"), ("C.V. Sente", "UI/UX Designer"), ("R. Lanaza", "Documentation")]
cw = (1664 - 5 * 24) / 6
for i, (n, r) in enumerate(team):
    x = 128 + i * (cw + 24)
    rect(s, x, 914, cw, 2, MINT if i == 2 else "243049")
    text(s, x, 930, cw, 32, T(n, 24, "EEF2F7", True))
    text(s, x, 964, cw, 32, T(r, 22, "7C879B"))

# ---------------- 2. Problem ----------------
s = new_slide(LIGHT)
header(s, "The problem", "NeoFit's revenue lives in a paper logbook")
s.shapes.add_picture(str(PRES / "screens" / "logbook-page.png"), E(128), E(270), E(560), E(684))
probs = [("clock-orange", "Revenue is added up by hand, page by page"),
         ("warning-orange", "Wrong amounts and double entries slip into the totals"),
         ("book-orange", "Paper records are hard to search and easy to lose"),
         ("lightning-orange", "Typing every line into a system is slow and tiring")]
pw, ph = (1792 - 756 - 24) / 2, 250
for i, (icon, t) in enumerate(probs):
    x = 756 + (i % 2) * (pw + 24); y = 284 + (i // 2) * (ph + 24)
    rect(s, x, y, pw, ph, CARD_L, "DDD7C8", 20)
    s.shapes.add_picture(str(ICONS / f"{icon}.png"), E(x + 36), E(y + 36), E(52), E(52))
    text(s, x + 36, y + 108, pw - 72, 130, T(t, 32, INK, True, TREB), line=1.2)
rect(s, 756, 836, 1036, 110, "E8F4EF", None, 16)
text(s, 790, 836, 980, 110, T("Our answer: keep the logbook, and let AI read the page.", 32, TEAL, True, TREB), anchor=MSO_ANCHOR.MIDDLE)
footer(s, 2)

# ---------------- 3. Objectives ----------------
s = new_slide(LIGHT)
header(s, "Objectives", "What the project set out to do")
text(s, 128, 252, 1664, 50, T("Turn NeoFit's handwritten logbook into accurate, searchable revenue records and analytics.", 30, MUTED))
objs = [("Read the logbook", "Names and amounts from a photo, online and offline"),
        ("Check every amount", "Against NeoFit's rates; staff review before saving"),
        ("Work offline", "Pages wait on the phone and sync by themselves"),
        ("Show the revenue", "Daily, weekly, monthly, yearly, with reports"),
        ("Manage the gym", "Members and rates in one desktop app"),
        ("Serve the members", "Own plan, payments, receipts and renewal reminders"),
        ("Protect the records", "Each role sees only what it needs")]
ow, oh = (1664 - 3 * 24) / 4, 300
for i, (h, d) in enumerate(objs):
    col, row = (i % 4, i // 4)
    x = 128 + col * (ow + 24); y = 330 + row * (oh + 24)
    rect(s, x, y, ow, oh, CARD_L, "DDD7C8", 20)
    text(s, x + 30, y + 26, 80, 60, T(f"{i + 1:02d}", 40, TEAL, True, TREB))
    text(s, x + 30, y + 96, ow - 60, 50, T(h, 30, INK, True, TREB))
    text(s, x + 30, y + 150, ow - 60, 130, T(d, 25, MUTED), line=1.3)
x = 128 + 3 * (ow + 24); y = 330 + oh + 24
rect(s, x, y, ow, oh, "E8F4EF", None, 20)
text(s, x + 30, y, ow - 60, oh, T("All seven are built and running in the system shown today.", 28, TEAL, True, TREB), anchor=MSO_ANCHOR.MIDDLE, line=1.25)
footer(s, 3)

# ---------------- 4. Architecture ----------------
s = new_slide(DARK)
header(s, "System architecture", "Two apps, one shared cloud record", dark=True)
cols = [("Android app", "Staff · owner · members",
         ["Scan, review and save pages", "Offline queue on the phone", "Owner dashboard and history", "Member home, payments, receipts"]),
        ("Supabase cloud", "The shared record",
         ["PostgreSQL database", "Sign-in and row-level security", "Edge Functions", "Photo storage"]),
        ("Windows desktop app", "Administrator at the front desk",
         ["Members, rates, logbook, revenue", "Local API on this PC only", "SQLite database, works offline", "Word revenue report"])]
bw, bh = 470, 470
xs = [128, 128 + bw + 127, 128 + 2 * (bw + 127)]
for i, ((h, sub, items), x) in enumerate(zip(cols, xs)):
    mid = i == 1
    rect(s, x, 272, bw, bh, "0F3B31" if mid else CARD_D, MINT if mid else "243049", 20)
    text(s, x + 32, 300, bw - 64, 50, T(h, 36, MINT if mid else "EEF2F7", True, TREB))
    text(s, x + 32, 352, bw - 64, 40, T(sub, 24, "A9B4C8"))
    text(s, x + 32, 412, bw - 64, 320, [[T("•  " + it, 25, "D6E0EE")] for it in items], line=1.3, gap=14)
for x in (xs[0] + bw + 18, xs[1] + bw + 18):
    rect(s, x, 474, 92, 34, MINT, shape=MSO_SHAPE.LEFT_RIGHT_ARROW)
ext = [("Gemini 2.5 Flash", "reads the page online"), ("Google ML Kit", "reads it offline on the phone"),
       ("Expo Push", "renewal reminders"), ("EAS · GitHub Releases", "automatic updates")]
ew = (1664 - 3 * 24) / 4
for i, (h, d) in enumerate(ext):
    x = 128 + i * (ew + 24)
    rect(s, x, 778, ew, 160, CARD_D, "243049", 16)
    text(s, x + 26, 804, ew - 52, 40, T(h, 27, "EEF2F7", True, TREB))
    text(s, x + 26, 852, ew - 52, 70, T(d, 23, "A9B4C8"), line=1.25)
footer(s, 4, dark=True)


# ---------------- 5-7. Phone screens ----------------
def phones_slide(n, eyebrow, title, items, w=290):
    s = new_slide(LIGHT)
    header(s, eyebrow, title)
    gap = (1664 - len(items) * w) / (len(items) - 1)
    for i, (name, cap) in enumerate(items):
        x = 128 + i * (w + gap)
        h = add_phone(s, name, x, 262, w)
        text(s, x - 30, 262 + h + 12, w + 60, 40, T(cap, 25, INK, True), align=PP_ALIGN.CENTER)
    footer(s, n, FOOT_SYS)


phones_slide(5, "Mobile app · Staff", "Scan a logbook page", [
    ("m-login", "1 · Sign in"), ("m-camera", "2 · Capture"), ("m-review", "3 · Review"),
    ("m-success", "4 · Saved"), ("m-staffhistory", "5 · My uploads")])
phones_slide(6, "Mobile app · Front desk and owner", "Members, revenue and staff", [
    ("m-members", "Members"), ("m-addmember", "Add a member"), ("m-dashboard", "Owner dashboard"),
    ("m-ownerhistory", "Revenue history"), ("m-staffmgmt", "Staff accounts")])
phones_slide(7, "Mobile app · Members", "Members see their own membership", [
    ("m-member-home", "My membership"), ("m-member-notifications", "Notifications"),
    ("m-member-payments", "Payments"), ("m-member-receipt", "Receipt"), ("m-member-rates", "Rates")])

# ---------------- 8. Desktop: dashboard and members ----------------
s = new_slide(LIGHT)
header(s, "Desktop app · Administrator", "Dashboard and members")
dw = (1664 - 40) / 2
for i, (name, cap) in enumerate((("d-dashboard", "Dashboard: members, today's logbook and revenue, expiry alerts"),
                                 ("d-members", "Members: search, filter, add, renew, invite; every payment gets a receipt"))):
    x = 128 + i * (dw + 40)
    h = add_desktop(s, name, x, 280, dw)
    text(s, x, 280 + h + 22, dw, 90, T(cap, 26, INK, True), line=1.25)
footer(s, 8, FOOT_SYS)

# ---------------- 9. Desktop: revenue, logbook, rates, staff ----------------
s = new_slide(LIGHT)
header(s, "Desktop app · Administrator", "Revenue, logbook, rates and staff")
items = [("d-revenue", "Revenue", "Daily chart, totals by source and plan, Word report"),
         ("d-logbook", "Logbook", "Phone scans arrive by date; add, edit or delete"),
         ("d-rates", "Rates", "NeoFit's price list; every check uses it"),
         ("d-staff", "Staff", "Add staff accounts and disable them")]
iw = 500; cell_w = (1664 - 40) / 2
for i, (name, h1, d) in enumerate(items):
    x = 128 + (i % 2) * (cell_w + 40); y = 262 + (i // 2) * 360
    h = add_desktop(s, name, x, y, iw)
    text(s, x + iw + 28, y + 30, cell_w - iw - 28, 50, T(h1, 32, INK, True, TREB))
    text(s, x + iw + 28, y + 88, cell_w - iw - 28, 200, T(d, 25, MUTED), line=1.3)
footer(s, 9, FOOT_SYS)

# ---------------- 10. Security and reliability ----------------
s = new_slide(LIGHT)
header(s, "Security and reliability", "Records stay safe and correct")
feats = [("lock-teal", "Role-based access", "Staff scan and serve members; only the owner sees revenue; database rules enforce it"),
         ("users-teal", "Invite-only members", "No public sign-up; a member sees only their own records"),
         ("cloud-teal", "No lost pages", "Without internet, confirmed pages wait on the phone and sync later"),
         ("chart-teal", "Each payment counted once", "Logbook scans and desk payments are matched, never added twice"),
         ("clock-teal", "One owner account", "The desktop signs in with the owner's phone account, even offline"),
         ("lightning-teal", "Updates by themselves", "Phone updates over the air; the desktop installs new versions")]
fw = (1664 - 48) / 3
for i, (icon, h, d) in enumerate(feats):
    x = 128 + (i % 3) * (fw + 24); y = 272 + (i // 3) * (330 + 24)
    rect(s, x, y, fw, 330, CARD_L, "DDD7C8", 20)
    s.shapes.add_picture(str(ICONS / f"{icon}.png"), E(x + 32), E(y + 32), E(48), E(48))
    text(s, x + 32, y + 100, fw - 64, 50, T(h, 32, INK, True, TREB))
    text(s, x + 32, y + 156, fw - 64, 160, T(d, 25, MUTED), line=1.3)
footer(s, 10)

# ---------------- 11. Testing and results ----------------
s = new_slide(DARK)
header(s, "Testing", "How we tested the system", dark=True)
stats = [(str(TEST_CASES), "test cases in the STD", "FR-01 to FR-14, with steps and expected results"),
         (str(AUTOMATED_TESTS), "automated tests pass", "Shared rules, desktop, phone and cloud functions"),
         (f"{ATTACKS_BLOCKED} / 0", "attacks blocked / got through", "Desktop API, cloud rules, Edge Functions")]
for i, (big, h, d) in enumerate(stats):
    y = 262 + i * 236
    rect(s, 128, y, 640, 212, CARD_D, "243049", 20)
    text(s, 164, y + 22, 580, 80, T(big, 64, MINT, True, TREB))
    text(s, 164, y + 106, 580, 40, T(h, 28, "EEF2F7", True))
    text(s, 164, y + 148, 580, 50, T(d, 22, "A9B4C8"))
text(s, 816, 262, 976, 40, T("OCR accuracy on real NeoFit pages (30+ pages)", 28, "EEF2F7", True, TREB))
table(s, 816, 318, 976, [("Measure", "Target", "Result"),
                         ("Amounts read, online", "≥ 95%", ""),
                         ("Names read, online", "≥ 90%", ""),
                         ("Amounts read, offline", "≥ 75%", ""),
                         ("Invented amounts", "0", ""),
                         ("Wrong amounts flagged", "≥ 90%", ""),
                         ("Corrections per page", "≤ 2", "")],
      [476, 230, 270], 74, size=15, accent_col=2)
text(s, 816, 862, 976, 80, T("Results are recorded when the accuracy test and user acceptance testing are run with NeoFit.", 22, "A9B4C8"), line=1.3)
footer(s, 11, dark=True)

# ---------------- 12. Technology ----------------
s = new_slide(LIGHT)
header(s, "Technology", "Technology stack")
table(s, 128, 280, 1664, [("Part", "Technology"),
                          ("Mobile app (staff, owner, members)", "React Native (Expo), TypeScript · Android"),
                          ("Desktop app", "Electron, React, Vite · local Express API · SQLite"),
                          ("Cloud database and sign-in", "Supabase: PostgreSQL, Auth, Row-Level Security, Edge Functions"),
                          ("Reading the logbook", "Google Gemini 2.5 Flash (online) · Google ML Kit (offline)"),
                          ("Reminders and updates", "Expo Push · Expo EAS over-the-air · GitHub Releases"),
                          ("Testing", "Vitest automated tests · attack and load test scripts")],
      [620, 1044], 86, size=16, dark=False, accent_col=None)
text(s, 128, 900, 1664, 50, T("Free service tiers: no new hardware, no monthly cost for NeoFit.", 28, MUTED))
footer(s, 12)

# ---------------- 13. Live demonstration ----------------
s = new_slide(DARK)
header(s, "System demonstration", "Live demo: one day at NeoFit", dark=True)
steps = [("Phone · Staff", "Scan today's logbook page", "AI reads it; a wrong amount is flagged"),
         ("Phone · Staff", "Review and save", "Fix the flagged row, confirm the page"),
         ("Phone · Offline", "Scan with no internet", "The page waits, then syncs by itself"),
         ("Phone · Owner", "Check the revenue", "Today's total and the scan by staff"),
         ("Desktop · Admin", "Renew a member", "Logbook, revenue and a new receipt"),
         ("Phone · Member", "See the renewal", "New end date, payment and receipt")]
sw, sh_ = (1664 - 2 * 24) / 3, 300
for i, (where, h, d) in enumerate(steps):
    x = 128 + (i % 3) * (sw + 24); y = 272 + (i // 3) * (sh_ + 24)
    rect(s, x, y, sw, sh_, CARD_D, "243049", 20)
    text(s, x + 32, y + 28, 90, 60, T(f"{i + 1}", 52, MINT, True, TREB))
    text(s, x + 110, y + 44, sw - 140, 34, T(where.upper(), 20, "7C879B", True, spc=200))
    text(s, x + 32, y + 120, sw - 64, 50, T(h, 32, "EEF2F7", True, TREB))
    text(s, x + 32, y + 180, sw - 64, 100, T(d, 25, "A9B4C8"), line=1.3)
text(s, 128, 940, 1664, 40, T("Test accounts and sample data · a screen recording is ready as a backup", 24, MINT))
footer(s, 13, dark=True)

# ---------------- 14. Conclusion ----------------
s = new_slide(LIGHT)
header(s, "Conclusion", "Conclusion and recommendations")
cols = [("Conclusion", TEAL, ["NeoFit keeps its paper logbook", "One photo replaces tallying and encoding",
                             "Every amount is checked against the rates", "The owner sees the revenue at once",
                             "Members are reminded before plans end"]),
        ("Limitations", ORANGE, ["Needs readable handwriting and good light", "Offline reading is less accurate",
                                "5 online AI scans per day (free quota)", "One branch; Android phones only",
                                "No online payment"]),
        ("Recommendations", TEAL, ["Train on more NeoFit pages for accuracy", "Add online payment, such as GCash",
                                  "Support more branches", "Add attendance and check-ins",
                                  "Offer the app on iPhone"])]
cw = (1664 - 2 * 28) / 3
for i, (h, color, items) in enumerate(cols):
    x = 128 + i * (cw + 28)
    rect(s, x, 272, cw, 680, CARD_L, "DDD7C8", 20)
    rect(s, x + 14, 272, cw - 28, 8, color)
    text(s, x + 36, 310, cw - 72, 54, T(h, 36, INK, True, TREB))
    text(s, x + 36, 384, cw - 72, 550, [[T("•  " + it, 26, "374151")] for it in items], line=1.3, gap=18)
footer(s, 14)

# ---------------- 15. Closing ----------------
s = new_slide(DARK)
text(s, 128, 300, 1664, 190, T("Salamat!", 160, MINT, True, TREB), align=PP_ALIGN.CENTER, line=1.0)
text(s, 128, 520, 1664, 80, T("We welcome your questions.", 56, "EEF2F7", True, TREB), align=PP_ALIGN.CENTER)
text(s, 128, 640, 1664, 50, T(TITLE, 26, "A9B4C8"), align=PP_ALIGN.CENTER)
text(s, 128, 992, 1664, 30, T("Reños · Sugala · Portes · Cabudbud · Sente · Lanaza", 24, "7C879B"), align=PP_ALIGN.CENTER)

prs.core_properties.title = TITLE + " · Final defense"
prs.core_properties.author = "Capstone Team"
prs.save(OUT)
print("saved", OUT)
