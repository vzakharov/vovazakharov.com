"""What a station looks like: four looks made by hand, and `rolled(n)`, where the dice make one for each station.

A look is its surfaces, its platform edge as bands (from the edge, from and to, metres), its lamps and its columns.
"""
import numpy as np
from shapely.geometry import LineString, Point
import shapely

import paint
import place
from paint import PX, glow, surface
from shapes import along

COOL, COLD, WARM = (1.25, 1.42, 1.15), (1.1, 1.38, 1.5), (1.0, 0.66, 0.34)


# --- lamps: each takes the lines to hang along, the ground less its rim, a strength and which are alive ---------------

def tube_hanger(strength, rgb=COOL):
    """Floor 20's tube on its tray: what hangs one at a place, lit or dead."""
    tube, tray = glow('tube', rgb, strength), surface('lamp tray', (0.2, 0.2, 0.18), 0.5)

    def hang(s, p, a=0.0, lit=True):
        s.box(tray, (*p, place.CEILING - 0.055), (1.56, 0.12, 0.05), a)
        s.box(tube if lit else tray, (*p, place.CEILING - 0.1), (1.5, 0.05, 0.04), a)

    return hang


def tubes(s, runs, inside, strength, alive, rgb=COOL):
    """Floor 20's tubes, with the cables beside them."""
    hang, cable = tube_hanger(strength, rgb), surface('tray', (0.05, 0.05, 0.05), 0.5)
    for line in runs:
        for p, a in along(line, 2.5, 1.2):
            if inside.contains(Point(p).buffer(0.7)):
                hang(s, p, a, alive(p))
        for off in (-0.55, 0.55, 0.7):
            bar = LineString(place.beside(line, off)).intersection(inside)
            for part in getattr(bar, 'geoms', [bar]):
                if part.length > 1:
                    s.strip(cable, part.coords, 0.05, place.CEILING - 0.12, place.CEILING - 0.06)


def unbroken(s, runs, inside, strength, alive, rgb=COLD):
    """One line of light without an end."""
    light, case = glow('line of light', rgb, strength * 0.8), surface('lamp case', (0.06, 0.06, 0.06), 0.4)
    for line in runs:
        bar = LineString(line).intersection(inside)
        for part in getattr(bar, 'geoms', [bar]):
            if part.length > 2:
                s.strip(case, part.coords, 0.07, place.CEILING - 0.07, place.CEILING)
                s.strip(light, part.coords, 0.035, place.CEILING - 0.085, place.CEILING - 0.07)


def bowls(s, runs, inside, strength, alive, rgb=WARM):
    """Opal bowls in bronze rings, close under the low ceiling."""
    opal, bronze = glow('opal', rgb, strength * 0.42), surface('bronze', (0.42, 0.24, 0.08), 0.3, metal=1, soot=0.3)
    for line in runs:
        for p, _ in along(line, 3.2, 1.6):
            if inside.contains(Point(p).buffer(0.5)) and alive(p):
                s.post(bronze, *p, place.CEILING - 0.05, place.CEILING, 0.34, 32)
                s.post(opal, *p, place.CEILING - 0.13, place.CEILING - 0.05, 0.27, 32)
                s.post(bronze, *p, place.CEILING - 0.15, place.CEILING - 0.12, 0.06, 16)


def rings(s, runs, inside, strength, alive, rgb=WARM):
    """Hoops of light a metre across."""
    light, rim = glow('hoop', rgb, strength * 0.5), surface('hoop rim', (0.4, 0.3, 0.15), 0.25, metal=1, soot=0.2)
    for line in runs:
        for p, _ in along(line, 3.6, 1.8):
            c = Point(p)
            if inside.contains(c.buffer(0.7)) and alive(p):
                s.slab(c.buffer(0.55).difference(c.buffer(0.46)), place.CEILING - 0.1, place.CEILING - 0.03, light)
                s.slab(c.buffer(0.58).difference(c.buffer(0.55)), place.CEILING - 0.12, place.CEILING, rim)
                s.slab(c.buffer(0.46).difference(c.buffer(0.43)), place.CEILING - 0.12, place.CEILING, rim)


def glass(rgbs, seed):
    """Lit panels of coloured glass let into the ceiling, the one way up a 2.3 m ceiling has."""

    def hang(s, runs, inside, strength, alive, rgb=None):
        r = np.random.default_rng(seed)
        panes = [glow(f'pane {i}', c, strength * 0.05) for i, c in enumerate(rgbs)]
        lead = surface('leading', (0.02, 0.02, 0.02), 0.4)
        for line in runs:
            for p, a in along(line, 2.5, 1.25):
                if not inside.contains(Point(p).buffer(1.0)) or not alive(p):
                    continue
                c, d = np.cos(a), np.sin(a)
                s.box(lead, (*p, place.CEILING - 0.02), (1.9, 1.3, 0.02), a)
                for i in range(6):
                    for j in range(4):
                        u, v = (i - 2.5) * 0.3, (j - 1.5) * 0.3
                        # The same on both halves, so that a panel is a pattern and not a spill.
                        k = np.random.default_rng([seed, min(i, 5 - i), min(j, 3 - j)]).integers(len(panes))
                        s.box(panes[k], (p[0] + c * u - d * v, p[1] + d * u + c * v, place.CEILING - 0.03), (0.28, 0.28, 0.01), a)

    return hang


# --- columns: each puts one up at a place, turned with the platform ---------------------------------------------------

def iron(green, cream):
    def put(s, p, a):
        s.box(green, (*p, 0), (0.28, 0.28, 1.8), a)
        s.box(cream, (*p, 1.8), (0.28, 0.28, place.CEILING - 1.8), a)

    return put


def pier(stone, brass, side=0.62):
    def put(s, p, a):
        s.box(stone, (*p, 0), (side, side, place.CEILING), a)
        s.box(brass, (*p, 2.04), (side + 0.03, side + 0.03, 0.07), a)
        s.box(brass, (*p, 0.24), (side + 0.02, side + 0.02, 0.03), a)

    return put


def round_post(plain, ring=None, r=0.24):
    def put(s, p, a):
        s.post(plain, *p, 0, place.CEILING, r, 36)
        if ring:
            for z in (0.12, 1.95):
                s.post(ring, *p, z, z + 0.06, r + 0.015, 36)

    return put


def flared(stone, light, sides=8):
    """A stem that opens toward the ceiling and lights it from its rim, as at Kropotkinskaya."""

    def put(s, p, a):
        t = np.linspace(0, 2 * np.pi, sides + 1)[:-1] + a
        ring = lambda r: shapely.Polygon(np.c_[p[0] + r * np.cos(t), p[1] + r * np.sin(t)])
        s.slab(ring(0.3), 0, 0.12, stone)
        s.slab(ring(0.2), 0.12, 1.55, stone)
        for i in range(9):
            u = i / 8
            s.slab(ring(0.2 + 0.55 * u**2.2), 1.55 + 0.065 * i, 1.55 + 0.065 * (i + 1), stone)
        s.slab(ring(0.7).difference(ring(0.6)), place.CEILING - 0.165, place.CEILING - 0.15, light)

    return put


# --- the looks --------------------------------------------------------------------------------------------------------

def today(gone=0.0):
    old = gone > 0
    worn = 0.8 if old else 0.35
    return dict(
        wall=surface('tiles', paint.station_wall(gone), 0.4 if old else 0.22, 0.006 if old else 0.003, soot=worn, high=0.7 if old else 0.35),
        floor=surface('granite', paint.flags(vary=0.3 if old else 0.1), 0.45 if old else 0.34, 0.002, soot=worn, wet=0.55 if old else 0),
        ceiling=surface('black soffit', (0.07, 0.06, 0.045) if old else (0.11, 0.105, 0.09), 0.8, soot=worn),
        edge=[(0.2, 0.28, surface('white line', (0.2, 0.2, 0.18) if old else (0.55, 0.55, 0.52), 0.6, soot=worn)),
              (0.42, 0.82, surface('yellow strip', (0.25, 0.18, 0.025) if old else (0.58, 0.42, 0.03), 0.5, soot=worn))],
        lamps=tubes, bench=True,
        column=iron(surface('green iron', (0.025, 0.045, 0.03) if old else (0.02, 0.085, 0.05), 0.35, soot=worn),
                    surface('column head', (0.48, 0.45, 0.34), 0.4, soot=worn)))


def marble():
    brass = surface('brass', (0.5, 0.31, 0.1), 0.25, metal=1, soot=0.2)
    return dict(
        wall=surface('marble', paint.marble_wall(), 0.16, 0.002, soot=0.22),
        floor=surface('chequer', paint.flags(0.6, (0.3, 0.27, 0.23), (0.05, 0.035, 0.03), 0.004), 0.16, 0.001, soot=0.3),
        ceiling=surface('plaster', (0.5, 0.45, 0.36), 0.9, soot=0.25),
        edge=[(0, 0.35, surface('granite edge', (0.16, 0.05, 0.035), 0.2, soot=0.3)), (0.55, 0.63, brass)],
        lamps=bowls, bench=True, column=pier(surface('column marble', paint.marble_wall(), 0.14, 0.001, soot=0.15), brass))


def concrete():
    return dict(
        wall=surface('concrete', paint.concrete_wall(), 0.6, 0.006, soot=0.35, high=0.1),
        floor=surface('poured floor', paint.flags(1.25, (0.14, 0.14, 0.145), None, 0.004, 0.04), 0.3, 0.001, soot=0.4),
        ceiling=surface('concrete ceiling', paint.concrete_wall(False), 0.8, 0.005, soot=0.5),
        edge=[(0, 0.3, surface('pale edge', (0.42, 0.42, 0.4), 0.6, soot=0.4)), (0.45, 0.85, surface('orange studs', (0.62, 0.13, 0.015), 0.5, soot=0.3))],
        lamps=unbroken, bench=False, column=round_post(surface('column concrete', (0.27, 0.265, 0.25), 0.7, soot=0.35)))


# Wall, dark, bright: of stations that are, or that could well have been.
PALETTES = {
    'oxblood': ((0.5, 0.45, 0.33), (0.16, 0.02, 0.018), (0.55, 0.36, 0.08)),
    'teal': ((0.2, 0.4, 0.36), (0.012, 0.07, 0.075), (0.58, 0.5, 0.3)),
    'cobalt': ((0.6, 0.61, 0.58), (0.012, 0.035, 0.2), (0.6, 0.42, 0.03)),
    'terracotta': ((0.52, 0.25, 0.13), (0.2, 0.05, 0.02), (0.55, 0.5, 0.38)),
    'night': ((0.05, 0.07, 0.17), (0.012, 0.014, 0.03), (0.6, 0.45, 0.14)),
    'mustard': ((0.5, 0.31, 0.05), (0.07, 0.03, 0.012), (0.58, 0.54, 0.42)),
    'mint': ((0.38, 0.55, 0.42), (0.1, 0.018, 0.06), (0.6, 0.58, 0.5)),
    'rose': ((0.5, 0.27, 0.24), (0.09, 0.015, 0.025), (0.5, 0.48, 0.42)),
}


def _body(kind, im, x, y, wall, dark, bright, r):
    """The pattern over a wall's middle."""
    w, d, b = map(np.array, (wall, dark, bright))
    mix = lambda t, p, q: p + (q - p) * t[..., None]
    if kind == 'bond':
        paint.courses(im, x, y, 0.2, 0.1, y >= 0, wall, vary=0.16)
    elif kind == 'small':
        paint.courses(im, x, y, 0.05, 0.05, y >= 0, wall, vary=0.35, gap=0.004, bond=False)
        wave = (y - 1.35 - 0.16 * np.sin(x * 2 * np.pi / 2.5) - 0.06 * np.sin(x * 2 * np.pi / 1.25)) % 0.5
        im[..., :3] *= mix((np.floor(wave / 0.05) * 0.05 < 0.15).astype(float), np.ones(3), np.minimum(b / w, 6))
    elif kind == 'flutes':
        t = np.abs(np.sin(x * np.pi / 0.125))
        im[..., :3], im[..., 3] = mix(t, d, w), t
    elif kind == 'triangles':
        u, v = x / 0.25, y / 0.25
        up = (u - np.floor(u) + v - np.floor(v)) < 1
        flip = (np.floor(u) + np.floor(v)).astype(int) % 2 == 0
        pick = np.random.default_rng(int(r.integers(99))).uniform(0, 1, (11, 20, 2))[np.floor(v).astype(int) % 11, np.floor(u).astype(int) % 20, up.astype(int)]
        im[..., :3] = np.where((up ^ flip)[..., None], w, np.where((pick < 0.25)[..., None], b, d * 1.6 + w * 0.15))
        line = np.minimum.reduce([u % 1, v % 1, np.abs(u % 1 + v % 1 - 1)]) < 0.02
        im[line] = (*(d * 0.6), 0.5)
    elif kind == 'scales':
        row = np.floor(y / 0.125)
        u = (x / 0.25 + 0.5 * (row % 2)) % 1 - 0.5
        v = (y / 0.125) % 1
        far = np.hypot(u * 2, 1 - v)
        t = np.clip(1.15 - far, 0, 1)
        im[..., :3] = np.where((far > 1)[..., None], d, mix(t, w * 0.45, w * 1.1))
        im[..., 3] = np.where(far > 1, 0.2, 0.4 + 0.6 * t)
    else:
        stone, _ = paint.marble_wall()
        grey = stone[..., :3].mean(-1, keepdims=True)
        im[..., :3] = grey / np.median(grey) * w
        im[..., 3] = stone[..., 3]


def _rose(x, y, petals, twist, rgbs):
    """A rosette: how far out and which way round decide its colour, as in any station's medallion."""
    d, a = np.hypot(x, y), np.arctan2(y, x)
    wave = 0.5 + 0.5 * np.cos(petals * a + twist * d * 12)
    out = np.where((wave > d / 0.42)[..., None], rgbs[0], rgbs[1])
    out = np.where(((np.abs(d - 0.28) < 0.02) | (d < 0.07) | (d > 0.39))[..., None], rgbs[2], out)
    return out, d < 0.42


def rolled_wall(r, palette, kind, name):
    wall, dark, bright = palette
    im, x, y = paint.ground(5, 2.5, wall)
    _body(kind, im, x, y, wall, dark, bright, r)
    dado = r.choice([0.2, 0.45, 0.9])
    im[y < dado] = (*dark, 1)
    im[np.abs(y - dado) < 0.018] = (*bright, 1)
    im[y > 2.02] = (*dark, 1)
    im[np.abs(y - 2.02) < 0.012] = (*bright, 1)
    if r.uniform() < 0.55:
        petals, twist = int(r.integers(4, 13)), float(r.choice([0, 0, 0.6, 1.2]))
        for at in (0.625, 4.375) if r.uniform() < 0.5 else (0.0, 2.5, 5.0):
            rose, inside = _rose(x - at, y - 1.45, petals, twist, [np.array(c) for c in (bright, dark, wall)])
            im[inside, :3] = rose[inside]
            im[inside, 3] = 1
    _sign(im, name, dark, bright)
    return im, (5, 2.5)


def _sign(im, name, dark, bright):
    """The station's name on an enamel plate, twice in five metres."""
    from PIL import Image, ImageDraw, ImageFont

    w, h = int(1.7 * PX), int(0.3 * PX)
    plate = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(plate)
    d.rectangle([5, 5, w - 6, h - 6], outline=255, width=4)
    d.text((w / 2, h / 2 + 2), name.upper(), font=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', int(h * 0.56)), fill=255, anchor='mm')
    t = (np.asarray(plate, np.float32)[::-1] / 255)[..., None]
    rgb = np.array(dark) * 0.7 * (1 - t) + np.array((0.62, 0.6, 0.54)) * t
    for at in (1.25, 3.75):
        a, b = int((at - 0.85) * PX), int(1.3 * PX)
        im[b : b + h, a : a + w, :3] = rgb
        im[b : b + h, a : a + w, 3] = 1


def rolled(n, name):
    """The look of station `n`, every part of it thrown for; `said` is what the dice said."""
    r = np.random.default_rng([20, n])
    pick = lambda options: options[int(r.integers(len(options)))]
    hue = pick(list(PALETTES))
    palette = wall, dark, bright = PALETTES[hue]
    kind = pick(['bond', 'small', 'flutes', 'triangles', 'scales', 'marble'])
    floor_kind, lamp_kind, post_kind = pick(['chequer', 'flags', 'bands', 'big']), pick(['tubes', 'unbroken', 'bowls', 'rings', 'glass', 'glass']), pick(['pier', 'round', 'flared', 'iron'])
    light = pick([COOL, COLD, WARM, WARM])
    pale, stone = tuple(0.5 * np.array(wall) + 0.13), surface('column stone', paint.marble_wall() if r.uniform() < 0.5 else tuple(0.6 * np.array(wall) + 0.05), 0.2, 0.001, soot=0.2)
    brass = surface('trim', bright, 0.3, metal=0.8, soot=0.2)
    grey = (0.3, 0.29, 0.27)
    floor = {'chequer': lambda: paint.flags(0.6, grey, tuple(np.array(dark) * 1.4 + 0.02), 0.004),
             'flags': lambda: paint.flags(0.6, grey), 'big': lambda: paint.flags(1.25, tuple(np.array(grey) * 0.6), None, 0.004, 0.06),
             'bands': lambda: paint.flags(0.3, grey, pale, 0.003, 0.05)}[floor_kind]()
    ceiling = pick([(0.5, 0.48, 0.42), tuple(np.array(wall) * 0.6 + 0.05), tuple(np.array(dark) * 1.5 + 0.02)])
    lamps = {'tubes': tubes, 'unbroken': unbroken, 'bowls': bowls, 'rings': rings,
             'glass': glass([tuple(np.array(c) ** 0.8 * 2.2) for c in (wall, bright, tuple(np.array(dark) * 5))] + [light], n)}[lamp_kind]
    column = {'pier': lambda: pier(stone, brass, float(r.choice([0.45, 0.62, 0.8]))), 'round': lambda: round_post(stone, brass, 0.26),
              'flared': lambda: flared(stone, glow('rim light', light, 90), int(r.choice([6, 8, 24]))),
              'iron': lambda: iron(surface('painted iron', dark, 0.35, soot=0.3), surface('painted head', pale, 0.4, soot=0.3))}[post_kind]()
    return dict(wall=surface('rolled wall', rolled_wall(r, palette, kind, name), float(r.choice([0.14, 0.25, 0.5])), 0.005, soot=0.3, high=0.15),
                floor=surface('rolled floor', floor, float(r.choice([0.14, 0.3])), 0.001, soot=0.3), ceiling=surface('rolled ceiling', ceiling, 0.85, soot=0.3),
                edge=[(0, 0.3, surface('edge stone', tuple(np.array(dark) * 1.2 + 0.02), 0.3, soot=0.3)), (0.45, 0.8, surface('edge strip', bright, 0.5, soot=0.3))],
                lamps=lambda s, runs, inside, strength, alive: lamps(s, runs, inside, strength, alive, light), bench=r.uniform() < 0.6, column=column,
                said=f'{hue}, {kind}, floor {floor_kind}, lamps {lamp_kind}, columns {post_kind}')


def dead():
    return today(0.16)
