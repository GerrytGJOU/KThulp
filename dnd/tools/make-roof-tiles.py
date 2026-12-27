#!/usr/bin/env python3
"""Maakt de naadloze daktegels (stro, leisteen, hout) en de heggentegel voor de gevechtskaart.
Gebruik: python -I dnd/tools/make-roof-tiles.py  (schrijft dnd/assets/battle/g-*.webp, 256 x 256)."""
import os
import random

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

HIER = os.path.dirname(os.path.abspath(__file__))
UIT = os.path.join(HIER, "..", "assets", "battle")
S = 512  # getekend op dubbele grootte, daarna verkleind


def rondom(x, y):
    """Dezelfde plek in de negen buurtegels, zodat de tegel naadloos herhaalt."""
    for dx in (-S, 0, S):
        for dy in (-S, 0, S):
            yield x + dx, y + dy


def tint(kleur, d):
    return tuple(max(0, min(255, c + d)) for c in kleur)


def korrel(img, sterkte, rnd):
    px = img.load()
    for _ in range(S * S // 6):
        x, y, d = rnd.randrange(S), rnd.randrange(S), rnd.randint(-sterkte, sterkte)
        px[x, y] = tint(px[x, y], d)
    return img


def bewaar(img, naam):
    img.resize((256, 256), Image.LANCZOS).save(os.path.join(UIT, "g-" + naam + ".webp"), quality=86, method=6)
    print("g-" + naam + ".webp")


def stro():
    rnd = random.Random(7)
    img = Image.new("RGB", (S, S), (132, 100, 48))
    d = ImageDraw.Draw(img)
    hoog = S // 6
    kleuren = [(196, 158, 76), (218, 182, 96), (170, 132, 60), (232, 202, 122), (146, 112, 52)]
    for rij in range(6):
        top = rij * hoog
        # schaduw onder de vorige laag
        for x, y in rondom(0, top):
            d.rectangle([x, y, x + S, y + 9], fill=(92, 68, 32))
        for _ in range(520):
            x, y = rnd.randrange(S), top + rnd.randint(2, hoog - 26)
            lang, scheef = rnd.randint(30, 58), rnd.randint(-9, 9)
            kleur = tint(rnd.choice(kleuren), rnd.randint(-12, 12))
            for a, b in rondom(x, y):
                d.line([a, b, a + scheef, b + lang], fill=kleur, width=rnd.choice((2, 3, 3, 4)))
    bewaar(korrel(img, 14, rnd), "dak-stro")


def pannen(naam, kleuren, breed, voeg, zaad, nerf):
    """Leien of houten dakspanen: lagen van losse stukken, om en om verschoven."""
    rnd = random.Random(zaad)
    img = Image.new("RGB", (S, S), voeg)
    d = ImageDraw.Draw(img)
    hoog = S // 8
    for rij in range(8):
        # breedtes die samen precies de tegel vullen
        stukken, som = [], 0
        while S - som > breed[1]:
            w = rnd.randint(*breed)
            stukken.append(w)
            som += w
        stukken.append(S - som)
        x = rnd.randrange(S)
        for w in stukken:
            kleur = tint(rnd.choice(kleuren), rnd.randint(-10, 10))
            y = rij * hoog
            zak = rnd.randint(-3, 3)
            for a, b in rondom(x, y):
                d.rounded_rectangle([a + 2, b - 4, a + w - 2, b + hoog - 4 + zak], radius=7, fill=kleur)
                d.line([a + 6, b + hoog - 6 + zak, a + w - 6, b + hoog - 6 + zak], fill=tint(kleur, 34), width=3)
                d.line([a + 4, b + 3, a + w - 4, b + 3], fill=tint(kleur, -34), width=7)
            for _ in range(nerf):
                nx, ny = rnd.randint(5, max(6, w - 5)), rnd.randint(8, hoog - 26)
                lang = rnd.randint(8, 22)
                donker = tint(kleur, rnd.choice((-26, -18, 20)))
                for a, b in rondom(x + nx, y + ny):
                    d.line([a, b, a + rnd.randint(-2, 2), b + lang], fill=donker, width=2)
            x = (x + w) % S
    bewaar(korrel(img, 16, rnd), naam)


def heg():
    """Dichte heg: de geschilderde struik vele malen over elkaar, met diepte."""
    rnd = random.Random(11)
    struik = Image.open(os.path.join(UIT, "o-struik.webp")).convert("RGBA")
    img = Image.new("RGBA", (S, S), (34, 52, 26, 255))
    stap = 64
    for laag, (maat, helder) in enumerate(((170, 0.55), (150, 0.72), (118, 0.9))):
        for gy in range(0, S, stap):
            for gx in range(0, S, stap):
                m = maat + rnd.randint(-18, 18)
                s = struik.resize((m, m), Image.LANCZOS).rotate(rnd.randrange(360), resample=Image.BICUBIC)
                a = s.getchannel("A")
                s = ImageEnhance.Brightness(s.convert("RGB")).enhance(helder).convert("RGBA")
                s.putalpha(a)
                x = gx + rnd.randint(-20, 20) + laag * 21 - m // 2
                y = gy + rnd.randint(-20, 20) + laag * 13 - m // 2
                for px, py in rondom(x % S, y % S):
                    if px < S and py < S and px + m > 0 and py + m > 0:
                        img.alpha_composite(s, (max(px, 0), max(py, 0)), (max(-px, 0), max(-py, 0)))
    bewaar(img.convert("RGB").filter(ImageFilter.SHARPEN), "heg")


if __name__ == "__main__":
    stro()
    pannen("dak-leisteen", [(104, 116, 128), (88, 100, 114), (118, 126, 132), (94, 104, 108)], (56, 92), (38, 42, 48), 3, 2)
    pannen("dak-hout", [(146, 100, 56), (126, 84, 46), (164, 118, 70), (112, 76, 44)], (38, 66), (52, 32, 16), 5, 6)
    heg()
