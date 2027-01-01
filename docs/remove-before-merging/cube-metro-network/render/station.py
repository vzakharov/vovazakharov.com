"""A station where two lines turn away from each other: its curved platforms and the hall between, in a look of looks.py."""
import numpy as np
from shapely.geometry import LineString, Point
from shapely.ops import unary_union

import place
import sets
from paint import surface
from shapes import along


def bench(s, p, turn):
    """The game's own bench: boards on two black feet."""
    wood, feet = surface('bench', (0.3, 0.14, 0.035), 0.5, soot=0.3), surface('bench feet', (0.015, 0.015, 0.015), 0.5)
    c, d = np.cos(turn), np.sin(turn)
    at = lambda a, b: (p[0] + c * a - d * b, p[1] + d * a + c * b)
    for b in (-0.17, 0, 0.17):
        s.box(wood, (*at(0, b), 0.44), (1.5, 0.14, 0.04), turn)
    for h in (0.62, 0.8):
        s.box(wood, (*at(0, 0.27), h), (1.5, 0.035, 0.13), turn)
    for a in (-0.55, 0.55):
        s.box(feet, (*at(a, 0), 0), (0.07, 0.42, 0.44), turn)
        s.box(feet, (*at(a, 0.3), 0.3), (0.05, 0.04, 0.66), turn)


def station(s, n, look, strength=120.0, alive=None, half=35.0):
    """Station `n`, built; returns its ground, what its ceiling covers, and what its walls are made of."""
    hall, lines, ground = place.station(n, half)
    s.slab(ground, sets.BED, 0.0, look['floor'], surface('platform face', (0.13, 0.125, 0.11), 0.7, soot=0.8))
    over = unary_union([ground] + [LineString(q).buffer(place.EDGE + 0.05, cap_style='flat') for q in lines])
    s.slab(over, place.CEILING, place.CEILING + 0.2, look['ceiling'])
    for q in lines:
        line = LineString(q)
        for a, b, mat in look['edge']:
            a, b = (line.buffer(place.EDGE + d, cap_style='flat') for d in (a, b))
            s.slab(b.difference(a).intersection(ground), 0, 0.005, mat)
    inside, r = ground.buffer(-0.35), np.random.default_rng(7)
    sides = [(q, off) for q in lines for off in (-1, 1)]
    runs = [place.beside(q, off * (place.EDGE + 2.6)) for q, off in sides] + [hall]
    look['lamps'](s, runs, inside, strength, alive or (lambda p: r.uniform() > 0.1))
    room = ground.buffer(-1.3)
    for q, off in sides:
        for p, a in along(place.beside(q, off * (place.EDGE + 1.55)), 5.0, 2.5):
            if room.contains(Point(p)):
                look['column'](s, p, a)
        for p, a in along(place.beside(q, off * (place.EDGE + 3.9)), 9.0, 4.0):
            if look['bench'] and inside.contains(Point(p).buffer(0.9)):
                bench(s, p, a + (0 if off > 0 else np.pi))
    return ground, over, look['wall']


def look_of(ground, wall):
    """Walls that touch a station's ground are its own; the rest stay the tunnel's."""
    near = ground.buffer(0.15)
    return lambda shape: wall if shape.intersection(near).area > 0.3 * shape.area else None
