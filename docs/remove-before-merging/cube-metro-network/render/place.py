"""The real stretch of floor 20 the renderings stand in: the blank's window with its tracks laid, as shapes in metres.

It runs the first half of ../draw-track-rooms.py, which lays them, so the drawings and the renderings are of one
place. East is x and north is y, from the window's north-west corner; a room is 5 m a side.
"""
import os
import sys

import numpy as np
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
ROOM, WALL, CEILING = 5.0, 0.12, 2.3  # a room's side, a wall's thickness and a ceiling, as the game has them
CUT = (0.274, 1.244, 2.1)  # where a doorway is cut along its wall from the north or west end, and its head
EDGE = 3.45  # from the middle of the two tracks to a platform's edge


def laid():
    """What ../draw-track-rooms.py knows once its tracks are laid and before it draws."""
    source = open(f'{os.path.dirname(HERE)}/draw-track-rooms.py').read()
    argv, sys.argv = sys.argv, ['x', 'tmp/regions/rooms.json', '', '', 'touch', '16']
    of = {'__name__': 'laid'}
    exec(source[: source.index('im=Image.new')], of)
    sys.argv = argv
    return of


OF = laid()
TAKEN, LOST, E, S, R = (OF[k] for k in ('taken', 'lost', 'E', 'S', 'R'))
WIDE, HIGH = OF['WIDE'], OF['HIGH']


def metres(points):
    """Points given in the window's own rooms, the first being 1, in metres."""
    p = (np.asarray(points, float) - 1) * ROOM
    return p * (1, -1)


TRACKS = [metres(q) for _, q, _ in OF['tracks']]  # blue, red, green
STATIONS = [(metres(hall), [(metres(q), m) for q, m in sides]) for hall, sides in OF['stations']]


def room(x, y):
    """Room (x, y) of the window as a square."""
    return box((x - 1) * ROOM, -y * ROOM, x * ROOM, -(y - 1) * ROOM)


def beside(q, off):
    """The track `q` moved `off` metres to its side."""
    d = np.gradient(q, axis=0)
    d /= np.hypot(*d.T)[:, None]
    return q + off * np.stack([-d[:, 1], d[:, 0]], 1)


def within(centre, reach):
    """Rooms of the window within `reach` metres of a point."""
    cx, cy = centre[0] / ROOM + 1, -centre[1] / ROOM + 1
    n = reach / ROOM + 1
    return [
        (x, y)
        for y in range(max(1, int(cy - n)), min(HIGH, int(cy + n) + 1))
        for x in range(max(1, int(cx - n)), min(WIDE, int(cx + n) + 1))
    ]


def walls(rooms, opened=()):
    """The walls about `rooms`, as boxes by kind, each with its foot and head.

    'maze' is between two rooms still there, 'bound' between one and the tunnel. Every pair of rooms in `opened`
    has a doorway cut between them whatever the maze says.
    """
    out = {'maze': [], 'bound': []}
    for x, y in rooms:
        for way, nx, ny in ((E[y][x], x + 1, y), (S[y][x], x, y + 1)):
            n = int(TAKEN[y, x]) + int(TAKEN[ny, nx])
            door = ((x, y), (nx, ny)) in opened or ((nx, ny), (x, y)) in opened
            if n == 2 or (n == 0 and way == 1 and not door):
                continue
            upright = nx > x
            at = (x if upright else y) * ROOM * (1 if upright else -1)
            start = ((y if upright else x) - 1) * ROOM
            spans = [(0, ROOM, 0, CEILING)]
            if door or (n == 0 and way == 2):
                a, b, head = CUT
                spans = [(0, a, 0, CEILING), (b, ROOM, 0, CEILING), (a, b, head, CEILING)]
            for a, b, foot, top in spans:
                a, b = start + a - (a == 0) * WALL / 2, start + b + (b == ROOM) * WALL / 2
                shape = box(at - WALL / 2, -b, at + WALL / 2, -a) if upright else box(a, at - WALL / 2, b, at + WALL / 2)
                out['bound' if n else 'maze'].append((shape, foot, top))
    return out


def tunnel(rooms):
    """The rooms among `rooms` that the tracks took, as one shape."""
    return unary_union([room(x, y) for x, y in rooms if TAKEN[y, x]])


def station(n, half=35.0, room_back=True):
    """Station `n`: for each of its two lines the stretch of track at it, and the ground of platforms and hall."""
    hall, sides = STATIONS[n]
    centre = hall[len(hall) // 2]
    rooms = [(x, y) for x, y in within(centre, 120) if TAKEN[y, x]]
    lines = []
    for q, m in sides:
        steps = int(round(half / 2.5))
        lines.append(q[max(0, m - steps) : m + steps + 1])
    near = unary_union([LineString(l).buffer(14, cap_style='flat') for l in lines] + [LineString(hall).buffer(6)])
    pits = unary_union([LineString(q).buffer(EDGE) for q, _ in sides])
    # Whole rooms, so that a platform ends at a wall wherever there is one.
    ground = unary_union([room(x, y) for x, y in rooms if room(x, y).intersection(near).area > 1])
    return hall, lines, ground.difference(pits)


if __name__ == '__main__':
    # How wide the tunnel gets, wall to wall, square across the track, stations left out.
    every = tunnel([(x, y) for y in range(1, HIGH + 1) for x in range(1, WIDE + 1)])
    halls = [p for hall, sides in STATIONS for p in (hall[0], hall[-1])]
    wide = []
    for q in TRACKS:
        left, right = beside(q, 30), beside(q, -30)
        for p, a, b in zip(q[::2], left[::2], right[::2]):
            if min(np.hypot(*(p - h)) for h in halls) < 45 or not every.contains(Point(p)):
                continue
            cut = LineString([a, b]).intersection(every)
            parts = getattr(cut, 'geoms', [cut])
            wide.append(next(part.length for part in parts if part.distance(Point(p)) < 0.01))
    print('tunnel, wall to wall, m: 5/25/50/75/95% =', np.percentile(wide, [5, 25, 50, 75, 95]).round(1), 'of', len(wide))
