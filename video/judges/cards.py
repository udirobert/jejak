#!/usr/bin/env python3
"""Render all still artboards for the judge films + Instagram carousel.

Inputs (all existing captures, nothing regenerated):
  SHOTS/judge-*.png          1458x834 Ego screenshots of the /field prototype
  SHOTS/finished-trace.png   1280x800 app screenshot (brand stamp art)
  REPO/docs/evidence/burn-the-chat/lucy-yak-live-brief.json  recorded program
  video/jejak-vid/media/*.ttf fonts (DMSans, IBMPlexMono)

Outputs PNG into OUT (default /tmp/jejak-qa/judges-assets) — generated media,
not committed. Canvas 1440x810; live area y0..722, ink caption band y722..810.
"""
import json, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SHOTS = "/tmp/jejak-qa/shots"
OUT = os.environ.get("JUDGES_ASSETS", "/tmp/jejak-qa/judges-assets")
os.makedirs(OUT, exist_ok=True)

CREAM = "#f4ecdc"; INK = "#241d15"; RUST = "#b34429"; SAGE = "#6f7d5c"; RULE = "#c9bca3"
F_SANS = os.path.join(REPO, "video/jejak-vid/media/DMSans-Medium.ttf")
F_MONO = os.path.join(REPO, "video/jejak-vid/media/IBMPlexMono-Medium.ttf")
F_SERIF_I = "/System/Library/Fonts/Supplemental/Georgia Italic.ttf"
F_SERIF = "/System/Library/Fonts/Supplemental/Georgia.ttf"
F_SERIF_B = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"

def f(path, size): return ImageFont.truetype(path, size)
def canvas(band=True):
    im = Image.new("RGB", (1440, 810), CREAM)
    d = ImageDraw.Draw(im)
    if band: d.rectangle([0, 722, 1440, 810], fill=INK)
    return im, d
def save(im, name):
    im.save(os.path.join(OUT, name)); print("wrote", name)

def tag(d, x, y, txt, color=RUST, size=24):
    d.text((x, y), txt, font=f(F_MONO, size), fill=color)

def shot(name): return Image.open(os.path.join(SHOTS, name + ".png"))

stamp = Image.open("/tmp/jejak-qa/shots/finished-trace.png").crop((174, 112, 519, 522)).convert("RGB")

def stamp_art(h):
    w = round(stamp.width * h / stamp.height)
    s = stamp.resize((w, h), Image.LANCZOS)
    return s.rotate(-3, expand=True, resample=Image.BICUBIC, fillcolor=CREAM)

def paste_frame(im, crop, xy, border=6):
    d = ImageDraw.Draw(im)
    x, y = xy
    d.rectangle([x - border, y - border, x + crop.width + border, y + crop.height + border],
                fill="#efe6d2", outline=RULE)
    im.paste(crop, (x, y))

def proto_banner(d, right_note="UK listing snapshot · 17 Dec 2026"):
    d.rectangle([0, 0, 1440, 46], fill=RUST)
    d.text((28, 9), "PROTOTYPE · NOT LIVE", font=f(F_MONO, 26), fill=CREAM)
    t = f(F_MONO, 22)
    d.text((1440 - d.textlength(right_note, font=t) - 28, 12), right_note, font=t, fill=CREAM)

# ---------------------------------------------------------------- title card
im, d = canvas()
tag(d, 96, 88, "BURN THE CHAT  /  OPENUI")
d.text((92, 150), "Jejak", font=f(F_SERIF_I, 66), fill=INK)
title_font = f(F_SERIF_B, 115)
assert d.textbbox((92, 268), "£59 or £25?", font=title_font)[2] < 835
d.text((92, 268), "£59 or £25?", font=title_font, fill=INK)
d.text((96, 452), "How many wears?", font=f(F_SERIF_I, 62), fill=RUST)
d.text((96, 600), "jejak.base44.app", font=f(F_MONO, 34), fill=INK)
s = stamp_art(560)
im.paste(s, (900, 90))
d = ImageDraw.Draw(im)
d.line([860, 96, 860, 660], fill=RULE, width=2)
save(im, "title.png")

# ------------------------------------------------------------- OpenUI card
brief = json.load(open(os.path.join(REPO, "docs/evidence/burn-the-chat/lucy-yak-live-brief.json")))
root_line = brief["program"].splitlines()[0]
assert " ".join(root_line.split()) == 'root = FieldBrief(hero, route, money, challenge, evidence, handoff, "evidence")'
im, d = canvas()
tag(d, 96, 84, "RECORDED EXAMPLE · SEPARATE GENERATION")
d.text((92, 150), "OpenUI Lang", font=f(F_SERIF_I, 84), fill=INK)
# line-broken actual snippet
d.rectangle([92, 280, 1340, 520], fill="#efe6d2", outline=RULE)
d.text((124, 308), "root = FieldBrief(", font=f(F_MONO, 30), fill=INK)
d.text((168, 356), "hero, route, money, challenge,", font=f(F_MONO, 30), fill=INK)
d.text((168, 404), 'evidence, handoff, "evidence")', font=f(F_MONO, 30), fill=INK)
d.text((124, 468), "· the model writes the interface; Jejak checks the facts", font=f(F_MONO, 24), fill="#6b6153")
tag(d, 96, 560, "@LockGuess()  ·  Product facts -> checked interface", color=SAGE, size=26)
save(im, "openui.png")

# ------------------------------------------------------------- desk panels
def desk_bg(name, lines, note, alt=False):
    im, d = canvas()
    tag(d, 84, 96, "PRICE DESK · MY ESTIMATES · 17 DEC 2026")
    if alt:
        d.text((84, 158), "Alternative", font=f(F_MONO, 23), fill="#6b6153")
    y = 210
    for txt, font, col in lines:
        d.text((84, y), txt, font=font, fill=col)
        y += font.size + 44
    tag(d, 84, 610, note, color="#6b6153", size=22)
    d.line([806, 60, 806, 690], fill=RULE, width=2)
    save(im, name)

desk_bg("desk-bg-1.png", [
    ("£25", f(F_SERIF_B, 130), INK),
    ("/ 20 wears", f(F_SERIF_I, 52), INK),
    ("52 wears", f(F_SERIF_B, 84), RUST),
], "wears for the £63.95 pair to break even", alt=True)
desk_bg("desk-bg-2.png", [
    ("£63.95", f(F_SERIF_B, 110), INK),
    ("/ 60 wears", f(F_SERIF_I, 52), INK),
    ("= £1.07 per wear", f(F_SERIF_B, 68), RUST),
], "my estimates, compared before rounding")
desk_bg("desk-bg-3.png", [
    ("£25", f(F_SERIF_B, 110), INK),
    ("/ 40 wears", f(F_SERIF_I, 52), INK),
    ("103 wears", f(F_SERIF_B, 84), RUST),
], "wears for the £63.95 pair to break even", alt=True)

# ----------------------------------------------------------------- end card
im, d = canvas(band=False)
tag(d, 96, 96, "BURN THE CHAT · APPLICATION")
d.text((92, 190), "Jejak", font=f(F_SERIF_I, 72), fill=INK)
d.text((92, 300), "How many wears", font=f(F_SERIF_B, 64), fill=INK)
d.text((92, 380), "make it worth it?", font=f(F_SERIF_B, 64), fill=INK)
d.text((96, 500), "jejak.base44.app", font=f(F_MONO, 54), fill=RUST)
s = stamp_art(430)
im.paste(s, (960, 240))
save(im, "end.png")

# ------------------------------------------------------- prototype interlude
def interlude(name, body, left=None):
    im, d = canvas()
    proto_banner(d)
    if left:
        y = 150
        for txt, font, col in left:
            d.text((56, y), txt, font=font, fill=col)
            y += font.size + 34
    body(im)
    save(im, name)

# 55-59.5 brief: comparison panel + CTA under an editorial title
b = shot("judge-brief").crop((508, 317, 1300, 579))
bw = 1230; bh = round(b.height * bw / b.width)
def brief_body(im):
    d = ImageDraw.Draw(im)
    d.text((105, 105), "What if I compare real listings?", font=f(F_SERIF_I, 56), fill=INK)
    paste_frame(im, b.resize((bw, bh), Image.LANCZOS), (105, 235))
    tag(d, 105, 665, "MY ASSUMPTIONS    /    NO LIVE STOCK CHECK", color="#6b6153", size=24)
interlude("pb-brief.png", brief_body)
# 59.5-62.7 wrong size ticket dialog
w = shot("judge-wrong").crop((389, 139, 1069, 695))
interlude("pb-wrong.png", lambda im: paste_frame(im, w.resize((782, 640), Image.LANCZOS), (600, 50)),
          left=[("Wrong size", f(F_SERIF_B, 72), INK), ("£41 · UK 6", f(F_MONO, 44), RUST),
                ("different ticket,", f(F_SERIF_I, 30), INK), ("not my pair", f(F_SERIF_I, 30), INK)])
# 62.7-63.85 drag frames (each held 2 frames at 24fps -> 12fps input)
for i in range(1, 15):
    fr = shot(f"judge-drag-{i}").crop((389, 139, 1069, 695))
    interlude(f"pb-drag-{i:02d}.png", lambda im, fr=fr: paste_frame(im, fr.resize((782, 640), Image.LANCZOS), (600, 50)),
              left=[("Try another", f(F_SERIF_B, 60), INK), ("ticket", f(F_SERIF_B, 60), INK)])
# 63.85-65.7 green
g = shot("judge-green").crop((389, 139, 1069, 695))
interlude("pb-green.png", lambda im: paste_frame(im, g.resize((782, 640), Image.LANCZOS), (600, 50)),
          left=[("Green cord", f(F_SERIF_B, 66), INK), ("£54.95", f(F_SERIF_B, 64), RUST),
                ("delivered", f(F_SERIF_I, 34), INK), ("my size ·", f(F_MONO, 26), "#6b6153"),
                ("different fabric", f(F_MONO, 26), "#6b6153")])
# 65.7-67 applied
a = shot("judge-applied").crop((389, 139, 1069, 695))
interlude("pb-applied.png", lambda im: paste_frame(im, a.resize((782, 640), Image.LANCZOS), (600, 50)),
          left=[("NEW SCENARIO", f(F_MONO, 26), RUST), ("Alternative", f(F_SERIF_B, 56), INK),
                ("total updated", f(F_SERIF_B, 56), INK)])
# 67-69 price desk chart
dk = shot("judge-desk-final").crop((620, 255, 1285, 760))
interlude("pb-desk.png", lambda im: paste_frame(im, dk.resize((833, 632), Image.LANCZOS), (560, 55)),
          left=[("£54.95 ·", f(F_SERIF_B, 66), INK), ("20 wears", f(F_SERIF_B, 66), INK),
                ("NEW SCENARIO", f(F_MONO, 24), RUST), ("Black pair:", f(F_SERIF_I, 40), INK),
                ("24 wears", f(F_SERIF_B, 60), RUST), ("to break even", f(F_SERIF_I, 34), "#6b6153")])

# ----------------------------------------------------------- IG carousel
IG = os.path.join(OUT, "ig"); os.makedirs(IG, exist_ok=True)
strip = shot("judge-wrong").crop((409, 378, 1049, 509))  # 4 tickets ~160w each
TW = 160
tickets = {n: strip.crop((i * TW, 0, (i + 1) * TW, 131)) for i, n in enumerate(["green", "blackcord", "denim", "uk6"])}

def igcard(n, draw_fn):
    im = Image.new("RGB", (1080, 1350), CREAM)
    d = ImageDraw.Draw(im)
    d.text((64, 56), "JEJAK / BEFORE YOU BUY", font=f(F_MONO, 28), fill=RUST)
    t = f"{n}/4"
    d.text((1080 - 64 - d.textlength(t, font=f(F_MONO, 28)), 56), t, font=f(F_MONO, 28), fill="#6b6153")
    d.line([64, 110, 1016, 110], fill=RULE, width=2)
    draw_fn(im, d)
    im.save(os.path.join(IG, f"{n:02d}.png")); print("wrote ig", n)

def card1(im, d):
    d.text((64, 170), "£41.", font=f(F_SERIF_B, 190), fill=INK)
    d.text((64, 390), "Same black dungarees.", font=f(F_SERIF_B, 64), fill=INK)
    d.text((64, 470), "What did I miss?", font=f(F_SERIF_I, 60), fill=RUST)
    s1 = stamp.crop((32, 38, 315, 294))  # illustrated bib + cuffs, no price
    s1 = s1.resize((460, round(s1.height * 460 / s1.width)), Image.LANCZOS)
    paste_frame(im, s1, ((1080 - s1.width) // 2, 598))
    d.text((64, 1100), "Same picture. Different ticket.", font=f(F_MONO, 30), fill="#6b6153")

def card2(im, d):
    d.text((64, 170), "The small print:", font=f(F_SERIF_I, 64), fill=INK)
    d.text((64, 300), "UK 6 Regular.", font=f(F_SERIF_B, 110), fill=RUST)
    d.text((64, 450), "I’m comparing UK 12 Regular.", font=f(F_SERIF_B, 54), fill=INK)
    t = tickets["uk6"].resize((560, 459), Image.LANCZOS)
    paste_frame(im, t, (260, 620))
    d.text((64, 1150), "The £41 ticket is a different size.", font=f(F_MONO, 30), fill="#6b6153")

def card3(im, d):
    d.text((64, 170), "My size was", font=f(F_SERIF_B, 72), fill=INK)
    d.text((64, 270), "£59.", font=f(F_SERIF_B, 150), fill=INK)
    d.text((64, 460), "Green cord was £50.", font=f(F_SERIF_B, 64), fill=RUST)
    d.text((64, 550), "Same size, different fabric.", font=f(F_SERIF_I, 50), fill=INK)
    t = tickets["green"].resize((480, 393), Image.LANCZOS)
    paste_frame(im, t, (100, 700))
    s = stamp_art(360); im.paste(s, (640, 700))

def card4(im, d):
    d.text((64, 200), "Which would you", font=f(F_SERIF_B, 84), fill=INK)
    d.text((64, 310), "reach for more?", font=f(F_SERIF_B, 84), fill=RUST)
    s = stamp_art(360)
    g4 = tickets["green"].resize((420, 344), Image.LANCZOS)
    gap = 120
    x0 = (1080 - s.width - gap - g4.width) // 2
    im.paste(s, (x0, 470))
    paste_frame(im, g4, (x0 + s.width + gap, 460))
    m30 = f(F_MONO, 30)
    l1 = "Black cotton · £59"
    d.text((x0 + s.width // 2 - d.textlength(l1, font=m30) / 2, 880), l1, font=m30, fill=INK)
    l2 = "Green cord · £50"
    d.text((x0 + s.width + gap + g4.width // 2 - d.textlength(l2, font=m30) / 2, 880), l2, font=m30, fill=INK)
    d.text((64, 960), "UK 12 Regular · 17 Dec 2026", font=m30, fill=INK)
    d.text((64, 1010), "UK prices before delivery.", font=m30, fill=INK)
    d.text((64, 1150), "Check today’s listing.", font=f(F_SERIF_I, 44), fill=INK)

igcard(1, card1); igcard(2, card2); igcard(3, card3); igcard(4, card4)
print("done")
