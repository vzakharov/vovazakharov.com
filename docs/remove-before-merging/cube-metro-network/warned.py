"""Whether a player warned of a train reaches a corner to hide in, and from how far the train is seen.

python3 warned.py [<metres a body must keep clear of the train, 0>], over the 72 km of exact borders in tmp/regions/w2-*.bin, eased by 8 rooms, no stations.
A player keeps to one wall, runs the moment REACT is over, and a room is the tunnel's once the tunnel touches it.
"""
import sys
import numpy as np

from tracks import ease, normals

BODY, RUN, REACT, TRAIN = 0.3, 3.5, 1.0, 14.0  # metres, metres a second, seconds, metres a second (50 km/h)
CLEAR = float(sys.argv[1]) if len(sys.argv) > 1 else 0
WIDE = 1 << 20
lines = [b for a, n in ((0, 1153), (1, 897)) for b in np.fromfile(f'tmp/regions/w2-{a}.bin').reshape(-1, n, 2)]
tracks = [ease(b, 8)[0] for b in lines]
STEP = 2.5  # metres between a track's points


def rooms_by(q, r):
    """The keys of every room within `r` rooms of the track."""
    fine = np.stack([np.interp(np.arange(0, len(q) - 1, 0.25), np.arange(len(q)), q[:, i]) for i in (0, 1)], 1)
    keys = []
    for a in range(-2, 3):
        for b in range(-2, 3):
            room = np.floor(fine).astype(int) + [a, b]
            off = np.maximum(np.maximum(room - fine, fine - room - 1), 0)
            keys.append((room[:, 1] * WIDE + room[:, 0])[(off**2).sum(1) < r * r])
    return np.unique(np.concatenate(keys))


def within(keys, p):
    room = np.floor(p).astype(int)
    k = room[..., 1] * WIDE + room[..., 0]
    return keys[np.minimum(np.searchsorted(keys, k), len(keys) - 1)] == k


turn = np.linspace(0, 2 * np.pi, 16, endpoint=False)
ring = np.stack([np.cos(turn), np.sin(turn)], 1) * BODY / 5


def hides(keys, q, side, reach):
    """At which points of the track a body fits on that side, beside a train that reaches `reach` metres from the middle."""
    out = np.arange(reach + BODY, reach + BODY + 4, 0.1)
    at = q[:, None] + side * normals(q)[:, None] * (out / 5)[None, :, None]
    return within(keys, at[:, :, None] + ring).all(2).any(1)


for name, tunnel, train in (('two tracks, tight', 3.6, 3.5), ('one track, tight', 1.55, 1.45)):
    left, right, bares, seen, total = [], [], [], [], 0
    for q in tracks:
        keys = rooms_by(q, tunnel / 5)
        total += len(q) * STEP
        for side in (1, -1):
            where = np.flatnonzero(hides(keys, q, side, train + CLEAR))
            here = np.arange(where[0], where[-1] + 1)
            k = np.searchsorted(where, here)
            right.append((where[k] - here) * STEP)
            left.append((here - where[np.searchsorted(where, here, 'right') - 1]) * STEP)
            gaps = np.diff(where) * STEP
            bares.append(gaps[gaps > STEP])
        for i in range(0, len(q) - 1, 40):
            for way in (1, -1):
                j = i
                while 0 <= j + way < len(q):
                    t = np.linspace(0, 1, int(np.hypot(*(q[j + way] - q[i])) / 0.1) + 2)[:, None]
                    if not within(keys, q[i] + t * (q[j + way] - q[i])).all():
                        seen.append(abs(j - i) * STEP)
                        break
                    j += way
    left, right = np.concatenate(left), np.concatenate(right)
    bares, seen = np.concatenate(bares), np.array(seen)
    near = np.minimum(left, right)
    bare = near > 0
    print(f'{name}, {total / 1000:.0f} km: a body fits on {100 * (~bare).mean():.1f}% of the wall;',
          f'bare stretches {len(bares)}, one each {2 * total / len(bares):.0f} m of wall,',
          'metres between two corners 50/90/99%', np.quantile(bares, [0.5, 0.9, 0.99]).round(), 'most', bares.max(),
          '| farthest from a corner', near.max(), f'm = {near.max() / RUN:.0f} s')
    print('  on one wall, a bare stretch every', *[f'{2 * total / 1000 / max((bares > over).sum(), 1):.2f} km, over {over} m' for over in (25, 50, 100)],
          '| to the nearest corner from anywhere, s running, 50/90/99%', (np.quantile(near, [0.5, 0.9, 0.99]) / RUN).round(1))
    print('  a train stays in sight from, m: 5/50/95%', np.quantile(seen, [0.05, 0.5, 0.95]).round(),
          '; 140 m or more', f'{100 * (seen >= 140).mean():.0f}%', '; 210 m or more', f'{100 * (seen >= 210).mean():.0f}%')
    for warning in (10, 15):
        # The train comes from the right; the other way is the same in the mirror.
        toward = REACT + right / RUN <= warning - right / TRAIN
        away = REACT + left / RUN <= warning + left / TRAIN
        walks = REACT + near / 1.4 <= warning
        b = bare
        print(f'  {warning} s, from anywhere at all: some way out {100 * (toward | away).mean():.1f}%, either way will do {100 * (toward & away).mean():.1f}%')
        print(f'  {warning} s, of the places with no corner: some way out {100 * (toward | away)[b].mean():.1f}%,',
              f'either way will do {100 * (toward & away)[b].mean():.1f}%, toward the train {100 * toward[b].mean():.1f}%,',
              f'away from it {100 * away[b].mean():.1f}%, walking {100 * walks[b].mean():.1f}%')
        late = [f'{100 * ((s + left / RUN <= warning + left / TRAIN) | (s + right / RUN <= warning - right / TRAIN))[b].mean():.1f}%' for s in (3, 5, 8)]
        print('    started only after 3, 5, 8 s, by the better way:', *late)
