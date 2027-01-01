"""Floor 21 under the tracks, in its own metres: the nursery with its ceiling half a metre lower where they run.

Its surfaces are src/cube/entities/theme/dwelling/nursery's, written over in numpy.
"""
import bpy
import numpy as np
from shapely.geometry import LineString, Polygon, box

import paint
from paint import glow, surface

CEILING, LOW = 2.3, 1.8


def _star(x, y, size):
    spoke = np.abs(np.cos(np.arctan2(x, y) * 2.5))
    return np.hypot(x, y) < size * (0.42 + 0.58 * spoke**3)


def _moon(x, y, size):
    return (np.hypot(x, y) < size) & (np.hypot(x - size * 0.45, y - size * 0.2) > size * 0.85)


def _scattered(im, x, y, pitch, seed, draw):
    """`draw(u, v, roll)` in every cell, each turned its own way."""
    i, j = np.floor(x / pitch).astype(int), np.floor(y / pitch).astype(int)
    roll = np.random.default_rng(seed).uniform(0, 1, (int(im.shape[0] / pitch / paint.PX) + 1, int(im.shape[1] / pitch / paint.PX) + 1))[j, i]
    u, v, t = x - (i + 0.5) * pitch, y - (j + 0.5) * pitch, roll * 6
    return draw(u * np.cos(t) - v * np.sin(t), u * np.sin(t) + v * np.cos(t), roll)


def paper():
    im, x, y = paint.ground(4.8, 2.4, (0.09, 0.15, 0.3))
    im[_scattered(im, x, y, 0.3, 1, lambda u, v, r: np.where(r > 0.7, _moon(u, v, 0.045), _star(u, v, 0.05))), :3] = (0.5, 0.42, 0.2)
    flag, fx, hang = np.floor(x / 0.2).astype(int), x / 0.2 % 1 - 0.5, 1.5 + 0.035 * np.cos(x * 2 * np.pi / 2.4) - y
    dyes = np.array([(0.45, 0.06, 0.05), (0.5, 0.36, 0.05), (0.07, 0.3, 0.12), (0.42, 0.42, 0.4)])[np.random.default_rng(3).integers(0, 4, 25)]
    cloth = (hang > 0) & (np.abs(fx) * 0.36 < (0.17 - hang) * 0.5)
    im[cloth, :3] = dyes[flag[cloth]]
    im[np.abs(hang) < 0.005, :3] = (0.4, 0.38, 0.3)
    boards = y < 0.905
    im[boards, :3] = (0.42, 0.43, 0.42)
    im[boards & (np.minimum(x / 0.1 % 1, 1 - x / 0.1 % 1) < 0.04) & (y < 0.85)] = (0.16, 0.16, 0.16, 0.3)
    return im, (4.8, 2.4)


def rug():
    im, x, y = paint.ground(2.5, 2.5, (0.045, 0.2, 0.05))
    im[..., :3] *= (0.85 + 0.3 * paint.noise(*im.shape[:2], 1.6, 5))[..., None]
    a, b = 1.25 - np.abs(x - 1.25), 1.25 - np.abs(y - 1.25)
    near, far = np.minimum(a, b), np.maximum(a, b)
    houses = np.random.default_rng(8).uniform(0, 1, (2, 7, 7))
    i, j = np.floor(x / 0.42 + 0.02).astype(int), np.floor(y / 0.42 + 0.02).astype(int)
    u, v, what, tint = x - (i + 0.48) * 0.42, y - (j + 0.48) * 0.42, houses[0][j, i], houses[1][j, i]
    house = what < 0.45
    im[house & (np.abs(u) < 0.09) & (np.abs(v + 0.04) < 0.06), :3] = (0.5, 0.4, 0.1)
    im[house & (tint > 0.5) & (np.abs(u) < 0.09) & (np.abs(v + 0.04) < 0.06), :3] = (0.42, 0.42, 0.4)
    im[house & (v > 0.02) & (np.abs(u) * 0.8 + v < 0.1), :3] = (0.4, 0.05, 0.04)
    im[(what > 0.45) & (what < 0.65) & (np.hypot(u, v) < 0.06), :3] = (0.02, 0.1, 0.03)
    im[(what > 0.65) & (what < 0.75) & (np.hypot(u, v * 1.5) < 0.12), :3] = (0.06, 0.2, 0.45)
    road = near < 0.2
    im[road, :3] = (0.1, 0.1, 0.11)
    im[road & (near < 0.016) & (far / 0.24 % 1 > 0.5), :3] = (0.45, 0.45, 0.42)
    im[road & (far > 0.26) & (far < 0.44) & (near / 0.08 % 1 > 0.5), :3] = (0.45, 0.45, 0.42)
    im[np.abs(near - 0.2) < 0.01, :3] = (0.4, 0.33, 0.06)
    im[..., 3] = paint.noise(*im.shape[:2], 0.2, 9)
    return im, (2.5, 2.5)


def _thrown(path):
    """What the turning lamp throws every way about it, as a picture of the whole round."""
    w, h = 2048, 1024
    x, down = np.meshgrid(np.arange(w) / w * 26, (1 - np.arange(h) / h * 2) * 10 + 0.0)
    down = np.arccos(np.clip(-np.sin((np.arange(h) / h - 0.5) * np.pi), -1, 1))[:, None] / (np.pi / 2) * 10 + 0 * x
    r = np.random.default_rng(12).uniform(0, 1, (4, 21, 26))
    i, j = x.astype(int) % 26, down.astype(int)
    kind, hue = r[2][j, i], r[3][j, i]
    u, v = x % 1 - 0.5 - 0.3 * (r[0][j, i] - 0.5), down % 1 - 0.5 - 0.3 * (r[1][j, i] - 0.5)
    on = np.where(kind > 0.8, _moon(u, v, 0.19), _star(u, v, 0.24)) & (kind > 0.3) & (kind < 0.92) & (down > 1.5) & (down < 9.3)
    rgb = np.where((hue > 0.85)[..., None], (0.3, 0.75, 1.0), np.where((hue > 0.6)[..., None], (1.0, 0.35, 0.5), (1.0, 0.72, 0.25)))
    im = bpy.data.images.new(path, w, h, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.dstack([rgb * on[..., None], np.ones((h, w))]).astype(np.float32).ravel())
    return im


def star_lamp(at, power):
    light = bpy.data.lights.new('star lamp', 'POINT')
    light.energy, light.shadow_soft_size, light.use_nodes = power, 0.012, True
    n, link = light.node_tree.nodes, light.node_tree.links.new
    way, parts = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ')
    link(way.outputs['Normal'], parts.inputs[0])

    def math(op, a, b):
        m = n.new('ShaderNodeMath')
        m.operation = op
        for k, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                m.inputs[k].default_value = v
            elif v is not None:
                link(v, m.inputs[k])
        return m.outputs[0]

    u = math('ADD', math('DIVIDE', math('ARCTAN2', parts.outputs[1], parts.outputs[0]), 2 * np.pi), 0.5)
    v = math('ADD', math('DIVIDE', math('ARCSINE', parts.outputs[2], None), np.pi), 0.5)
    uv, art = n.new('ShaderNodeCombineXYZ'), n.new('ShaderNodeTexImage')
    link(u, uv.inputs[0]), link(v, uv.inputs[1]), link(uv.outputs[0], art.inputs[0])
    art.image = _thrown('thrown')
    link(art.outputs[0], n['Emission'].inputs[0])
    o = bpy.data.objects.new('star lamp', light)
    o.location = at
    bpy.context.scene.collection.objects.link(o)


def ball(s, mat, at, r, tall=1.15):
    t, p = np.linspace(0, 2 * np.pi, 25), np.linspace(-np.pi / 2, np.pi / 2, 13)
    spot = lambda a, b: (at[0] + r * np.cos(b) * np.cos(a), at[1] + r * np.cos(b) * np.sin(a), at[2] + r * tall * np.sin(b))
    for a, b in zip(t, t[1:]):
        for c, d in zip(p, p[1:]):
            s.face(mat, [spot(a, c), spot(b, c), spot(b, d), spot(a, d)], [(0, 0)] * 4)


def toy_train(s, line, start):
    """An engine and two wagons of painted wood, heading along the line."""
    wheel = surface('toy wheel', (0.03, 0.03, 0.03), 0.4, soot=0)
    for n, rgb in enumerate(((0.5, 0.03, 0.02), (0.03, 0.14, 0.45), (0.55, 0.36, 0.03))):
        a, b = (np.array(line.interpolate(start - 0.34 * n + d).coords[0]) for d in (0, 0.05))
        turn = np.arctan2(*(b - a)[::-1])
        c, d = np.cos(turn), np.sin(turn)
        at = lambda u, v: (a[0] + c * u - d * v, a[1] + d * u + c * v)
        paint_ = surface(f'toy paint {n}', rgb, 0.25, soot=0)
        s.box(paint_, (*at(0, 0), 0.075), (0.27, 0.13, 0.05 if n == 0 else 0.13), turn)
        if n == 0:
            s.box(paint_, (*at(-0.08, 0), 0.12), (0.1, 0.13, 0.13), turn)
            s.tube(paint_, [(*at(-0.03, 0), 0.165), (*at(0.13, 0), 0.165)], 0.05, 16)
            s.post(wheel, *at(0.09, 0), 0.2, 0.27, 0.02, 12)
        for u in (-0.085, 0.085):
            for v in (-0.07, 0.07):
                s.tube(wheel, [(*at(u, v - 0.012), 0.075), (*at(u, v + 0.012), 0.075)], 0.035, 14)


def nursery(s, name):
    """Two rooms thrown into one; the tracks overhead run along their south side."""
    x = np.linspace(-6, 16, 90)
    edge = np.c_[x, 1.95 - 0.006 * (x - 1) ** 2]
    plan, low = box(0, 0, 10, 5), Polygon([(-6, -9), *edge, (16, -9)]).intersection(box(0, 0, 10, 5))
    walls, floor = surface('star paper', paper(), 0.7, 0.002, soot=0.15), surface('road rug', rug(), 0.95, 0.002, soot=0.15)
    white, trim = surface('nursery ceiling', (0.42, 0.43, 0.46), 0.9, soot=0.4), surface('nursery trim', (0.42, 0.43, 0.42), 0.4, soot=0.1)
    s.slab(plan.buffer(0.2), -0.2, 0, floor)
    s.slab(plan, CEILING, CEILING + 0.2, white)
    s.slab(low, LOW, CEILING + 0.1, white)
    s.slab(plan.buffer(0.2, join_style='mitre').difference(plan.buffer(-0.06, join_style='mitre')), 0, CEILING, walls)
    for y in (0.06, 4.94):
        s.box(trim, (5, y, 0.86), (9.88, 0.03, 0.05))
    s.box(trim, (9.93, 2.5, 0.86), (0.03, 4.88, 0.05))
    green, r = glow('stuck-on stars', (0.25, 1.0, 0.4), 0.55), np.random.default_rng(4)
    for _ in range(90):
        px, py, size, turn = r.uniform(0.2, 9.8), r.uniform(0.2, 4.8), r.uniform(0.03, 0.06), r.uniform(0, 6)
        t = np.arange(10) * np.pi / 5 + turn
        k = size * np.where(np.arange(10) % 2, 0.42, 1.0)
        star = Polygon(np.c_[px + k * np.cos(t), py + k * np.sin(t)])
        top = LOW if low.contains(star) else CEILING
        if top == CEILING and star.distance(low) < 0.02:
            continue
        s.slab(star, top - 0.004, top + 0.01, green)
    line = LineString(edge - (0, 0.5))
    beech, groove = surface('beech', (0.5, 0.31, 0.14), 0.45, soot=0.1), surface('groove', (0.16, 0.085, 0.035), 0.6, soot=0)
    s.strip(beech, line.coords, 0.1, 0, 0.035, plan)
    for off in (-0.055, 0.055):
        s.strip(groove, line.parallel_offset(off).coords, 0.014, 0.03, 0.037, plan)
    for d in np.arange(0.2, line.length, 0.42):
        a, b = (np.array(line.interpolate(d + e).coords[0]) for e in (0, 0.01))
        if plan.contains(box(*(a - 0.2), *(a + 0.2))):
            s.box(groove, (*a, 0.03), (0.008, 0.2, 0.0075), np.arctan2(*(b - a)[::-1]))
    toy_train(s, line, line.project(box(2.75, 1.4, 2.85, 1.5).centroid))
    # The toy station, with the name of the one overhead.
    sx, sy = 3.3, 1.12
    red, pale = surface('toy red', (0.45, 0.03, 0.02), 0.3, soot=0), surface('toy cream', (0.55, 0.5, 0.36), 0.4, soot=0)
    s.box(beech, (sx, sy, 0), (0.95, 0.24, 0.07))
    for k in (-0.4, 0.4):
        s.box(red, (sx + k, sy - 0.04, 0.07), (0.035, 0.035, 0.36))
    s.box(red, (sx, sy - 0.04, 0.42), (0.95, 0.06, 0.2))
    s.box(pale, (sx, sy - 0.1, 0.62), (1.05, 0.24, 0.025))
    w, h, y = 0.9, 0.16, sy - 0.008
    s.face(surface('toy sign', sign(name), 0.4, 0, soot=0), [(sx + w / 2, y, 0.44), (sx - w / 2, y, 0.44), (sx - w / 2, y, 0.44 + h), (sx + w / 2, y, 0.44 + h)], [(0, 0), (1, 0), (1, 1), (0, 1)])
    furniture(s, beech, pale)
    ball(s, surface('balloon', (0.5, 0.02, 0.03), 0.15, soot=0), (4.3, 1.35, LOW - 0.19), 0.16)
    s.tube(pale, [(4.3, 1.35, LOW - 0.37), (4.32, 1.37, 1.1), (4.28, 1.35, 0.75)], 0.002, 5)
    dome, ring = glow('lamp dome', (1.0, 0.72, 0.3), 2.5), surface('lamp base', (0.4, 0.4, 0.42), 0.5, soot=0)
    for cx in (2.5, 7.5):
        s.post(ring, cx, 2.5, CEILING - 0.03, CEILING, 0.15, 32)
        s.post(dome, cx, 2.5, CEILING - 0.09, CEILING - 0.03, 0.12, 32)
        star_lamp((cx, 2.5, CEILING - 0.14), 420)


def furniture(s, beech, pale):
    """A bed under the low ceiling, as under a loft, shelves of books and a box."""
    sheet, quilt = surface('sheet', (0.5, 0.5, 0.52), 0.9, soot=0), surface('quilt', (0.35, 0.09, 0.1), 0.95, soot=0)
    s.box(beech, (6.3, 0.58, 0.16), (2.0, 0.92, 0.16))
    s.box(sheet, (6.3, 0.58, 0.32), (1.9, 0.86, 0.14))
    s.box(quilt, (6.0, 0.59, 0.36), (1.32, 0.95, 0.13))
    s.box(sheet, (7.0, 0.58, 0.46), (0.36, 0.6, 0.09))
    for k, h in ((5.28, 0.62), (7.32, 0.85)):
        s.box(beech, (k, 0.58, 0), (0.05, 0.94, h))
    for z in (0, 0.38, 0.76, 1.14):
        s.box(pale, (4.55, 0.24, z), (0.9, 0.28, 0.025))
    for k in (4.11, 4.99):
        s.box(pale, (k, 0.24, 0), (0.025, 0.28, 1.165))
    r = np.random.default_rng(6)
    for z in (0.03, 0.41, 0.79):
        k = 4.15
        while k < 4.9:
            w, h = r.uniform(0.02, 0.05), r.uniform(0.18, 0.3)
            s.box(surface(f'book {int(r.integers(6))}', tuple(r.uniform(0.02, 0.45, 3)), 0.6, soot=0), (k + w / 2, 0.24, z), (w - 0.004, 0.2, h))
            k += w
    card = surface('cardboard', (0.3, 0.19, 0.1), 0.9, soot=0.1)
    s.box(card, (1.0, 0.55, 0), (0.6, 0.5, 0.42), 0.3)


def sign(name):
    from PIL import Image, ImageDraw, ImageFont

    im = Image.new('RGB', (1350, 240), (226, 214, 182))
    d = ImageDraw.Draw(im)
    d.text((675, 124), name, font=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 150), fill=(120, 20, 14), anchor='mm')
    a = (np.asarray(im, np.float32)[::-1] / 255) ** 2.2
    return np.dstack([a, np.ones(a.shape[:2], np.float32)]).astype(np.float32), (1, 1)
