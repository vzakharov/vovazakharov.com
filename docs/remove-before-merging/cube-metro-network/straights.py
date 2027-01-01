"""Where the tunnel's wall is bare: by how the track lies to the grid of rooms, and by how hard it bends.

python3 straights.py, over the same 72 km and the same tight two-track tunnel as warned.py, whose opening lines it runs.
"""
import os
import sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = open(f'{HERE}/warned.py').read()
sys.argv = ['x']
exec(SOURCE[: SOURCE.index('for name, tunnel, train in')])
from tracks import radii

TUNNEL, REACH = 3.6, 3.5  # metres from the middle: how far a room is taken, how far a train reaches
angles, bends, bares, long, runs = [], [], [], [], []
for q in tracks:
    keys = rooms_by(q, TUNNEL / 5)
    d = np.gradient(q, axis=0)
    d /= np.hypot(*d.T)[:, None]
    normal = np.stack([-d[:, 1], d[:, 0]], 1)
    a = np.degrees(np.arctan2(np.abs(d[:, 1]), np.abs(d[:, 0])))
    a, r = np.minimum(a, 90 - a), radii(q)
    for side in (1, -1):
        out = np.arange(REACH + BODY, REACH + BODY + 4, 0.1)
        at = q[:, None] + side * normal[:, None] * (out / 5)[None, :, None]
        fits = within(keys, at[:, :, None] + ring).all(2).any(1)
        where = np.flatnonzero(fits)
        here = np.arange(where[0], where[-1] + 1)
        angles.append(a[here])
        bends.append(r[here])
        bares.append(~fits[here])
        for i in np.flatnonzero(np.diff(where) * STEP > 25):
            long.append((where[i + 1] - where[i]) * STEP)
            long[-1] = (long[-1], a[where[i] : where[i + 1] + 1].mean())
    for limit in (5, 10, 15):
        edges = np.diff(np.concatenate([[0], (a < limit).astype(int), [0]]))
        runs += [(limit, n * STEP) for n in np.flatnonzero(edges == -1) - np.flatnonzero(edges == 1)]
angles, bends, bares = map(np.concatenate, (angles, bends, bares))
km = len(angles) * STEP / 2000
for what, of, cuts in (('degrees off the grid', angles, (0, 2, 5, 10, 20, 45.1)), ('m of bend radius', bends, (0, 150, 400, 1000, 1e9))):
    for low, high in zip(cuts, cuts[1:]):
        m = (of >= low) & (of < high)
        print(f'{low}-{high:.0f} {what}: {100 * m.mean():.0f}% of the track, bare {100 * bares[m].mean():.1f}%,',
              f'{100 * bares[m].sum() / bares.sum():.0f}% of all bare wall')
print('bare stretches over 25 m, each with its mean angle:', [(float(m), round(float(t), 1)) for m, t in sorted(long, reverse=True)])
for limit in (5, 10, 15):
    of = np.array([m for a, m in runs if a == limit])
    print(f'within {limit} degrees of the grid: {100 * (angles < limit).mean():.0f}% of the track;',
          *[f'a run over {m} m once in {km / (of >= m).sum():.1f} km,' for m in (50, 100)], f'the longest {of.max():.0f} m')
