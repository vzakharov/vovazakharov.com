"""Choose strings on the sounding guitar. Number 1 is the highest string."""

from itertools import combinations

E = (64, 59, 55, 50, 45, 40)
CS = (61, 56, 52, 47, 42, 37)
DROP_A = (43, 38, 33, 28, 21)


def strings(group, bar, offset, pitches, tuning):
    """Keep the repeated figures in one position, with room for notes to ring."""
    if tuning == DROP_A:
        return (
            {
                21: 5,
                24: 5,
                26: 5,
                28: 4,
                33: 3,
                35: 3,
                36: 3,
                38: 2,
                40: 2,
                43: 1,
                45: 1,
                47: 1,
                48: 1,
            }[pitches[0]],
        )
    if group == "Guitar I" and bar <= 32:
        # Pick across the three treble strings. Shift down on the final
        # descending figure, with the highest pair together on string 1.
        if bar % 8 == 0:
            return ((1, 1, 2, 2, 3, 4)[offset // 4],)
        return (offset // 4 % 3 + 1,)
    if group in ("Guitar II", "Low double"):
        root = pitches[0]
        # On the down-tuned guitar fret the high B at the third fret,
        # muting string 3 to avoid a stretch from frets 3 to 7.
        if pitches == (40, 47, 52, 59):
            return (6, 5, 4, 3) if tuning == E else (6, 5, 4, 2)
        if pitches == (47, 52, 59):
            return (5, 4, 3) if tuning == E else (5, 4, 2)
        if root <= 50 and pitches[1:] in [(root + 7,), (root + 7, root + 12)]:
            bass = 6 if root < 45 else 5
            return tuple(bass - i for i in range(len(pitches)))
        # Make the D to E suspension a single small hand movement.
        if 44 <= bar <= 47:
            voicings = {
                (62, 65): (3, 2),
                (62, 64): (3, 2),
                (57, 64): (4, 2),
                (60, 67): (3, 1),
                (57, 60, 64): (4, 3, 2),
            }
            if pitches in voicings:
                return voicings[pitches]
        if pitches in ((50, 57, 62, 65), (48, 55, 60, 64)):
            return (5, 4, 3, 2)
    if group == "Guitar I" and 37 <= bar <= 44:
        if pitches == (53, 65):
            return (5, 2)
        if pitches == (64,):
            return (2,)
    lead = group == "Guitar I" and bar >= 65
    if lead:
        if pitches in ((64, 71), (67, 71)):
            return (3, 2)
        if len(pitches) == 1:
            return (1 if pitches[0] >= 74 else 2 if pitches[0] >= 69 else 3,)
    target = (8 if tuning == E else 11) if lead else (2 if tuning == E else 5)
    options = []
    for order in combinations(range(len(tuning), 0, -1), len(pitches)):
        frets = [p - tuning[s - 1] for p, s in zip(pitches, order)]
        if min(frets) < 0 or max(frets) > 20:
            continue
        pressed = [n for n in frets if n]
        spread = max(pressed) - min(pressed) if pressed else 0
        if spread > 4:
            continue
        gaps = order[0] - order[-1] + 1 - len(order)
        score = sum(abs(n - target) if n or lead else 0.6 for n in frets)
        score += 1.65 * spread + 2.4 * gaps + (6 if spread > 3 else 0)
        options.append((score, order))
    if not options:
        raise ValueError(f"No reachable fingering for {pitches} on {tuning}")
    return min(options)[1]


def fingering(group, bars, tuning):
    previous = {}
    tab = []
    for bar, measure in enumerate(bars, 1):
        fingered = []
        for length, notes, tied, ends, offset in measure:
            if tied:
                assert tied == set(notes)
                order = tuple(previous[p] for p in notes)
            elif notes:
                order = strings(group, bar, offset, tuple(notes), tuning)
            else:
                order = ()
            previous = dict(zip(notes, order, strict=True))
            frets = [n - tuning[s - 1] for n, s in previous.items()]
            assert all(0 <= f <= 20 for f in frets), (group, bar, notes, order, frets)
            fingered.append((length, previous, tied, ends))
        tab.append(fingered)
    return tab
