"""Zet een afbeelding bij een stuk (Dagboek, Stukken) om naar dnd/assets/docs/<naam>.webp.
Gebruik (altijd met -I): python -I dnd/tools/doc-image.py <bronbestand> <naam>
<naam>: kleine letters, cijfers, - of _. Zet daarna in de Stand: documents.<sleutel>.image = "<naam>.webp".
Bronbestanden horen in dnd/_prive/stukbeelden/ (niet in git). De uitvoer komt wel in git en is dus openbaar:
alleen beelden van wat de spelers al kennen."""
import os
import re
import sys
from PIL import Image


def main():
    if len(sys.argv) != 3 or not re.fullmatch(r"[a-z0-9_-]{1,60}", sys.argv[2]):
        sys.exit(__doc__)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "docs")
    os.makedirs(out, exist_ok=True)
    im = Image.open(sys.argv[1]).convert("RGB")
    im.thumbnail((1200, 1200), Image.LANCZOS)
    path = os.path.join(out, sys.argv[2] + ".webp")
    for q in (82, 72, 62, 52):
        im.save(path, "WEBP", quality=q, method=6)
        if os.path.getsize(path) < 220000:
            break
    print(os.path.normpath(path), im.size, os.path.getsize(path) // 1024, "kB")


main()
