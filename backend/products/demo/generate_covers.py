"""Renders the demo product covers into ./covers (run once; the JPEGs are committed).

Usage: python -m products.demo.generate_covers   (needs Noto Serif / Noto Sans fonts)
"""
from pathlib import Path
import textwrap

from PIL import Image, ImageDraw, ImageFont

from .catalogue import PRODUCTS

HERE = Path(__file__).parent
FONTS = Path('/usr/share/fonts/truetype/noto')
W, H = 1200, 900
LABELS = {'ebook': 'EBOOK', 'template': 'TEMPLATE', 'formation': 'FORMATION · COURSE'}


def hex_rgb(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def render(slug, kind, palette, title):
    bg, accent = map(hex_rgb, palette)
    img = Image.new('RGB', (W, H), bg)
    draw = ImageDraw.Draw(img)

    # Soft diagonal light, like the site's hero.
    glow = Image.new('L', (W, H), 0)
    gd = ImageDraw.Draw(glow)
    for i in range(0, 700, 4):
        gd.ellipse((W - 520 - i, -380 - i, W + 380 + i, 520 + i), fill=max(0, 46 - i // 15))
    img.paste(Image.new('RGB', (W, H), accent), (0, 0), glow)

    # Book / card shape on the right.
    x0, y0 = 760, 150
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((x0 + 18, y0 + 24, x0 + 338, y0 + 624), 18, fill=(0, 0, 0, 90))
    img.paste(shadow, (0, 0), shadow)
    draw.rounded_rectangle((x0, y0, x0 + 320, y0 + 600), 16, fill=accent)
    draw.rectangle((x0, y0, x0 + 22, y0 + 600), fill=tuple(max(0, c - 40) for c in accent))
    draw.line((x0 + 60, y0 + 90, x0 + 260, y0 + 90), fill=bg, width=5)
    draw.line((x0 + 60, y0 + 112, x0 + 210, y0 + 112), fill=bg, width=5)
    cx, cy = x0 + 170, y0 + 330
    if kind == 'ebook':  # open book
        draw.polygon([(cx - 90, cy - 50), (cx, cy - 30), (cx, cy + 60), (cx - 90, cy + 40)], outline=bg, width=6)
        draw.polygon([(cx + 90, cy - 50), (cx, cy - 30), (cx, cy + 60), (cx + 90, cy + 40)], outline=bg, width=6)
    elif kind == 'template':  # layout grid
        draw.rectangle((cx - 80, cy - 60, cx + 80, cy + 60), outline=bg, width=6)
        draw.line((cx - 80, cy - 20, cx + 80, cy - 20), fill=bg, width=6)
        draw.line((cx - 10, cy - 20, cx - 10, cy + 60), fill=bg, width=6)
    else:  # video play button
        draw.ellipse((cx - 70, cy - 70, cx + 70, cy + 70), outline=bg, width=6)
        draw.polygon([(cx - 22, cy - 36), (cx - 22, cy + 36), (cx + 38, cy)], fill=bg)

    label = ImageFont.truetype(str(FONTS / 'NotoSans-Bold.ttf'), 26)
    draw.text((80, 120), LABELS[kind], font=label, fill=accent)
    draw.line((80, 168, 150, 168), fill=accent, width=4)

    size = 70
    font = ImageFont.truetype(str(FONTS / 'NotoSerif-Bold.ttf'), size)
    lines = textwrap.wrap(title, 15)
    while len(lines) > 4:
        size -= 6
        font = ImageFont.truetype(str(FONTS / 'NotoSerif-Bold.ttf'), size)
        lines = textwrap.wrap(title, int(15 * 70 / size))
    y = 220
    for line in lines:
        draw.text((80, y), line, font=font, fill=(255, 255, 255))
        y += int(size * 1.22)

    brand = ImageFont.truetype(str(FONTS / 'NotoSerif-Bold.ttf'), 34)
    draw.text((80, H - 120), 'Tatlight', font=brand, fill=(255, 255, 255))
    img.save(HERE / 'covers' / f'{slug}.jpg', quality=86, optimize=True, progressive=True)


def main():
    (HERE / 'covers').mkdir(exist_ok=True)
    for product in PRODUCTS:
        render(product[0], product[1], product[2], product[3])
    print(f'{len(PRODUCTS)} covers written to {HERE / "covers"}')


if __name__ == '__main__':
    main()
