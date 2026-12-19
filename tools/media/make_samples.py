"""Generates the fictional sample evidence images used by the one-click sample case.

All names, order numbers and messages are invented. Run:
    python3 tools/media/make_samples.py
"""
from __future__ import annotations

import os
import random
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FDIR = "/usr/share/fonts/truetype/liberation/"
OUT_SAMPLES = os.path.join(ROOT, "public", "samples")
OUT_FIXTURES = os.path.join(ROOT, "tests", "fixtures")
os.makedirs(OUT_SAMPLES, exist_ok=True)
os.makedirs(OUT_FIXTURES, exist_ok=True)


def f(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(os.path.join(FDIR, name), size)


SANS = "LiberationSans-Regular.ttf"
BOLD = "LiberationSans-Bold.ttf"
MONO = "LiberationMono-Regular.ttf"
MONOB = "LiberationMono-Bold.ttf"

INK = (11, 27, 43)
INK2 = (77, 96, 114)
INK3 = (139, 154, 170)
LINE = (227, 234, 240)
SOFT = (244, 247, 250)
TEAL = (14, 159, 142)
TEAL_DARK = (10, 111, 102)
TEAL_SOFT = (228, 245, 242)
PURPLE = (75, 42, 133)
PURPLE_LIGHT = (241, 236, 250)
GREEN = (18, 183, 106)
GREEN_SOFT = (222, 245, 232)
AMBER = (245, 158, 11)
RED = (229, 72, 77)
WHITE = (255, 255, 255)


def wrap(draw: ImageDraw.ImageDraw, text: str, font, maxw: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        test = f"{cur} {word}".strip()
        if draw.textlength(test, font=font) <= maxw or not cur:
            cur = test
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def para(draw, x, y, text, font, fill, maxw, lh):
    for line in wrap(draw, text, font, maxw):
        draw.text((x, y), line, font=font, fill=fill)
        y += lh
    return y


def vgrad(img: Image.Image, box, top, bottom):
    x0, y0, x1, y1 = box
    d = ImageDraw.Draw(img)
    for yy in range(y0, y1):
        t = (yy - y0) / max(1, y1 - y0 - 1)
        col = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(x0, yy), (x1, yy)], fill=col)


def rounded(draw, box, r, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def barcode(draw, x, y, w, h, seed, color=(20, 20, 20)):
    rnd = random.Random(seed)
    cx = x
    while cx < x + w:
        bw = rnd.choice([2, 2, 3, 4, 6])
        gap = rnd.choice([2, 3, 4])
        if cx + bw > x + w:
            break
        draw.rectangle([cx, y, cx + bw, y + h], fill=color)
        cx += bw + gap


def sample_mark(img: Image.Image, text="Sample evidence — fictional case"):
    d = ImageDraw.Draw(img)
    w, h = img.size
    d.rectangle([0, h - 46, w, h], fill=(11, 27, 43))
    d.text((24, h - 32), text, font=f(SANS, 20), fill=(210, 222, 232))


# ---------------------------------------------------------------- landing page
def make_listing():
    W, H = 900, 1200
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 118], fill=WHITE)
    d.line([(0, 118), (W, 118)], fill=LINE, width=2)
    d.text((36, 40), "‹", font=f(BOLD, 56), fill=INK)
    d.text((100, 46), "Listing", font=f(BOLD, 36), fill=INK)
    d.text((W - 36, 52), "2-person inflatable tent", font=f(SANS, 24), fill=INK3, anchor="ra")

    # photo area — an illustrated tent scene
    top, bot = 118, 790
    vgrad(img, (0, top, W, bot), (186, 222, 242), (238, 246, 250))
    d = ImageDraw.Draw(img)
    d.ellipse([640, 180, 760, 300], fill=(255, 236, 178))
    d.polygon([(0, 560), (200, 400), (420, 560), (620, 430), (900, 600), (900, 790), (0, 790)], fill=(150, 196, 168))
    d.polygon([(0, 640), (280, 500), (520, 640), (760, 520), (900, 640), (900, 790), (0, 790)], fill=(112, 178, 140))
    d.rectangle([0, 690, W, 790], fill=(94, 168, 122))
    # tent
    d.polygon([(250, 720), (450, 350), (650, 720)], fill=(244, 162, 97))
    d.polygon([(450, 350), (650, 720), (520, 720)], fill=(226, 138, 76))
    d.polygon([(400, 720), (450, 560), (500, 720)], fill=(43, 58, 66))
    d.line([(450, 350), (450, 318)], fill=(43, 58, 66), width=6)
    d.line([(250, 720), (180, 760)], fill=(60, 60, 60), width=4)
    d.line([(650, 720), (720, 760)], fill=(60, 60, 60), width=4)
    d.text((450, 420), "2-PERSON", font=f(BOLD, 24), fill=WHITE, anchor="ma")
    rounded(d, [24, top + 22, 300, top + 66], 22, fill=(11, 27, 43))
    d.text((162, top + 32), "Listing photo", font=f(BOLD, 22), fill=WHITE, anchor="ma")

    y = 826
    d.text((36, y), "2-person inflatable tent", font=f(BOLD, 42), fill=INK)
    y += 62
    d.text((36, y), "£320", font=f(BOLD, 50), fill=TEAL_DARK)
    y += 76
    rounded(d, [36, y, 190, y + 48], 24, fill=SOFT, outline=LINE)
    d.text((113, y + 12), "Used — Good", font=f(BOLD, 22), fill=INK2, anchor="ma")
    rounded(d, [206, y, 340, y + 48], 24, fill=SOFT, outline=LINE)
    d.text((273, y + 12), "Bristol", font=f(BOLD, 22), fill=INK2, anchor="ma")
    y += 76
    y = para(
        d, 36, y,
        "Inflatable 2-person tent, used once. Comes with pump and carry bag. "
        "Checked and packed before posting. Smoke-free home.",
        f(SANS, 26), INK2, W - 72, 38,
    )
    y += 20
    d.line([(36, y), (W - 36, y)], fill=LINE, width=2)
    y += 24
    d.ellipse([36, y, 112, y + 76], fill=TEAL_SOFT)
    d.text((74, y + 38), "A", font=f(BOLD, 34), fill=TEAL_DARK, anchor="mm")
    d.text((128, y + 10), "alexm_bristol", font=f(BOLD, 26), fill=INK)
    d.text((128, y + 44), "5★ · Member since 2024", font=f(SANS, 22), fill=INK3)
    sample_mark(img)
    img.save(os.path.join(OUT_SAMPLES, "2026-10-03-listing-tent.png"))


# ---------------------------------------------------------------- drop-off receipt
def make_dropoff():
    W, H = 900, 1200
    img = Image.new("RGB", (W, H), (243, 240, 248))
    d = ImageDraw.Draw(img)
    # receipt paper
    rounded(d, [50, 40, W - 50, H - 70], 18, fill=WHITE, outline=(222, 214, 236), width=2)
    d.rectangle([50, 40, W - 50, 180], fill=PURPLE)
    d.text((W / 2, 82), "evri", font=f(BOLD, 64), fill=WHITE, anchor="ma")
    d.text((W / 2, 148), "ParcelShop drop-off receipt", font=f(BOLD, 24), fill=(224, 214, 245), anchor="ma")

    x, y = 96, 224
    d.text((x, y), "RECEIPT", font=f(BOLD, 22), fill=INK3)
    d.text((W - x, y), "PS-0417-2286", font=f(MONOB, 26), fill=INK, anchor="ra")
    y += 54
    d.line([(x, y), (W - x, y)], fill=LINE, width=2)
    rows = [
        ("Date", "05/10/2026  14:06"),
        ("ParcelShop", "Harbour News, Bristol"),
        ("Tracking number", "H0037 4821 77GB"),
        ("Service", "ParcelShop 24/48"),
        ("Parcel weight", "4.20 kg"),
        ("Sender paid", "£0.00 (prepaid label)"),
    ]
    for label, value in rows:
        d.text((x, y + 22), label, font=f(SANS, 26), fill=INK3)
        val_font = f(MONOB, 30) if label == "Parcel weight" else f(BOLD, 28)
        d.text((W - x, y + 20), value, font=val_font, fill=INK, anchor="ra")
        y += 66
        d.line([(x, y), (W - x, y)], fill=LINE, width=2)
    # big weight highlight
    y += 26
    rounded(d, [x, y, W - x, y + 130], 18, fill=TEAL_SOFT, outline=TEAL, width=3)
    d.text((x + 26, y + 20), "RECORDED PARCEL WEIGHT", font=f(BOLD, 22), fill=TEAL_DARK)
    d.text((x + 26, y + 56), "4.20 kg", font=f(BOLD, 58), fill=INK)
    y += 166
    barcode(d, x, y, W - 2 * x, 130, 482177)
    d.text((W / 2, y + 146), "H0037 4821 77GB", font=f(MONO, 28), fill=INK, anchor="ma")
    y += 210
    para(d, x, y, "Keep this receipt. The weight shown is the recorded parcel weight at drop-off.",
         f(SANS, 22), INK3, W - 2 * x, 30)
    sample_mark(img)
    img.save(os.path.join(OUT_SAMPLES, "2026-10-05-dropoff-receipt-evri.png"))


# ---------------------------------------------------------------- packed parcel photo
def make_packed():
    W, H = 1080, 1080
    img = Image.new("RGB", (W, H), (196, 158, 118))
    d = ImageDraw.Draw(img)
    # floor planks
    for i in range(0, H, 150):
        d.line([(0, i), (W, i)], fill=(180, 142, 104), width=4)
    rnd = random.Random(7)
    for i in range(0, W, 260):
        off = rnd.randint(0, 90)
        for j in range(0, H, 150):
            d.line([(i + off, j), (i + off, j + 150)], fill=(180, 142, 104), width=3)
    # soft shadow
    d.rounded_rectangle([170, 270, 950, 900], radius=26, fill=(156, 120, 84))
    # cardboard box
    rounded(d, [140, 230, 920, 860], 18, fill=(205, 160, 110), outline=(166, 124, 80), width=5)
    # flaps / tape
    d.rectangle([140, 470, 920, 540], fill=(230, 210, 170))
    d.rectangle([140, 230, 920, 320], fill=(216, 174, 124))
    d.line([(530, 230), (530, 860)], fill=(176, 134, 90), width=4)
    # label
    rounded(d, [560, 560, 880, 800], 8, fill=WHITE, outline=(210, 210, 210), width=3)
    d.text((584, 578), "EVRI  24/48", font=f(BOLD, 34), fill=PURPLE)
    barcode(d, 584, 626, 272, 84, 9981)
    d.text((584, 720), "H0037 4821 77GB", font=f(MONO, 22), fill=INK)
    d.text((584, 752), "TO: Buyer · Bristol", font=f(SANS, 22), fill=INK2)
    # marker text on box
    d.text((190, 600), "TENT", font=f(BOLD, 64), fill=(120, 84, 50))
    d.text((190, 680), "4.2 kg", font=f(BOLD, 44), fill=(120, 84, 50))
    sample_mark(img)
    img.save(os.path.join(OUT_SAMPLES, "2026-10-05-packed-parcel.png"))


# ---------------------------------------------------------------- tracking
def make_tracking():
    W, H = 900, 1200
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 190], fill=PURPLE)
    d.text((44, 34), "evri", font=f(BOLD, 56), fill=WHITE)
    d.text((W - 44, 54), "Tracking", font=f(BOLD, 32), fill=(224, 214, 245), anchor="ra")
    d.text((44, 130), "H0037 4821 77GB", font=f(MONO, 30), fill=WHITE)
    # delivered card
    rounded(d, [44, 226, W - 44, 440], 20, fill=GREEN_SOFT, outline=GREEN, width=3)
    rounded(d, [72, 254, 250, 306], 26, fill=GREEN)
    d.text((161, 266), "Delivered", font=f(BOLD, 24), fill=WHITE, anchor="ma")
    d.text((72, 330), "8 October 2026, 14:22", font=f(BOLD, 38), fill=INK)
    d.text((72, 384), "Signed for by: Customer · Bristol", font=f(SANS, 26), fill=INK2)
    # timeline
    events = [
        ("05 Oct 2026  14:06", "Dropped off at Harbour News ParcelShop (4.20 kg)"),
        ("05 Oct 2026  19:12", "Picked up by Evri"),
        ("06 Oct 2026  03:40", "Arrived at the national hub"),
        ("08 Oct 2026  08:45", "Out for delivery"),
        ("08 Oct 2026  14:22", "Delivered — signed for by Customer"),
    ]
    y = 500
    d.line([(86, y + 14), (86, y + 14 + 104 * (len(events) - 1))], fill=LINE, width=6)
    for i, (when, what) in enumerate(events):
        cy = y + 14 + i * 104
        col = GREEN if i == len(events) - 1 else TEAL
        d.ellipse([86 - 16, cy - 16, 86 + 16, cy + 16], fill=col, outline=WHITE, width=4)
        d.text((130, cy - 32), when, font=f(BOLD, 26), fill=INK)
        para(d, 130, cy + 4, what, f(SANS, 26), INK2, W - 180, 34)
    rounded(d, [44, 1060, W - 44, 1140], 14, fill=SOFT, outline=LINE, width=2)
    d.text((W / 2, 1084), "Carrier tracking screenshot (sample)", font=f(SANS, 22), fill=INK3, anchor="ma")
    sample_mark(img)
    img.save(os.path.join(OUT_SAMPLES, "2026-10-08-tracking-delivered.png"))


# ---------------------------------------------------------------- buyer chat
def make_chat():
    W, H = 900, 1200
    img = Image.new("RGB", (W, H), (246, 248, 250))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 110], fill=WHITE)
    d.line([(0, 110), (W, 110)], fill=LINE, width=2)
    d.text((30, 32), "‹", font=f(BOLD, 54), fill=INK)
    d.ellipse([86, 26, 144, 84], fill=(226, 232, 240))
    d.text((115, 55), "B", font=f(BOLD, 28), fill=INK2, anchor="mm")
    d.text((164, 42), "Buyer", font=f(BOLD, 30), fill=INK)
    d.text((164, 78), "Vinted chat", font=f(SANS, 20), fill=INK3)
    # item bar
    d.rectangle([0, 110, W, 230], fill=WHITE)
    d.line([(0, 230), (W, 230)], fill=LINE, width=2)
    d.rectangle([30, 130, 140, 212], fill=(244, 198, 150))
    d.polygon([(44, 206), (85, 150), (126, 206)], fill=(226, 138, 76))
    d.text((164, 138), "2-person inflatable tent", font=f(BOLD, 26), fill=INK)
    d.text((164, 176), "£320 · Order VNT-4821-7730", font=f(SANS, 22), fill=INK3)

    d.text((W / 2, 262), "12 October 2026", font=f(BOLD, 22), fill=INK3, anchor="ma")

    def bubble(x, y, text, mine=False, w=560, name=None):
        lines = wrap(d, text, f(SANS, 28), w - 56)
        bh = 40 + len(lines) * 38
        if mine:
            bx = W - 40 - w
            rounded(d, [bx, y, W - 40, y + bh], 24, fill=TEAL, outline=None)
            fill = WHITE
        else:
            bx = 40
            rounded(d, [bx, y, 40 + w, y + bh], 24, fill=WHITE, outline=LINE, width=2)
            fill = INK
        ty = y + 20
        for line in lines:
            d.text((bx + 28, ty), line, font=f(SANS, 28), fill=fill)
            ty += 38
        return y + bh + 22

    y = 320
    y = bubble(0, y, "Hi, is the tent still available?", mine=False, w=520)
    y = bubble(0, y, "Yes — it's been used once and everything works.", mine=True, w=600)
    y = bubble(0, y, "Received today, thanks. The valve looks broken though.", mine=False, w=620)
    y = bubble(0, y, "It was checked and packed on 5 Oct. The valve was fine when it left. Could you send a photo?", mine=True, w=680)
    y = bubble(0, y, "I've opened a case with Vinted.", mine=False, w=520)
    sample_mark(img)
    img.save(os.path.join(OUT_SAMPLES, "2026-10-12-buyer-chat.png"))


# ---------------------------------------------------------------- Vinted decision
def make_decision():
    W, H = 900, 1200
    img = Image.new("RGB", (W, H), (246, 248, 250))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 132], fill=WHITE)
    d.line([(0, 132), (W, 132)], fill=LINE, width=2)
    d.text((30, 40), "‹", font=f(BOLD, 56), fill=INK)
    d.rectangle([88, 34, 152, 98], fill=TEAL)
    d.text((120, 66), "V", font=f(BOLD, 34), fill=WHITE, anchor="mm")
    d.text((172, 42), "Vinted Support", font=f(BOLD, 32), fill=INK)
    d.text((172, 84), "Order VNT-4821-7730", font=f(SANS, 22), fill=INK3)

    d.text((W / 2, 176), "16 October 2026, 11:42", font=f(BOLD, 22), fill=INK3, anchor="ma")
    rounded(d, [40, 224, W - 40, 760], 24, fill=WHITE, outline=LINE, width=2)
    rounded(d, [72, 256, 300, 304], 24, fill=(254, 226, 226))
    d.text((186, 268), "Case closed", font=f(BOLD, 24), fill=RED, anchor="ma")
    y = 338
    quote = ("We've reviewed this order and our decision is final. "
             "The buyer has been refunded, and there is nothing further we can do.")
    for line in wrap(d, quote, f(BOLD, 34), W - 150):
        d.text((72, y), line, font=f(BOLD, 34), fill=INK)
        y += 48
    d.line([(72, y + 16), (W - 72, y + 16)], fill=LINE, width=2)
    d.text((72, y + 44), "Refund issued to buyer", font=f(SANS, 26), fill=INK2)
    d.text((W - 72, y + 44), "£320.00", font=f(BOLD, 26), fill=INK, anchor="ra")
    d.text((72, y + 86), "Decision date", font=f(SANS, 26), fill=INK2)
    d.text((W - 72, y + 86), "16 October 2026", font=f(BOLD, 26), fill=INK, anchor="ra")
    rounded(d, [40, 800, W - 40, 920], 16, fill=SOFT, outline=LINE, width=2)
    d.text((72, 826), "This is your timeline anchor.", font=f(BOLD, 26), fill=INK)
    d.text((72, 866), "ResaleJustice quotes this message in your letter and pack.", font=f(SANS, 22), fill=INK2)
    sample_mark(img)
    img.save(os.path.join(OUT_SAMPLES, "2026-10-16-vinted-decision.png"))


# ---------------------------------------------------------------- payout statement
def make_payout():
    W, H = 900, 1200
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 190], fill=INK)
    d.text((44, 40), "Vinted", font=f(BOLD, 56), fill=WHITE)
    d.text((W - 44, 56), "Balance statement", font=f(SANS, 30), fill=(180, 196, 210), anchor="ra")
    d.text((44, 128), "Statement date: 18 October 2026", font=f(SANS, 24), fill=(180, 196, 210))
    y = 240
    d.text((44, y), "ORDER", font=f(BOLD, 22), fill=INK3)
    d.text((W - 44, y), "VNT-4821-7730", font=f(MONOB, 30), fill=INK, anchor="ra")
    y += 60
    d.line([(44, y), (W - 44, y)], fill=LINE, width=2)
    rows = [
        ("Item", "2-person inflatable tent"),
        ("Sale price", "£320.00"),
        ("Postage paid by buyer", "£0.00"),
        ("Buyer protection fee (paid by buyer)", "£0.00"),
        ("Refund issued to buyer", "−£320.00"),
        ("Paid out to you", "£0.00"),
    ]
    for label, value in rows:
        d.text((44, y + 26), label, font=f(SANS, 28), fill=INK2)
        d.text((W - 44, y + 24), value, font=f(BOLD, 30), fill=INK, anchor="ra")
        y += 76
        d.line([(44, y), (W - 44, y)], fill=LINE, width=2)
    y += 30
    rounded(d, [44, y, W - 44, y + 140], 18, fill=(254, 242, 242), outline=RED, width=3)
    d.text((72, y + 24), "NET LOSS ON THIS ORDER", font=f(BOLD, 22), fill=RED)
    d.text((72, y + 62), "£320.00", font=f(BOLD, 56), fill=INK)
    y += 190
    para(d, 44, y, "Status: refunded to buyer. No payout was made to the seller for this order.",
         f(SANS, 26), INK2, W - 88, 36)
    sample_mark(img)
    img.save(os.path.join(OUT_FIXTURES, "payout-statement.png"))
    img.save(os.path.join(OUT_SAMPLES, "2026-10-18-payout-statement.png"))


if __name__ == "__main__":
    make_listing()
    make_dropoff()
    make_packed()
    make_tracking()
    make_chat()
    make_decision()
    make_payout()
    print("sample images written to", OUT_SAMPLES, "and", OUT_FIXTURES)
