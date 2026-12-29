"""Builds every Porthold logo file from one traced outline of the logo."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent

INK = (245, 242, 236, 255)
TILE = (10, 10, 12, 255)

# Traced from the supplied logo (960 x 960).
ROOF = [(520, 131), (808, 300), (808, 572), (512, 734), (512, 575), (654, 494),
        (654, 381), (520, 302), (341, 398), (210, 322), (205, 312), (210, 301)]
STEM = [(208, 428), (377, 508), (377, 801), (208, 899)]
SHAPES = [ROOF, STEM]
X0, Y0, X1, Y1 = 205, 131, 808, 899


def place(size, fill):
    scale = size * fill / (Y1 - Y0)
    ox = (size - (X1 - X0) * scale) / 2
    oy = (size - (Y1 - Y0) * scale) / 2
    return [[(ox + (x - X0) * scale, oy + (y - Y0) * scale) for x, y in shape] for shape in SHAPES]


def tile(size, fill=0.68, radius=0.22, inset=0):
    s = 4
    big = Image.new("RGBA", (size * s, size * s), (0, 0, 0, 0))
    inner = (size - inset * 2) * s
    face = Image.new("RGBA", (inner, inner), (0, 0, 0, 0))
    d = ImageDraw.Draw(face)
    d.rounded_rectangle((0, 0, inner - 1, inner - 1), radius=round(inner * radius), fill=TILE)
    for shape in place(inner, fill):
        d.polygon(shape, fill=INK)
    big.paste(face, (inset * s, inset * s), face)
    return big.resize((size, size), Image.LANCZOS)


logo = tile(512)
logo.save(root / "public" / "logo.png", optimize=True)
logo.save(root / "site" / "assets" / "logo.png", optimize=True)
tile(1024, inset=100, fill=0.64).save(root / "mac" / "AppIcon.png", optimize=True)
tile(180, radius=0).convert("RGB").save(root / "site" / "apple-touch-icon.png", optimize=True)

small = tile(256, fill=0.76, radius=0.2)
for dest in ("public/favicon.ico", "public/porthold.ico", "site/favicon.ico"):
    small.save(root / dest, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

polys = "".join(
    '  <polygon fill="#f5f2ec" points="' + " ".join(f"{x:.2f},{y:.2f}" for x, y in shape) + '"/>\n'
    for shape in place(64, 0.76)
)
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n'
       '  <rect width="64" height="64" rx="13" fill="#0a0a0c"/>\n' + polys + "</svg>\n")
for dest in ("public/favicon.svg", "site/favicon.svg"):
    (root / dest).write_text(svg, encoding="utf-8")

# Background for the disk image window: drag Porthold onto Applications.
S = 2
bg = Image.new("RGB", (640 * S, 400 * S), (245, 242, 236))
d = ImageDraw.Draw(bg)
dark = (20, 20, 22)


def font(px):
    for name in ("C:/Windows/Fonts/segoeuib.ttf", "/System/Library/Fonts/Helvetica.ttc"):
        if Path(name).exists():
            return ImageFont.truetype(name, px * S)
    return ImageFont.load_default()


d.text((bg.width // 2, 62 * S), "Porthold", font=font(34), fill=dark, anchor="mm")
y = 190 * S
d.rounded_rectangle((262 * S, y - 6 * S, 352 * S, y + 6 * S), radius=6 * S, fill=dark)
d.polygon([(346 * S, y - 24 * S), (382 * S, y), (346 * S, y + 24 * S)], fill=dark)
d.text((bg.width // 2, 330 * S), "Drag Porthold into Applications", font=font(19), fill=dark, anchor="mm")
bg.save(root / "mac" / "dmg-background@2x.png", optimize=True)
bg.resize((640, 400), Image.LANCZOS).save(root / "mac" / "dmg-background.png", optimize=True)
print("logo files written")
