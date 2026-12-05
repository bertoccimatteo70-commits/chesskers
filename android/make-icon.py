#!/usr/bin/env python3
"""Draws the launcher icon used by the APK build.

The CI image has no system fonts, so the knight is a polygon instead of a glyph:
it keeps the icon identical on every machine that builds the APK. Shapes are
drawn at 4x and downsampled, because ImageDraw has no anti-aliasing.

Outputs a legacy icon per density, a round icon and an adaptive icon
(background colour + foreground layer, art inside the 66% safe zone).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

PINE = (30, 68, 51, 255)
CREAM = (238, 240, 231, 255)

# Knight head in a 100x100 box, y pointing down. The notches in the mane are
# part of the outline: a plain silhouette reads as a blob at 48 px.
KNIGHT = [
    (28, 93), (28, 85), (36, 77), (32, 67), (38, 55), (31, 47), (35, 35),
    (41, 26), (47, 17), (50, 28), (59, 33), (69, 41), (73, 50), (61, 51),
    (56, 57), (60, 68), (67, 79), (72, 93),
]
EYE = (60.5, 39.5, 12)  # centre x, centre y, diameter
BASE = (28, 93, 72, 100)

DENSITIES = {
    'mdpi': 1.0,
    'hdpi': 1.5,
    'xhdpi': 2.0,
    'xxhdpi': 3.0,
    'xxxhdpi': 4.0,
}


def knight_layer(size: int, box: tuple[float, float, float, float]) -> Image.Image:
    """Cream knight scaled into `box`, transparent elsewhere, anti-aliased."""
    supersample = 4
    width = max(8, size * supersample)
    left, top, right, bottom = box
    scale = min((right - left) / 100.0, (bottom - top) / 100.0)
    offset_x = left + ((right - left) - 100 * scale) / 2
    offset_y = top + ((bottom - top) - 100 * scale) / 2

    def point(x: float, y: float) -> tuple[float, float]:
        return ((offset_x + x * scale) * supersample, (offset_y + y * scale) * supersample)

    mask = Image.new('L', (width, width), 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon([point(x, y) for x, y in KNIGHT], fill=255)
    draw.rectangle(
        [point(BASE[0], BASE[1]), point(BASE[2], BASE[3])],
        fill=255,
    )
    eye = EYE
    cx, cy = point(eye[0], eye[1])
    radius = eye[2] / 2 * scale * supersample
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=0)

    layer = Image.new('RGBA', (width, width), (0, 0, 0, 0))
    layer.paste(CREAM, (0, 0), mask)
    return layer.resize((size, size), Image.LANCZOS)


def icon(size: int, round_shape: bool = False) -> Image.Image:
    image = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if round_shape:
        draw.ellipse([0, 0, size - 1, size - 1], fill=PINE)
    else:
        draw.rectangle([0, 0, size - 1, size - 1], fill=PINE)
    # Leave a margin so the knight does not touch the mask edge.
    margin = size * 0.19
    figure = knight_layer(size, (margin, margin * 0.9, size - margin, size - margin * 0.75))
    image.alpha_composite(figure)
    return image


def foreground(size: int) -> Image.Image:
    """Adaptive foreground: the safe zone is the inner 66% of the canvas."""
    image = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    safe = size * 0.17
    image.alpha_composite(knight_layer(size, (safe, safe * 0.95, size - safe, size - safe * 0.8)))
    return image


def main(target: str) -> None:
    res = Path(target)
    (res / 'values').mkdir(parents=True, exist_ok=True)
    (res / 'values' / 'colors.xml').write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        '    <color name="icon_background">#1E4433</color>\n'
        '</resources>\n',
        encoding='utf-8',
    )

    for density, factor in DENSITIES.items():
        folder = res / f'mipmap-{density}'
        folder.mkdir(parents=True, exist_ok=True)
        legacy = int(48 * factor)
        icon(legacy).save(folder / 'ic_launcher.png', optimize=True)
        icon(legacy, round_shape=True).save(folder / 'ic_launcher_round.png', optimize=True)
        adaptive = int(108 * factor)
        foreground(adaptive).save(folder / 'ic_launcher_foreground.png', optimize=True)

    anydpi = res / 'mipmap-anydpi-v26'
    anydpi.mkdir(parents=True, exist_ok=True)
    for name in ('ic_launcher', 'ic_launcher_round'):
        (anydpi / f'{name}.xml').write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <background android:drawable="@color/icon_background" />\n'
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n'
            '</adaptive-icon>\n',
            encoding='utf-8',
        )

    print(f'icons written to {res}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'res')
