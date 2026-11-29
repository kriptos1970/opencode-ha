#!/usr/bin/env python3
"""Generate the add-on icon and logo.

The add-on store uses `opencode_ha/icon.png` (128x128) and `opencode_ha/logo.png`
(250x100). Both are drawn at 8x and downscaled so the edges stay clean, without
any external design tool.

Usage: python3 scripts/make-brand-assets.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "opencode_ha"

SCALE = 8
START = (13, 148, 136)  # teal-600
END = (37, 99, 235)  # blue-600
FONT_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_REGULAR = "/System/Library/Fonts/Supplemental/Arial.ttf"


def gradient(size):
    """Move from teal to blue along the diagonal."""
    width, height = size
    image = Image.new("RGB", size)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        for x in range(width):
            t = (x / max(width - 1, 1) + y / max(height - 1, 1)) / 2
            draw.point((x, y), tuple(round(a + (b - a) * t) for a, b in zip(START, END)))
    return image


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return mask


def chat_mark(draw, box, colour=(255, 255, 255, 255), dot_colour=None):
    """A rounded speech bubble with three dots and a tail."""
    left, top, right, bottom = box
    width = right - left
    height = bottom - top
    radius = width * 0.28
    bubble_bottom = top + height * 0.76
    draw.rounded_rectangle((left, top, right, bubble_bottom), radius=radius, fill=colour)
    tail = [
        (left + width * 0.26, bubble_bottom - height * 0.02),
        (left + width * 0.34, bottom),
        (left + width * 0.52, bubble_bottom - height * 0.02),
    ]
    draw.polygon(tail, fill=colour)
    dot = width * 0.085
    centre_y = (top + bubble_bottom) / 2
    for offset in (-1, 0, 1):
        cx = (left + right) / 2 + offset * width * 0.22
        draw.ellipse((cx - dot, centre_y - dot, cx + dot, centre_y + dot), fill=dot_colour or START)


def sparkle(draw, centre, size, colour=(255, 255, 255, 235)):
    x, y = centre
    draw.polygon(
        [
            (x, y - size),
            (x + size * 0.26, y - size * 0.26),
            (x + size, y),
            (x + size * 0.26, y + size * 0.26),
            (x, y + size),
            (x - size * 0.26, y + size * 0.26),
            (x - size, y),
            (x - size * 0.26, y - size * 0.26),
        ],
        fill=colour,
    )


def icon():
    size = 128 * SCALE
    image = gradient((size, size)).convert("RGBA")
    image.putalpha(rounded_mask((size, size), radius=int(size * 0.22)))
    draw = ImageDraw.Draw(image, "RGBA")
    pad = size * 0.22
    chat_mark(draw, (pad, pad + size * 0.03, size - pad, size - pad - size * 0.02))
    sparkle(draw, (size * 0.775, size * 0.225), size * 0.085)
    return image.resize((128, 128), Image.LANCZOS)


def logo():
    width, height = 250 * SCALE, 100 * SCALE
    image = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    plate = gradient((width, height)).convert("RGBA")
    plate.putalpha(rounded_mask((width, height), radius=int(height * 0.20)))
    image.alpha_composite(plate)
    draw = ImageDraw.Draw(image, "RGBA")
    mark = height * 0.46
    left = height * 0.22
    top = (height - mark) / 2
    chat_mark(draw, (left, top, left + mark, top + mark))
    sparkle(draw, (left + mark * 0.92, top + mark * 0.08), mark * 0.13)

    text = "OpenCode HA"
    available = width - (left + mark) - height * 0.28
    font_size = int(height * 0.34)
    while font_size > 8:
        font = ImageFont.truetype(FONT_BOLD, font_size)
        if draw.textlength(text, font=font) <= available:
            break
        font_size -= 2
    font = ImageFont.truetype(FONT_BOLD, font_size)
    text_left = left + mark + height * 0.16
    draw.text((text_left, height / 2), text, font=font, fill=(255, 255, 255, 255), anchor="lm")
    return image.resize((250, 100), Image.LANCZOS)


def social():
    """GitHub social preview, 1280x640."""
    width, height = 1280, 640
    image = gradient((width, height)).convert("RGBA")
    shade = Image.new("RGBA", (width, height), (6, 24, 34, 90))
    image.alpha_composite(shade)
    draw = ImageDraw.Draw(image, "RGBA")

    mark = 130
    left = 96
    top = 110
    chat_mark(draw, (left, top, left + mark, top + mark))
    sparkle(draw, (left + mark * 0.92, top + mark * 0.06), mark * 0.14)

    title = "OpenCode HA"
    font = ImageFont.truetype(FONT_BOLD, 92)
    draw.text((left, top + mark + 40), title, font=font, fill=(255, 255, 255, 255))

    lines = ["Private AI chat for Home Assistant", "Photos, Markdown, optional web search"]
    font = ImageFont.truetype(FONT_REGULAR, 40)
    y = 404
    for line in lines:
        draw.text((left, y), line, font=font, fill=(224, 242, 254, 255))
        y += 48

    chip = "MIT · aarch64 + amd64 · Ingress only"
    font = ImageFont.truetype(FONT_BOLD, 28)
    chip_width = draw.textlength(chip, font=font)
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(
        (left, 520, left + chip_width + 56, 576), radius=28, fill=(255, 255, 255, 240)
    )
    image.alpha_composite(layer)
    draw.text((left + 28, 548), chip, font=font, fill=(15, 23, 42, 255), anchor="lm")
    return image.convert("RGB")


def main():
    TARGET.mkdir(parents=True, exist_ok=True)
    icon().save(TARGET / "icon.png", optimize=True)
    logo().save(TARGET / "logo.png", optimize=True)
    docs = ROOT / "docs"
    docs.mkdir(parents=True, exist_ok=True)
    social().save(docs / "social-preview.png", optimize=True)
    print("written", TARGET / "icon.png", TARGET / "logo.png", docs / "social-preview.png")


if __name__ == "__main__":
    main()
