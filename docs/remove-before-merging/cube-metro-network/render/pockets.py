"""Can a room tell from its own surroundings that the tracks sealed it off?

Each room floods outward and gives up after so many rooms; the answer is set against a flood from the window's rim,
which no room of an endless floor could ever run. Then the largest pockets, and where the two stations are.
"""
import place

T, L, E, S = place.TAKEN, place.LOST, place.E, place.S


def piece(x, y, most):
    """The rooms reached from (x, y), or None once there are more than `most` or the window ends."""
    seen, stack = {(x, y)}, [(x, y)]
    while stack:
        a, b = stack.pop()
        for nx, ny, way in ((a + 1, b, E[b][a]), (a - 1, b, E[b][a - 1]), (a, b + 1, S[b][a]), (a, b - 1, S[b - 1][a])):
            if not way or (nx, ny) in seen:
                continue
            if not (1 <= nx <= place.WIDE and 1 <= ny <= place.HIGH):
                return None
            if T[ny, nx]:
                continue
            seen.add((nx, ny))
            stack.append((nx, ny))
            if len(seen) > most:
                return None
    return seen


if __name__ == '__main__':
    every = [(x, y) for y in range(1, place.HIGH + 1) for x in range(1, place.WIDE + 1) if not T[y, x]]
    for most in (16, 32, 64, 128):
        wrong = sum((piece(x, y, most) is not None) != bool(L[y, x]) for x, y in every)
        print('giving up after', most, 'rooms:', wrong, 'told wrong of', len(every))
    done, pockets = set(), []
    for x, y in every:
        if L[y, x] and (x, y) not in done:
            pocket = piece(x, y, 999) or {(x, y)}
            done |= pocket
            pockets.append(sorted(pocket))
    for pocket in sorted(pockets, key=len, reverse=True)[:8]:
        print(len(pocket), pocket)
    for n, (hall, sides) in enumerate(place.STATIONS):
        print('station', n, 'hall', hall[0].round(1), hall[-1].round(1), 'tracks at', [q[m].round(1) for q, m in sides])
