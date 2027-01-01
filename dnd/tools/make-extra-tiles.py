#!/usr/bin/env python3
"""Maakt voorlopige beelden voor de nieuwere terreinen, decorstukken en figuren van de gevechtskaart,
afgeleid van de bestaande tegels. Bestaande bestanden blijven staan (--force overschrijft ze).
Geschilderde versies komen later uit de bladen extra-grond, extra-decor en extra-figuren
(tools/slice-battle-sheets.py schrijft over deze heen).
Gebruik: python -I dnd/tools/make-extra-tiles.py"""
import math
import os
import random
import shutil
import sys

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

HIER = os.path.dirname(os.path.abspath(__file__))
UIT = os.path.join(HIER, "..", "assets", "battle")
FORCE = "--force" in sys.argv
G = 256  # grondtegel
D = 192  # decorstuk


def pad(naam):
    return os.path.join(UIT, naam + ".webp")


def grond(naam, maat=G):
    return Image.open(pad("g-" + naam)).convert("RGB").resize((maat, maat), Image.LANCZOS)


def stuk(naam):
    return Image.open(pad("o-" + naam)).convert("RGBA").resize((D, D), Image.LANCZOS)


def toon(im, helder=1.0, verz=1.0, kleur=None, mix=0.0, contrast=1.0):
    alpha = im.getchannel("A") if im.mode == "RGBA" else None
    rgb = ImageEnhance.Color(im.convert("RGB")).enhance(verz)
    rgb = ImageEnhance.Brightness(rgb).enhance(helder)
    rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
    if kleur:
        rgb = Image.blend(rgb, Image.new("RGB", rgb.size, kleur), mix)
    if alpha is not None:
        rgb = rgb.convert("RGBA")
        rgb.putalpha(alpha)
    return rgb


def bewaar(im, naam):
    if os.path.exists(pad(naam)) and not FORCE:
        return
    im.save(pad(naam), quality=84, method=6)
    print(naam + ".webp")


def rondom(x, y, n):
    for dx in (-n, 0, n):
        for dy in (-n, 0, n):
            yield x + dx, y + dy


def ruis(zaad, maat=G, cel=32):
    """Zachte, naadloos herhalende vlekken (0..255)."""
    rnd = random.Random(zaad)
    n = maat // cel
    klein = Image.new("L", (n, n))
    klein.putdata([rnd.randrange(256) for _ in range(n * n)])
    drie = Image.new("L", (n * 3, n * 3))
    for i in range(3):
        for j in range(3):
            drie.paste(klein, (i * n, j * n))
    groot = drie.resize((maat * 3, maat * 3), Image.BICUBIC)
    return groot.crop((maat, maat, maat * 2, maat * 2))


def tegels():
    rnd = random.Random(3)
    ijs = toon(grond("water"), 1.55, .35, (190, 218, 232), .55, .8)
    d = ImageDraw.Draw(ijs)
    for _ in range(11):
        x, y, hoek = rnd.randrange(G), rnd.randrange(G), rnd.uniform(0, 6.3)
        punten = [(x, y)]
        for _ in range(4):
            hoek += rnd.uniform(-.7, .7)
            x += math.cos(hoek) * 22
            y += math.sin(hoek) * 22
            punten.append((x, y))
        for dx, dy in ((i, j) for i in (-G, 0, G) for j in (-G, 0, G)):
            d.line([(a + dx, b + dy) for a, b in punten], fill=(238, 248, 255), width=2)
    bewaar(ijs, "g-ijs")

    sneeuw = toon(grond("sneeuw"), 1.04)
    schaduw = ruis(5, G, 64).point(lambda v: max(0, v - 120))
    sneeuw = Image.composite(Image.new("RGB", (G, G), (150, 172, 205)), sneeuw, schaduw)
    licht = ruis(9, G, 32).point(lambda v: max(0, v - 130))
    sneeuw = Image.composite(Image.new("RGB", (G, G), (255, 255, 255)), sneeuw, licht)
    bewaar(sneeuw, "g-diepsneeuw")

    bewaar(toon(grond("rotswand"), .24, .5, (10, 14, 24), .25, 1.2), "g-kloof")
    bewaar(toon(grond("plavuis"), .96, .35, (140, 138, 130), .2), "g-weergang")
    bewaar(toon(grond("plavuis"), .58, .55, (70, 52, 34), .18, 1.15), "g-bergvloer")
    bewaar(toon(grond("aarde"), .95, .12, (128, 124, 118), .35), "g-as")
    bewaar(toon(grond("bos"), .6, .7, (20, 34, 38), .2), "g-donkerwoud")

    voegen = grond("keien").convert("L").point(lambda v: 255 if v < 105 else max(0, (135 - v) * 8))
    sn = ImageChops.lighter(voegen, ruis(13, G, 32).point(lambda v: max(0, v - 128) * 2))
    bewaar(Image.composite(grond("sneeuw"), toon(grond("keien"), 1.06, .35, (205, 212, 224), .25), sn), "g-sneeuwkeien")
    puin = ruis(17, G, 32).point(lambda v: 255 if v > 150 else max(0, (v - 110) * 6))
    ruine = Image.composite(toon(grond("puingrond"), .92), toon(grond("plavuis"), .88, .8), puin)
    mos = ruis(23, G, 32).point(lambda v: max(0, v - 150))
    bewaar(Image.composite(Image.new("RGB", (G, G), (84, 96, 46)), ruine, mos), "g-ruinevloer")


def vlak(vorm, vulling, rand=None, dik=4):
    """Een veelhoek gevuld met een tegel."""
    m = Image.new("L", (D, D), 0)
    ImageDraw.Draw(m).polygon(vorm, fill=255)
    uit = Image.new("RGBA", (D, D))
    uit.paste(vulling.convert("RGBA").resize((D, D)), (0, 0), m)
    if rand:
        ImageDraw.Draw(uit).line(vorm + [vorm[0]], fill=rand, width=dik, joint="curve")
    return uit


def kring(rx, ry, n, wild, zaad):
    rnd = random.Random(zaad)
    pts = []
    for i in range(n):
        a = i / n * 2 * math.pi
        k = 1 + rnd.uniform(-wild, wild)
        pts.append((D / 2 + math.cos(a) * rx * k, D / 2 + math.sin(a) * ry * k))
    return pts


def klein(im, maat, x, y, doek):
    s = im.resize((maat, maat), Image.LANCZOS)
    doek.alpha_composite(s, (x, y))


def decor():
    ink = (36, 26, 14, 255)
    ijs = toon(grond("water", D), 1.8, .25, (215, 235, 245), .6)
    schots = vlak(kring(76, 60, 11, .18, 2), ijs, (240, 250, 255, 255), 5)
    bewaar(schots, "o-ijsschots")

    wak = vlak(kring(82, 66, 16, .1, 4), ijs, (235, 246, 252, 255), 5)
    wak.alpha_composite(vlak(kring(62, 47, 14, .18, 6), toon(grond("diepwater", D), .8), ink, 3))
    bewaar(wak, "o-wak")

    rots = stuk("rots")
    kap = Image.new("L", (D, D), 0)
    ImageDraw.Draw(kap).ellipse([30, 22, 132, 110], fill=235)
    kap = ImageChops.multiply(kap.filter(ImageFilter.GaussianBlur(9)), rots.getchannel("A"))
    rots.paste(Image.new("RGBA", (D, D), (243, 246, 252, 255)), (0, 0), kap)
    bewaar(rots, "o-sneeuwrots")

    val = vlak([(34, 14), (158, 14), (166, 178), (26, 178)], toon(grond("water", D), 1.2))
    banen = Image.new("RGBA", (D, D))
    d = ImageDraw.Draw(banen)
    rnd = random.Random(8)
    for _ in range(120):
        x = rnd.randint(40, 152)
        y = rnd.randint(14, 130)
        d.line([(x, y), (x + (x - 96) // 10, y + rnd.randint(18, 46))], fill=(228, 242, 250, rnd.randint(90, 190)), width=rnd.choice((2, 3, 4)))
    val.alpha_composite(banen.filter(ImageFilter.GaussianBlur(1)))
    schuim = Image.new("RGBA", (D, D))
    d = ImageDraw.Draw(schuim)
    for _ in range(220):
        x, y, r = rnd.randint(30, 162), int(rnd.gauss(156, 10)), rnd.randint(2, 8)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(244, 250, 253, rnd.randint(70, 180)))
    val.alpha_composite(schuim.filter(ImageFilter.GaussianBlur(1.4)))
    bewaar(val, "o-waterval")

    stam = stuk("boomstam")
    stam = stam.crop(stam.getbbox())
    dam = Image.new("RGBA", (D, D))
    for i, y in enumerate((48, 74, 100, 122)):
        s = stam if i % 2 == 0 else ImageOps.mirror(stam)
        dam.alpha_composite(s.resize((D, 36), Image.LANCZOS), (0, y - 4))
    bewaar(dam, "o-dam")

    rotsje = stuk("rots")
    stap = Image.new("RGBA", (D, D))
    for maat, x, y in ((78, 6, 96), (86, 58, 44), (74, 112, 2)):
        klein(rotsje, maat, x, y, stap)
    bewaar(stap, "o-stapstenen")

    pont = stuk("vlot")
    pont = pont.crop(pont.getbbox()).resize((170, 132), Image.LANCZOS)
    veer = Image.new("RGBA", (D, D))
    veer.alpha_composite(pont, (11, 30))
    d = ImageDraw.Draw(veer)
    for y in (32, 160):
        d.line([(14, y), (178, y)], fill=(74, 50, 28, 255), width=7)
        for x in (16, 69, 122, 176):
            d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=(100, 70, 40, 255), outline=ink, width=2)
    d.line([(0, 44), (192, 44)], fill=(196, 170, 118, 255), width=4)
    bewaar(veer, "o-veerpont")

    bewaar(toon(stuk("roeiboot"), .75, .7), "o-boot")

    reus = Image.new("RGBA", (D, D))
    eik = toon(stuk("eik"), .66, .85)
    reus.alpha_composite(eik)
    klein(eik.rotate(130, resample=Image.BICUBIC), 132, 24, 22, reus)
    bewaar(reus, "o-woudreus")

    brug = stuk("brughout")
    d = ImageDraw.Draw(brug)
    for y in (18, 172):
        d.line([(0, y), (192, y)], fill=(176, 148, 98, 255), width=9)
        for x in range(8, 192, 22):
            d.line([(x, y - 5), (x + 9, y + 5)], fill=(104, 82, 48, 255), width=3)
    bewaar(brug, "o-touwbrug")

    steen = grond("muur", D)
    kant = Image.new("RGBA", (D, D))
    d = ImageDraw.Draw(kant)
    d.rectangle([0, 78, D, 116], fill=(0, 0, 0, 90))
    kant.paste(steen.crop((0, 0, D, 28)), (0, 82))
    for x in (6, 70, 134):
        blok = toon(steen.crop((x, 40, x + 52, 104)), 1.14)
        kant.paste(blok, (x, 62))
        d.rectangle([x, 62, x + 52, 126], outline=ink, width=4)
    d.line([(0, 82), (6, 82)], fill=ink, width=4)
    bewaar(kant, "o-kantelen")

    toren = Image.new("RGBA", (D, D))
    toren.alpha_composite(vlak(kring(92, 92, 40, 0, 1), toon(steen, .9), ink, 4))
    d = ImageDraw.Draw(toren)
    for i in range(12):
        a = i / 12 * 2 * math.pi
        x, y = 96 + math.cos(a) * 78, 96 + math.sin(a) * 78
        d.ellipse([x - 13, y - 13, x + 13, y + 13], fill=(190, 178, 152, 255), outline=ink, width=3)
    toren.alpha_composite(vlak(kring(56, 56, 32, 0, 1), toon(grond("plavuis", D), .85), ink, 4))
    bewaar(toren, "o-muurtoren")

    zuil = Image.new("RGBA", (D, D))
    zuil.alpha_composite(vlak([(20, 20), (172, 20), (172, 172), (20, 172)], toon(steen, .68, .6), ink, 6))
    zuil.alpha_composite(vlak([(44, 44), (148, 44), (148, 148), (44, 148)], toon(steen, .98, .6), ink, 5))
    d = ImageDraw.Draw(zuil)
    d.polygon([(96, 60), (132, 96), (96, 132), (60, 96)], outline=(178, 140, 66, 255), width=5)
    bewaar(zuil, "o-pijler")

    poort = toon(stuk("poort"), .62, .15, (60, 70, 88), .28, 1.2)
    d = ImageDraw.Draw(poort)
    box = poort.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
    mid = (box[1] + box[3]) // 2
    for x in range(box[0] + 18, box[2] - 10, 30):
        d.ellipse([x - 5, mid - 5, x + 5, mid + 5], fill=(150, 156, 166, 255), outline=ink, width=2)
    bewaar(poort, "o-ijzerendeur")

    sein = Image.new("RGBA", (D, D))
    sein.alpha_composite(stuk("sokkel"))
    klein(stuk("vuurkorf"), 134, 29, 22, sein)
    bewaar(sein, "o-seinvuur")

    gloed = Image.new("RGBA", (D, D))
    ImageDraw.Draw(gloed).ellipse([26, 60, 166, 172], fill=(255, 120, 20, 120))
    gloed = gloed.filter(ImageFilter.GaussianBlur(16))
    vlam = Image.new("RGBA", (D, D))
    d = ImageDraw.Draw(vlam)
    rnd = random.Random(12)
    for kleur, maat, n, spreid in (((178, 44, 16, 220), 34, 16, 56), ((240, 120, 24, 235), 25, 16, 46), ((255, 205, 70, 245), 15, 13, 34), ((255, 244, 190, 240), 7, 8, 24)):
        for _ in range(n):
            x, y = 96 + rnd.randint(-spreid, spreid), 120 + rnd.randint(-28, 26)
            m = maat + rnd.randint(-5, 7)
            zwaai = rnd.randint(-m // 2, m // 2)
            d.polygon([(x + zwaai, y - m * 2), (x + m * .25, y - m * .9), (x + m * .6, y - m * .15), (x + m * .45, y + m * .4), (x, y + m * .6),
                       (x - m * .45, y + m * .4), (x - m * .6, y - m * .15), (x - m * .15, y - m * .8)], fill=kleur)
    gloed.alpha_composite(vlam.filter(ImageFilter.GaussianBlur(2.2)))
    bewaar(gloed, "o-vlammen")


# voorlopig hetzelfde gezicht als een bestaand figuur
FIGUREN = {
    "beorning": "huurling", "beorningvrouw": "vrouw", "woudman": "jager", "woudvrouw": "vrouw",
    "stadssoldaat": "soldaat", "stadsschutter": "jager", "schipper": "dorpeling", "elfwacht": "elf",
    "dwergkrijger": "dwerg", "dwergvrouw": "dwerg", "halfork": "rover", "orkverkenner": "ork",
    "orkfakkel": "ork", "moordenaar": "gestalte", "vluchteling": "reiziger", "heuvelkrijger": "heuvelman",
}


def figuren():
    for naam, bron in FIGUREN.items():
        if os.path.exists(pad("v-" + naam)) and not FORCE:
            continue
        shutil.copyfile(pad("v-" + bron), pad("v-" + naam))
        print("v-" + naam + ".webp")


if __name__ == "__main__":
    tegels()
    decor()
    figuren()
