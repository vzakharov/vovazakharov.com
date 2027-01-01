"""What stands in the renderings: the tunnel, a station in any of its looks, rooms of floor 20 and of floor 2."""
import os

import numpy as np
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union

import paint
import place
from paint import glow, surface
from shapes import along

BED = -1.0  # the track bed of a sunken track, under the rooms' floor
AXLE, GAUGE = 1.9, 0.7175  # from the middle of the tunnel to one track's middle, and from that to a rail
LAMP = (1.25, 1.42, 1.15)  # floor 20's own light
STEEL = (0.3, 0.29, 0.28)


def tunnel(s, rooms, q, pit=True, lit=(), lamps=26.0, station=None, doors=(), girders=True, strength=420.0, wet=0.35, bulbs=(), roof=None):
    """The track `q` through the rooms it took out of `rooms`: bed, rails, walls, cables and its few lamps.

    `lit` keeps or drops each lamp in turn, and `bulbs` are further ones, each a place on a wall and the way that
    wall runs; `doors` are the places of the service passages' doors.
    """
    hole = place.tunnel(rooms)
    bed = BED if pit else 0.0
    brick = surface('sooty brick', paint.tunnel_wall(), 0.75, 0.006, soot=0.75, high=0.3)
    soffit = surface('tunnel ceiling', paint.concrete_wall(False), 0.85, 0.004, soot=0.9)
    stone = paint.stones('ballast', (0.11, 0.1, 0.09), wet)
    steel, head = surface('rusty steel', (0.09, 0.045, 0.028), 0.6, soot=0.5), surface('rail head', (0.45, 0.44, 0.42), 0.22, metal=1, soot=0.1)
    rubber = surface('cable', (0.02, 0.02, 0.022), 0.45, soot=0.3)
    wood, cover = surface('sleeper', (0.05, 0.038, 0.028), 0.8, soot=0.5), surface('live rail cover', (0.3, 0.2, 0.05), 0.6, soot=0.7)
    ground = hole if station is None else hole.difference(station)
    s.slab(ground, bed - 0.2, bed, stone)
    s.slab(ground if roof is None else ground.difference(roof), place.CEILING, place.CEILING + 0.2, soffit)
    for off in (-AXLE, AXLE):
        mid = place.beside(q, off)
        for p, a in along(mid, 0.65):
            if hole.contains(Point(p)):
                s.box(wood, (*p, bed - 0.08), (0.25, 2.4, 0.14), a)
        for rail in (-GAUGE, GAUGE):
            line = place.beside(mid, rail)
            s.strip(steel, line, 0.07, bed + 0.06, bed + 0.075, hole)
            s.strip(steel, line, 0.012, bed + 0.075, bed + 0.19, hole)
            s.strip(head, line, 0.034, bed + 0.19, bed + 0.225, hole)
        live = place.beside(mid, -1.35 * np.sign(off))
        s.strip(cover, live, 0.09, bed + 0.28, bed + 0.31, hole)
        s.strip(steel, live, 0.035, bed + 0.1, bed + 0.24, hole)
    if girders:
        for p, a in along(q, 4.0, 1.0):
            across = np.array([-np.sin(a), np.cos(a)])
            span = LineString([p - 14 * across, p + 14 * across]).intersection(ground)
            for part in getattr(span, 'geoms', [span]):
                if part.length > 0.5 and part.distance(Point(p)) < 0.01:
                    s.strip(steel, part.coords, 0.13, place.CEILING - 0.03, place.CEILING, hole)
                    s.strip(steel, part.coords, 0.012, place.CEILING - 0.26, place.CEILING, hole)
                    s.strip(steel, part.coords, 0.11, place.CEILING - 0.29, place.CEILING - 0.26, hole)
    far = ground.buffer(-0.02)
    openings = unary_union([Point(d).buffer(0.9) for d in doors]) if len(doors) else Point(0, 999).buffer(0.1)
    for n, h in enumerate((1.5, 1.57, 1.66, 1.74)):
        rim = ground.buffer(-0.1 - 0.02 * (n % 2), join_style='mitre').boundary.difference(openings)
        if station is not None:
            rim = rim.difference(station.buffer(0.6))
        for part in getattr(rim, 'geoms', [rim]):
            c = np.array(part.segmentize(1.0).coords)
            if len(c) > 2:
                sag = 0.03 * np.sin(np.arange(len(c)) * 2.1 + n)
                s.tube(rubber, np.c_[c, h + sag], (0.022, 0.03, 0.018, 0.035)[n], 6)
    bulb, cage = glow('tunnel lamp', (1.0, 0.56, 0.22), strength), surface('lamp cage', (0.03, 0.03, 0.03), 0.5)
    lit, hung = list(lit) or [True], list(bulbs)
    for n, (p, a) in enumerate(along(q, lamps, lamps / 2)):
        if not lit[n % len(lit)] or not far.contains(Point(p)):
            continue
        side = np.array([-np.sin(a), np.cos(a)]) * (1 if n % 2 else -1)
        hit = LineString([p, p + 12 * side]).intersection(ground.boundary)
        if hit.is_empty:
            continue
        w = min(getattr(hit, 'geoms', [hit]), key=lambda g: g.distance(Point(p)))
        w = np.array(w.coords[0]) - 0.14 * side
        hung.append((*w, a))
    for x, y, a in hung:
        s.box(bulb, (x, y, 2.14), (0.24, 0.1, 0.1), a)
        s.box(cage, (x, y, 2.24), (0.32, 0.2, 0.03), a)
    return hole, brick


def walls(s, rooms, bound, maze=None, foot=0.0, opened=(), look=None, only=None):
    """The walls about `rooms`: `bound` is the face to the tunnel, `look` a surface by place where it differs."""
    joined = {}
    for kind, ones in place.walls(rooms, opened).items():
        for shape, low, top in ones:
            if only is not None and not shape.intersects(only):
                continue
            mat = bound if kind == 'bound' else maze
            if mat is None:
                continue
            if look is not None:
                mat = look(shape) or mat
            joined.setdefault((mat, foot if low == 0 else low, top), []).append(shape)
    # Walls that meet are one solid: two faces in one place would come out black.
    for (mat, low, top), shapes in joined.items():
        s.slab(unary_union(shapes), low, top, mat)


def steps(s, door, way, bed=BED, wide=1.1):
    """A service passage's steps from a doorway down to the track bed, with a rail; `way` is where they go."""
    tread = surface('steps', (0.2, 0.19, 0.17), 0.7, soot=0.6)
    bar = surface('handrail', (0.5, 0.36, 0.03), 0.45, soot=0.5)
    way = np.asarray(way, float)
    side = np.array([-way[1], way[0]])
    door = np.asarray(door, float)
    turn = np.arctan2(way[1], way[0])
    n = 5
    for i in range(n):
        d = 0.06 + 0.14 + 0.28 * i + (0.5 if i else 0.25)
        top = -i * (-bed / n)
        s.box(tread, (*(door + way * d), bed), (0.78 if i == 0 else 0.28, wide, top - bed), turn)
    for k in (-1, 1):
        a = door + way * 0.2 + side * k * wide / 2
        b = door + way * (0.9 + 0.28 * n) + side * k * wide / 2
        s.tube(bar, [(*a, bed), (*a, 0.95), (*b, bed + 0.95), (*b, bed)], 0.022, 8)


def crossing(s, a, b, bed=BED, wide=1.0):
    """Boards laid level with the rails from one door to the other."""
    wood = surface('crossing boards', (0.1, 0.075, 0.05), 0.75, soot=0.6)
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    turn = np.arctan2(d[1], d[0])
    for i, t in enumerate(np.arange(0.1, np.linalg.norm(b - a), 0.21)):
        skew = 0.03 * np.sin(i * 12.9)
        s.box(wood, (*(a + d * t), bed), (0.19, wide + skew, 0.2 + 0.006 * np.sin(i * 7.7)), turn)


def maze_rooms(s, rooms, lamp=50.0, dead=()):
    """Floor, ceiling and tubes of rooms of floor 20 as it is today."""
    floor = surface('granite', paint.flags(), 0.34, 0.002, soot=0.45)
    soffit = surface('black soffit', (0.11, 0.105, 0.09), 0.8, soot=0.6)
    tube = glow('tube', LAMP, lamp)
    tray = surface('lamp tray', (0.2, 0.2, 0.18), 0.5)
    plan = unary_union([place.room(x, y) for x, y in rooms if not place.TAKEN[y, x]])
    s.slab(plan, -0.2, 0, floor)
    s.slab(plan, place.CEILING, place.CEILING + 0.2, soffit)
    for x, y in rooms:
        if place.TAKEN[y, x] or (x, y) in dead:
            continue
        a, b, _, _ = place.room(x, y).bounds
        for i in (1.25, 3.75):
            for j in (1.25, 3.75):
                s.box(tube, (a + i, b + j, place.CEILING - 0.1), (1.5, 0.05, 0.04))
                s.box(tray, (a + i, b + j, place.CEILING - 0.055), (1.56, 0.12, 0.05))


def office(s, plan, seed=2, lamp=26.0, keep=None, dead=0.08):
    """Floor 2 in `plan`: carpet, papered walls are the caller's, grid ceiling, troffers, and its furniture."""
    r = np.random.default_rng(seed)
    carpet = surface('carpet', paint.flags(0.5, (0.045, 0.075, 0.115), (0.036, 0.06, 0.095), 0.002), 0.95, 0.001, soot=0.35)
    top = surface('office ceiling', paint.office_ceiling(), 0.9, 0.006, soot=0.25)
    troffer = glow('troffer', (1.2, 1.34, 1.22), lamp)
    s.slab(plan, -0.2, 0.004, carpet)
    s.slab(plan, place.CEILING, place.CEILING + 0.2, top)
    a, b, c, d = plan.bounds
    for x in np.arange(a + 1.25, c, 2.5):
        for y in np.arange(b + 1.25, d, 2.5):
            if plan.buffer(-0.5).contains(Point(x, y)) and r.uniform() > dead:
                s.box(troffer, (x, y, place.CEILING - 0.012), (0.56, 1.16, 0.01))
    beige, grey, dark = surface('beige', (0.34, 0.31, 0.25), 0.55, soot=0.3), surface('grey steel', (0.16, 0.17, 0.17), 0.45, soot=0.3), surface('dark plastic', (0.02, 0.02, 0.023), 0.5)
    cloth, screen = surface('pin board', (0.17, 0.075, 0.045), 0.95, soot=0.2), glow('static', (0.5, 0.62, 0.72), 1.2)
    wood, notes = surface('desk', (0.42, 0.27, 0.12), 0.5, soot=0.2), [surface('note', c, 0.9, soot=0) for c in ((0.62, 0.55, 0.05), (0.6, 0.6, 0.56))]
    for x in np.arange(a + 1.7, c - 1.2, 3.1):
        for y in np.arange(b + 1.7, d - 1.2, 2.9):
            spot = box(x - 1.1, y - 1.1, x + 1.1, y + 1.1)
            if not plan.contains(spot) or (keep is not None and spot.distance(keep) < 0.1) or r.uniform() < 0.15:
                continue
            s.box(wood, (x, y, 0.7), (1.6, 0.75, 0.035))
            for k in (-0.76, 0.76):
                s.box(grey, (x + k, y, 0), (0.04, 0.68, 0.7))
            if r.uniform() < 0.55:
                s.box(cloth, (x, y + 0.42, 0.06), (1.7, 0.05, 1.25))
                for note in notes:
                    s.box(note, (x + r.uniform(-0.7, 0.7), y + 0.42, r.uniform(0.85, 1.1)), (0.16, 0.06, 0.16))
            else:
                s.box(grey, (x - 0.62, y + 0.9, 0), (0.46, 0.5, 1.3))
            s.box(dark, (x + 0.3, y + 0.2, 0.735), (0.22, 0.18, 0.02))
            s.box(dark, (x + 0.3, y + 0.22, 0.75), (0.05, 0.03, 0.14))
            s.box(dark, (x + 0.3, y + 0.2, 0.86), (0.54, 0.035, 0.33))
            for k in (-1, 1):
                s.box(screen if r.uniform() < 0.7 else dark, (x + 0.3, y + 0.2 + 0.019 * k, 0.875), (0.5, 0.004, 0.29))
            s.box(beige, (x + 0.28, y - 0.16, 0.735), (0.42, 0.15, 0.02))
            turn, cx, cy = r.uniform(-0.9, 0.9), x + 0.2 + r.uniform(-0.3, 0.3), y - 0.75
            s.post(dark, cx, cy, 0.05, 0.45, 0.03, 8)
            s.box(dark, (cx, cy, 0.03), (0.5, 0.06, 0.04), turn)
            s.box(dark, (cx, cy, 0.03), (0.06, 0.5, 0.04), turn)
            s.box(dark, (cx, cy, 0.45), (0.46, 0.46, 0.07), turn)
            s.box(dark, (cx + 0.24 * np.sin(turn), cy - 0.24 * np.cos(turn), 0.55), (0.42, 0.05, 0.45), turn)
    return beige, grey, dark
