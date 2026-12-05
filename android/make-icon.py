#!/usr/bin/env python3
"""Draws the launcher icon used by the APK build.

The CI image has no system fonts, so the knight is a polygon instead of a glyph:
it keeps the icon identical on every machine that builds the APK.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 512
SCALE = SIZE / 100.0
BG = (29, 42, 34)
LIGHT = (74, 105, 84)
KNIGHT = (243, 240, 231)

# Knight head in a 100x100 box, y pointing down.
KNIGHT_OUTLINE = [
    (30, 94), (30, 83), (38, 75), (34, 64), (40, 52), (33, 44), (38, 33),
    (43, 25), (49, 18), (52, 29), (63, 35), (72, 43), (71, 50), (59, 51),
    (55, 58), (59, 70), (65, 81), (70, 94),
]


def main(target):
    image = Image.new("RGBA", (SIZE, SIZE), BG)
    draw = ImageDraw.Draw(image)

    square = SIZE // 4
    for row in range(4):
        for column in range(4):
            if (row + column) % 2 == 1:
                draw.rectangle(
                    [column * square, row * square, (column + 1) * square, (row + 1) * square],
                    fill=LIGHT,
                )

    points = [(x * SCALE, y * SCALE) for x, y in KNIGHT_OUTLINE]
    draw.polygon(points, fill=KNIGHT)
    draw.ellipse(
        [58 * SCALE - 13, 40 * SCALE - 13, 58 * SCALE + 13, 40 * SCALE + 13],
        fill=BG,
    )

    out = Path(target) / "drawable"
    out.mkdir(parents=True, exist_ok=True)
    image.save(out / "ic_launcher.png", optimize=True)
    print(out / "ic_launcher.png")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "res")
