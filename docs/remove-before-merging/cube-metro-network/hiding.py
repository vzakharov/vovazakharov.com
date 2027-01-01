"""Where a body can stand clear of a train in the corners the tunnel's stepped wall leaves.

python3 hiding.py <rooms.ts JSON>, along the tracks draw-track-rooms.py lays (touch, turn 16), stations left out.
Each side of the track counts by itself: crossing in front of a train is no way to hide.
"""
import os
import sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
SOURCE = open(f'{HERE}/draw-track-rooms.py').read()
LAID = SOURCE[: SOURCE.index("im=Image.new('RGB'")]
SIZES = 'TUNNEL,DEEP,LONG,HALL=.9,1.9,7,.7'
assert SIZES in LAID
BODY, RUN, STATION, FINE = 0.3, 3.5, 45, 20  # metres, metres a second, metres, points a room
ROOMS = sys.argv[1]

# Metres from the middle of the track: how far a room is taken, how far a train reaches.
for name, tunnel, train in (
    ('two tracks, as drawn', 4.5, 3.5),
    ('two tracks, tight', 3.6, 3.5),
    ('one track, tight', 1.55, 1.45),
):
    sys.argv = ['x', ROOMS, 'a', 'b', 'touch', '16']
    laid = {'__file__': f'{HERE}/draw-track-rooms.py'}
    exec(LAID.replace(SIZES, f'TUNNEL,DEEP,LONG,HALL={tunnel / 5},1.9,7,.7'), laid)
    taken, wide, high = laid['taken'], laid['WIDE'], laid['HIGH']
    inside = np.repeat(np.repeat(taken, FINE, 0), FINE, 1)
    r = BODY / 5 * FINE
    n = int(np.ceil(r))
    stands = inside.copy()
    for a in range(-n, n + 1):
        for b in range(-n, n + 1):
            if a * a + b * b <= r * r + 1e-9:
                stands &= np.roll(np.roll(inside, a, 0), b, 1)
    away, longest, total = [], 0, 0
    for _, q, at in laid['tracks']:
        d = np.gradient(q, axis=0)
        d /= np.hypot(*d.T)[:, None]
        normal = np.stack([-d[:, 1], d[:, 0]], 1)
        seen = (q > 1.5).all(1) & (q[:, 0] < wide + 0.5) & (q[:, 1] < high + 0.5)
        for m in at.values():
            seen &= abs(np.arange(len(q)) - m) * 2.5 > STATION
        total += seen.sum() * 2.5
        for side in (1, -1):
            out = np.arange(train + BODY, train + BODY + 4, 0.1)
            at_ = np.floor((q[:, None] + side * normal[:, None] * (out / 5)[None, :, None]) * FINE).astype(int)
            fits = stands[
                np.clip(at_[..., 1], 0, stands.shape[0] - 1),
                np.clip(at_[..., 0], 0, stands.shape[1] - 1),
            ].any(1)
            away.append(abs(np.flatnonzero(seen)[:, None] - np.flatnonzero(fits)[None]).min(1) * 2.5)
            bare = 0
            for fit, here in zip(fits, seen):
                bare = bare + 1 if here and not fit else 0
                longest = max(longest, bare * 2.5)
    far = np.concatenate(away)
    print(
        f'{name}: {total:.0f} m of track | a body fits beside the train on {100 * (far == 0).mean():.0f}%'
        f' | longest stretch of one wall with no place {longest:.0f} m'
        f' | farthest from a place {far.max():.0f} m = {far.max() / RUN:.0f} s running'
    )
