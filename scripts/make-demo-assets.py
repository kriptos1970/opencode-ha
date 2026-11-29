#!/usr/bin/env python3
"""Generate the fake images used by the local preview and the README screenshots.

They are obviously synthetic: no real bill, no personal data. Output goes to
`scripts/assets/`.

Usage: python3 scripts/make-demo-assets.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "scripts" / "assets"
BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
REGULAR = "/System/Library/Fonts/Supplemental/Arial.ttf"


def text(draw, xy, value, size, colour=(31, 41, 55), font_path=REGULAR, anchor="la"):
    draw.text(xy, value, font=ImageFont.truetype(font_path, size), fill=colour, anchor=anchor)


def bill():
    size = (720, 960)
    image = Image.new("RGB", size, "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, size[0], 92), fill=(15, 118, 110))
    text(draw, (40, 46), "Bolletta di esempio", 30, "white", BOLD, "lm")
    text(draw, (size[0] - 40, 46), "Documento fittizio", 18, (209, 250, 229), REGULAR, "rm")

    text(draw, (40, 130), "Fornitura energia elettrica", 26, (17, 24, 39), BOLD)
    text(draw, (40, 170), "Periodo 01/09 – 30/09", 18, (107, 114, 128))
    text(draw, (40, 196), "Cliente: Mario Rossi (esempio)", 18, (107, 114, 128))

    rows = [
        ("Energia", "62%", "38,40 €"),
        ("Reti e oneri", "24%", "14,88 €"),
        ("Imposte", "14%", "8,68 €"),
        ("Totale", "100%", "61,96 €"),
    ]
    top = 250
    draw.rounded_rectangle((40, top, size[0] - 40, top + 44), radius=8, fill=(240, 253, 250))
    text(draw, (56, top + 22), "Voce", 18, (15, 118, 110), BOLD, "lm")
    text(draw, (420, top + 22), "Peso", 18, (15, 118, 110), BOLD, "lm")
    text(draw, (600, top + 22), "Importo", 18, (15, 118, 110), BOLD, "rm")
    y = top + 44
    for index, (label, weight, amount) in enumerate(rows):
        last = index == len(rows) - 1
        if last:
            draw.line((40, y, size[0] - 40, y), fill=(209, 213, 219), width=2)
        text(draw, (56, y + 32), label, 20, (17, 24, 39), BOLD if last else REGULAR, "lm")
        text(draw, (420, y + 32), weight, 20, (55, 65, 81), REGULAR, "lm")
        text(draw, (600, y + 32), amount, 20, (17, 24, 39), BOLD if last else REGULAR, "rm")
        y += 64

    draw.rounded_rectangle((40, 640, size[0] - 40, 830), radius=14, fill=(248, 250, 252), outline=(226, 232, 240), width=2)
    text(draw, (64, 676), "Consumo", 18, (107, 114, 128), BOLD)
    text(draw, (64, 706), "312 kWh", 34, (17, 24, 39), BOLD)
    text(draw, (330, 676), "Prezzo medio", 18, (107, 114, 128), BOLD)
    text(draw, (330, 706), "0,145 €/kWh", 34, (17, 24, 39), BOLD)
    text(draw, (64, 776), "Scadenza 20/10 — pagamento entro la data indicata.", 17, (107, 114, 128))

    text(draw, (40, 880), "Immagine generata per la documentazione del progetto.", 15, (156, 163, 175))
    return image


def chart():
    size = (640, 400)
    image = Image.new("RGB", size, "white")
    draw = ImageDraw.Draw(image)
    text(draw, (32, 32), "Consumo mensile (kWh)", 22, (17, 24, 39), BOLD)
    bars = [("Giu", 180), ("Lug", 250), ("Ago", 300), ("Set", 312)]
    base = 330
    for index, (label, value) in enumerate(bars):
        left = 60 + index * 150
        height = value * 0.55
        draw.rounded_rectangle((left, base - height, left + 80, base), radius=8, fill=(13, 148, 136) if index < 3 else (37, 99, 235))
        text(draw, (left + 40, base - height - 22), str(value), 16, (55, 65, 81), BOLD, "mm")
        text(draw, (left + 40, base + 18), label, 16, (107, 114, 128), REGULAR, "mm")
    draw.line((32, base, size[0] - 32, base), fill=(209, 213, 219), width=2)
    return image


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    bill().save(OUT / "bolletta.jpg", quality=86, optimize=True)
    chart().save(OUT / "consumi.jpg", quality=86, optimize=True)
    print("written", OUT / "bolletta.jpg", OUT / "consumi.jpg")


if __name__ == "__main__":
    main()
