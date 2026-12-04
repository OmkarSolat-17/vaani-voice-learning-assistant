"""Build the pitch deck: docs/VaaNi_pitch.pptx

Usage:  pip install python-pptx   then   python3 scripts/make_slides.py

Accessible by design: every slide has a real title (screen readers list
slides by it), text is at least 18 pt (24 pt for body text), colours match
the app's dark theme with high contrast, pictures have alt text, and the
speaker notes hold the words to say. Numbers come from docs/PITCH.md; update
both together.
"""

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Inches, Pt

OUT = "docs/VaaNi_pitch.pptx"

BG = RGBColor(0x09, 0x0D, 0x2A)
CARD = RGBColor(0x13, 0x1A, 0x45)
LINE = RGBColor(0x2C, 0x36, 0x75)
INK = RGBColor(0xEE, 0xF1, 0xFF)
MUTED = RGBColor(0xB8, 0xC0, 0xE6)
ACCENT = RGBColor(0x2D, 0xD4, 0xBF)
SKY = RGBColor(0x38, 0xBD, 0xF8)
SAFFRON = RGBColor(0xFB, 0xBF, 0x24)
FONT = "Arial"
INDIC = "Nirmala UI"  # Windows font with Devanagari and Gujarati

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
TITLE_ONLY = prs.slide_layouts[5]
W = prs.slide_width


def alt(shape, text):
    """Alt text read by screen readers."""
    shape._element.xpath("./*[1]/p:cNvPr")[0].set("descr", text)


def decorative(shape):
    alt(shape, "")


def is_indic(s):
    return any("\u0900" <= ch <= "\u0aff" for ch in s)


def style_run(run, size, color=INK, bold=False, italic=False):
    f = run.font
    f.size = Pt(size)
    f.bold = bold
    f.italic = italic
    f.color.rgb = color
    f.name = INDIC if is_indic(run.text) else FONT


def new_slide(eyebrow, title, notes):
    s = prs.slides.add_slide(TITLE_ONLY)
    bg = s.background.fill
    bg.solid()
    bg.fore_color.rgb = BG
    # A soft teal glow in the corner, like the app.
    glow = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(11.4), Inches(-1.9), Inches(3.4), Inches(3.4))
    glow.fill.solid()
    glow.fill.fore_color.rgb = RGBColor(0x0E, 0x23, 0x45)
    glow.line.fill.background()
    decorative(glow)
    s.shapes._spTree.remove(glow._element)
    s.shapes._spTree.insert(2, glow._element)

    t = s.shapes.title
    t.left, t.top, t.width, t.height = Inches(0.7), Inches(0.75), Inches(11.9), Inches(1.0)
    tf = t.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.TOP
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    r = p.add_run()
    r.text = title
    style_run(r, 38, INK, bold=True)

    if eyebrow:
        e = s.shapes.add_textbox(Inches(0.7), Inches(0.35), Inches(11), Inches(0.45))
        r = e.text_frame.paragraphs[0].add_run()
        r.text = eyebrow.upper()
        style_run(r, 16, SAFFRON, bold=True)
    s.notes_slide.notes_text_frame.text = notes
    return s


def text(slide, x, y, w, h, paras, size=24, color=INK, anchor=MSO_ANCHOR.TOP, align=PP_ALIGN.LEFT, space=8):
    """paras: list of strings or lists of (text, {bold, color, italic, size}) runs."""
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(space)
        runs = [(para, {})] if isinstance(para, str) else para
        for t, o in runs:
            r = p.add_run()
            r.text = t
            style_run(r, o.get("size", size), o.get("color", color), o.get("bold", False), o.get("italic", False))
    return box


def bullets(slide, x, y, w, h, items, size=24, mark="•", mark_color=ACCENT):
    paras = []
    for it in items:
        runs = [(f"{mark}  ", {"color": mark_color, "bold": True})]
        runs += [(it, {})] if isinstance(it, str) else it
        paras.append(runs)
    return text(slide, x, y, w, h, paras, size=size, space=12)


def card(slide, x, y, w, h, edge=ACCENT):
    c = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    c.adjustments[0] = 0.08
    c.fill.solid()
    c.fill.fore_color.rgb = CARD
    c.line.color.rgb = edge
    c.line.width = Pt(1.5)
    decorative(c)
    return c


def footer(slide, s):
    text(slide, 0.7, 6.85, 11.9, 0.45, [s], size=16, color=MUTED)


# 1. Title -------------------------------------------------------------------
s = new_slide(
    "VaaNi  ·  वाणी  ·  વાણી",
    "Learn by listening. Understand by speaking.",
    "Hello. We are Krishna and Omkar, and this is VaaNi, a tutor for students who learn by listening. "
    "It teaches maths, science and AI to visually impaired students in Classes 8 to 10, in English, Hindi and Gujarati, "
    "on a cheap phone, with a screen reader, and offline.",
)
text(s, 0.7, 2.2, 11.5, 1.6, [
    "A voice-first maths, science and AI tutor for visually impaired students in Classes 8 to 10.",
], size=28, color=INK)
text(s, 0.7, 3.65, 11.5, 0.8, [[("English  ·  ", {}), ("हिंदी", {}), ("  ·  ", {}), ("ગુજરાતી", {})]], size=28, color=ACCENT)
bullets(s, 0.7, 4.5, 11.5, 1.8, [
    "Works on a cheap phone, with a screen reader, and offline",
    "Free to run: lessons, grading and graphs work on the phone",
], size=24)
footer(s, "Krishna Kumar Maurya  ·  Omkar Solat")

# 2. Meet Asha --------------------------------------------------------------
s = new_slide(
    "The student",
    "Meet Asha",
    "Meet Asha. She is in Class 9 at a Gujarati-medium school, and she is blind. "
    "Her class learns linear equations from a graph on the blackboard. She can't see the graph, the textbook or her own working, "
    "and at home nobody can explain maths in Gujarati. Asha is made up, put together from what teachers of blind students describe. "
    "Her problem is real: at least 210,000 children in India have severe visual impairment or blindness, and very few blind students continue maths and science after Class 7.",
)
text(s, 0.7, 2.0, 6.6, 3.6, [
    "Class 9, Gujarati-medium school. Blind.",
    "Her class learns linear equations from a graph on the blackboard. She can't see the graph, the textbook or her own working.",
    "At home, nobody can explain maths in Gujarati.",
    [("Asha is made up, from what teachers of blind students describe. She is not a tester.", {"italic": True, "color": MUTED, "size": 20})],
], size=24, space=14)
card(s, 7.8, 2.0, 4.85, 2.05, SAFFRON)
text(s, 8.05, 2.15, 4.4, 1.8, [
    [("210,000+", {"size": 44, "bold": True, "color": SAFFRON})],
    "children in India with severe visual impairment or blindness",
], size=20)
card(s, 7.8, 4.25, 4.85, 2.05, SAFFRON)
text(s, 8.05, 4.4, 4.4, 1.8, [
    [("Very few", {"size": 44, "bold": True, "color": SAFFRON})],
    "blind students continue maths and science after Class 7",
], size=20)
footer(s, "Sources: Indian Journal of Ophthalmology, 2022; Vision Empower. Links in docs/PITCH.md.")

# 3. Why maths shuts her out -------------------------------------------------
s = new_slide(
    "The problem",
    "Why maths shuts her out",
    "Maths is taught through three things a blind student can't use: graphs drawn on the board, symbols and working written on paper, "
    "and, for Asha, help that mostly comes in English. And most learning apps assume the student can see the screen.",
)
cols = [
    ("Graphs", "Drawn on the blackboard and in the textbook. Usually where blind students drop maths."),
    ("Written working", "Without pen and paper, a mistake shows up only in the final answer."),
    ("Language", "A Gujarati-medium student gets most help in English, if at all."),
]
for i, (h, b) in enumerate(cols):
    x = 0.7 + i * 4.1
    card(s, x, 2.1, 3.8, 3.3)
    text(s, x + 0.25, 2.3, 3.3, 3.0, [[(h, {"bold": True, "color": ACCENT, "size": 28})], b], size=22, space=14)
text(s, 0.7, 5.75, 11.9, 0.8, [[("And most learning apps assume the student can see the screen.", {"bold": True})]], size=26)

# 4. Three moments ------------------------------------------------------------
s = new_slide(
    "Live demo, about 3 minutes",
    "Three moments with VaaNi",
    "Now, three moments with VaaNi. Press Play all three moments on the demo page and stay quiet; the demo has its own narrator. "
    "Moment 1, Asha hears a graph. Moment 2, she solves an equation out loud and VaaNi catches her slip. Moment 3, she switches to Gujarati. "
    "If there is no time for the whole demo, play Moment 2 only. See docs/DEMO_SCRIPT.md for timings and the backup plan.",
)
moments = [
    ("1", "She hears a graph", "y = 2x + 1 as a tone rising from her left ear to her right"),
    ("2", "She solves out loud", "VaaNi catches her slip at the step it happens"),
    ("3", "She switches to Gujarati", "The same lesson continues in her own language"),
]
for i, (n, h, b) in enumerate(moments):
    x = 0.7 + i * 4.1
    card(s, x, 2.1, 3.8, 3.6)
    text(s, x + 0.25, 2.25, 3.3, 3.4, [
        [(n, {"size": 54, "bold": True, "color": SAFFRON})],
        [(h, {"bold": True, "size": 26})],
        b,
    ], size=22, space=10)
footer(s, "On the site: /demo. Every VaaNi line comes from the real engines students use, not a recording.")

# 5. Audio Graphs ---------------------------------------------------------
s = new_slide(
    "Moment 1",
    "Audio Graphs: she hears a graph",
    "In Moment 1, Asha says: plot y equals 2 x plus 1. VaaNi plays the line as a tone that moves from her left ear to her right; higher on the graph sounds higher. "
    "A knock marks where it crosses the y axis, at 1, and a chime where it crosses the x axis, at minus one half. She can walk along the line with the arrow keys, "
    "compare two lines to hear where they meet, and download a tactile copy with braille labels for swell paper or an embosser.",
)
# The diagram: axes, the line y = 2x + 1, and where it meets the axes.
ox, oy, unit = 3.35, 4.45, 0.62  # origin (in) and inches per unit
g = []
xa = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(0.9), Inches(oy), Inches(5.9), Inches(oy))
ya = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(ox), Inches(2.0), Inches(ox), Inches(6.5))
for a in (xa, ya):
    a.line.color.rgb = MUTED
    a.line.width = Pt(2)
    decorative(a)
x0, x1 = -1.9, 1.6
ln = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(ox + x0 * unit), Inches(oy - (2 * x0 + 1) * unit),
                            Inches(ox + x1 * unit), Inches(oy - (2 * x1 + 1) * unit))
ln.line.color.rgb = ACCENT
ln.line.width = Pt(5)
alt(ln, "The line y = 2x + 1, rising from bottom left to top right. It crosses the y axis at 1 and the x axis at minus one half.")
for (px, py, col, label, lx, ly) in ((0, 1, SAFFRON, "knock: y axis at 1", ox + 0.25, oy - unit - 0.45),
                                      (-0.5, 0, SKY, "chime: x axis at −½", ox - 3.0, oy + 0.15)):
    d = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(ox + px * unit - 0.13), Inches(oy - py * unit - 0.13), Inches(0.26), Inches(0.26))
    d.fill.solid()
    d.fill.fore_color.rgb = col
    d.line.fill.background()
    decorative(d)
    text(s, lx, ly, 2.6, 0.45, [[(label, {"color": col, "bold": True})]], size=18)
text(s, 0.75, 6.55, 2.2, 0.4, [[("◀ left ear", {"color": MUTED})]], size=18)
text(s, 4.4, 6.55, 1.9, 0.4, [[("right ear ▶", {"color": MUTED})]], size=18, align=PP_ALIGN.RIGHT)
bullets(s, 6.6, 2.0, 6.1, 4.6, [
    "Left to right is stereo; higher on the graph sounds higher",
    "A knock at the y axis, a chime at the x axis, a buzz below it",
    "Asks: where does it meet the axes? Walks the line with arrow keys",
    "Two lines: hear where they meet. Curves too",
    "Download a tactile copy with braille labels",
], size=24)

# 6. Solve with me ------------------------------------------------------------
s = new_slide(
    "Moment 2",
    "Solve with me: she solves out loud",
    "In Moment 2, Asha solves 2 x plus 5 equals 13 out loud. She says 2 x equals 18. VaaNi doesn't just say wrong: it says she moved 5 to the other side but kept its sign. "
    "She fixes it, divides by 2, gets x equals 4, and VaaNi checks the answer by putting 4 back in. VaaNi recognises 22 common mistakes at the step they happen. "
    "The checking is done by rules on the phone, not by the AI, so it works offline and costs nothing.",
)
chat = [
    ("Asha", "Solve 2x + 5 = 13."),
    ("Asha", "2x = 18."),
    ("VaaNi", "You moved 5 but kept its sign."),
    ("Asha", "Subtract 5 from both sides."),
    ("VaaNi", "2x equals 8."),
    ("Asha", "Divide both sides by 2."),
    ("VaaNi", "x equals 4. Check: 13 and 13. Right!"),
]
y = 1.95
for who, line in chat:
    v = who == "VaaNi"
    x = 1.35 if v else 0.7
    card(s, x, y, 5.6, 0.56, ACCENT if v else LINE)
    text(s, x + 0.15, y + 0.03, 5.35, 0.5, [[(f"{who}:  ", {"bold": True, "color": ACCENT if v else SAFFRON}), (line, {})]],
         size=18, anchor=MSO_ANCHOR.MIDDLE, space=0)
    y += 0.66
bullets(s, 7.4, 2.0, 5.3, 4.6, [
    [("22 common mistakes", {"bold": True}), (" caught at the step they happen", {})],
    "Names the slip, not just “wrong”",
    "Hint, undo and “read my working” at any time",
    "Checked by rules on the phone, not by AI: offline and free",
], size=24)

# 7. Gujarati ------------------------------------------------------------------
s = new_slide(
    "Moment 3",
    "Her own language",
    "In Moment 3, Asha says ગુજરાતીમાં સમજાવો, explain in Gujarati. The same lesson continues in Gujarati. She says સરળ રીતે કહો, say it simply, and then ઉદાહરણ આપો, give an example. "
    "Every lesson can be explained in Hindi and Gujarati, and three lessons can be done completely in Gujarati, with questions and feedback too. "
    "Answers are always graded against the English key. The Hindi and Gujarati are drafts waiting for a native speaker's review.",
)
lines = [
    ("Asha", "ગુજરાતીમાં સમજાવો", "explain in Gujarati"),
    ("VaaNi", "રેખા y અક્ષને ત્યાં મળે જ્યાં x બરાબર 0…", "a line meets the y axis where x is 0…"),
    ("Asha", "સરળ રીતે કહો", "say it simply"),
    ("VaaNi", "y અક્ષનું બિંદુ શોધવા x ને શૂન્ય કરો.", "to find the y-axis point, make x zero"),
]
y = 1.95
for who, gu, en in lines:
    v = who == "VaaNi"
    x = 1.35 if v else 0.7
    card(s, x, y, 6.1, 1.0, ACCENT if v else LINE)
    text(s, x + 0.15, y + 0.05, 5.8, 0.95, [
        [(f"{who}:  ", {"bold": True, "color": ACCENT if v else SAFFRON}), (gu, {})],
        [(en, {"italic": True, "color": MUTED, "size": 16})],
    ], size=20, space=2)
    y += 1.12
bullets(s, 7.9, 2.0, 4.8, 4.6, [
    "Every lesson explained in Hindi and Gujarati",
    "One lesson fully in either, questions and feedback too",
    "Graded against the English key",
    "Drafts: native-speaker review pending",
], size=24)

# 8. More than three moments ---------------------------------------------------
s = new_slide(
    "Behind the demo",
    "Teaching, not just answers",
    "Behind the demo there is a full course: 20 lessons, 12 in maths from Class 8 to Class 10 trigonometry, 4 in science and 4 in AI. "
    "76 ideas, 314 questions, and about 157 minutes of spoken teaching. Mastery is tracked idea by idea, with daily revision, exam practice with extra time, "
    "a teacher view, a weekly report for parents in their language, and a missed-call practice line for basic keypad phones.",
)
tiles = [
    ("20", "lessons: 12 maths, 4 science, 4 AI"),
    ("76", "ideas, 314 questions"),
    ("157", "minutes of spoken teaching"),
    ("22", "common mistakes recognised"),
    ("3", "languages: English, हिंदी, ગુજરાતી"),
    ("₹0", "per student to run, on free tiers"),
]
for i, (n, b) in enumerate(tiles):
    x = 0.7 + (i % 3) * 4.1
    y = 1.95 + (i // 3) * 2.0
    card(s, x, y, 3.8, 1.8)
    text(s, x + 0.25, y + 0.1, 3.4, 1.65, [[(n, {"size": 40, "bold": True, "color": SAFFRON})], b], size=20, space=2)
text(s, 0.7, 6.05, 11.9, 0.8, [
    "Also: daily revision, exam practice with extra time, a teacher view, a weekly report for parents, and a practice line for keypad phones.",
], size=20, color=MUTED)

# 9. Built for the ear --------------------------------------------------------
s = new_slide(
    "Accessibility",
    "Built for the ear first",
    "Everything is built for the ear first. Repeat, simpler, where am I and go back work at any moment. "
    "When the microphone mishears, VaaNi reads the answer back instead of marking it wrong. A script checks every lesson line for words that don't work by ear, like look at the graph. "
    "Everything also works by keyboard and screen reader alone, and the code is checked automatically. It has not yet been tested by screen-reader users; that is the first thing our pilot will check.",
)
bullets(s, 0.7, 2.0, 6.0, 4.6, [
    "Say repeat, simpler, where am I or go back at any moment",
    "A misheard answer is read back, not marked wrong",
    "A script bans lines like “look at the graph”",
    "Slow phone (emulated): usable in about 7 s, then under 1 s",
], size=24)
bullets(s, 7.0, 2.0, 5.7, 4.6, [
    "Keyboard alone, and a screen-reader mode",
    "Built for NVDA, JAWS, VoiceOver, TalkBack",
    "0 accessibility violations in 138 automatic page scans",
    [("Not yet tested by screen-reader users", {"bold": True, "color": SAFFRON})],
], size=24)

# 10. Costs nothing ------------------------------------------------------------
s = new_slide(
    "How it runs",
    "Costs nothing to run",
    "Most of VaaNi runs on the phone itself, so it is free and works offline: lessons, grading, Audio Graphs, the step checker, the offline tutor and progress. "
    "Two things use a free AI tier and need the internet: answering any question and reading a photo of a textbook page. When the AI isn't available, VaaNi answers from the lesson and says so. "
    "Progress stays on the device; nothing is uploaded unless the student saves a file for their teacher.",
)
card(s, 0.7, 2.0, 5.85, 4.3)
text(s, 0.95, 2.15, 5.4, 4.1, [[("On the phone: free, offline", {"bold": True, "color": ACCENT, "size": 26})]], size=24)
bullets(s, 0.95, 2.85, 5.4, 3.4, ["Lessons and spoken teaching", "Grading and the step checker", "Audio Graphs", "Offline tutor and progress"], size=22)
card(s, 6.8, 2.0, 5.85, 4.3, SAFFRON)
text(s, 7.05, 2.15, 5.4, 4.1, [[("Free AI tier: needs internet", {"bold": True, "color": SAFFRON, "size": 26})]], size=24)
bullets(s, 7.05, 2.85, 5.4, 3.4, ["Ask any question (Gemini)", "Read a photo of a textbook page", "Falls back to the lesson when offline"], size=22, mark_color=SAFFRON)
footer(s, "Progress stays on the device. Nothing is uploaded unless the student saves a file for their teacher.")

# 11. Honest evidence -------------------------------------------------------
s = new_slide(
    "Evidence so far",
    "What we've tested, and what we haven't",
    "Here is what we have tested, and what we haven't. Every change is tested automatically: 2,455 unit tests, a 45-step walk-through by keyboard alone that includes a whole lesson in Gujarati, "
    "the demo and offline use, and an accessibility scan of every page. But no blind student has used VaaNi yet, no screen-reader user has tested it, "
    "no teacher has reviewed the lessons and no native speaker has checked the Hindi and Gujarati. Every lesson is labelled as a draft. We have a pilot kit ready.",
)
card(s, 0.7, 2.0, 5.85, 4.5)
text(s, 0.95, 2.15, 5.4, 0.6, [[("Tested automatically", {"bold": True, "color": ACCENT, "size": 26})]])
bullets(s, 0.95, 2.85, 5.4, 3.6, [
    "2,455 unit tests",
    "A 45-step keyboard walk-through, with a whole Gujarati lesson and offline use",
    "0 accessibility violations in 138 scans",
], size=22, mark="✓")
card(s, 6.8, 2.0, 5.85, 4.5, SAFFRON)
text(s, 7.05, 2.15, 5.4, 0.6, [[("Not yet", {"bold": True, "color": SAFFRON, "size": 26})]])
bullets(s, 7.05, 2.85, 5.4, 3.6, [
    "Blind students",
    "Screen-reader users",
    "A teacher's review (lessons say “draft”)",
    "Native speakers of Hindi and Gujarati",
], size=22, mark="○", mark_color=SAFFRON)
footer(s, "Ready for a pilot: consent forms in 3 languages, a letter for schools, an observation sheet (docs/PILOT.md).")

# 12. Next and try it ---------------------------------------------------------
s = new_slide(
    "Next",
    "Next, and try it yourself",
    "Next: sessions with 3 to 5 blind students at a school for the visually impaired, fixing what breaks and publishing what we changed; "
    "a maths teacher's review and native-speaker checks; every lesson fully in Hindi and Gujarati; and more Class 9 and 10 chapters. "
    "Please try it yourself: open the site and press the judges' demo, or the 3-step guide. Teachers can start at the For teachers page. Thank you.",
)
bullets(s, 0.7, 2.0, 6.6, 4.6, [
    "Sessions with 3 to 5 blind students at a school for the visually impaired",
    "A maths teacher's review; native-speaker checks",
    "Every lesson fully in Hindi and Gujarati",
    "More Class 9 and 10 chapters",
], size=24, mark="→")
card(s, 7.7, 2.0, 4.95, 4.3, ACCENT)
text(s, 7.95, 2.2, 4.5, 4.0, [
    [("Try it", {"bold": True, "color": ACCENT, "size": 30})],
    [("(your site address)", {"bold": True})],
    "/demo: Asha's 3 moments",
    "/guide: try it in 3 steps",
    "/teachers: for teachers",
    [("No account needed. Works offline.", {"color": MUTED, "size": 20})],
], size=22, space=10)
footer(s, "Krishna Kumar Maurya  ·  Omkar Solat")

prs.save(OUT)
print("saved", OUT, len(prs.slides), "slides")
