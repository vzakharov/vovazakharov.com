"""How busy a quiet route gets when it is raced over and over.

Twenty routes of 18 gates, one per layer, all silent on the opening phrase, are
raced and learnt on every word. Traffic is the spikes a gate sends with nobody
racing. With way=redrawn the routes get just as many lessons, each of them in
freshly drawn directions.

With `shut` above 0, a gate carrying more than that many times its usual traffic
lets no racer in. With then=stay its racers are simply kept out of it, and with
then=move they take another silent gate of its layer for good. options: eta,
seed, way, shut, then.
"""

from closing import watcher
from lessons import *

o = options(eta=0.3, seed=1, way="same", shut=0.0, then="stay")
EXPERIMENT = {"same": "route", "redrawn": "redrawn route"}[o["way"]]
if o["shut"]:
    EXPERIMENT = f"shut route, then {o['then']}"
watch = watcher(o["shut"]) if o["shut"] else None
g = torch.Generator().manual_seed(o["seed"])
redraws = torch.Generator().manual_seed(1000 + o["seed"])
die = torch.Generator().manual_seed(2000 + o["seed"])
ROUTES = 20
AWAY = [passage(300_000 + 7000 * k, 200) for k in range(10)]


def traffic(places, gates):
    return torch.stack([sent(p)[0][gates].abs() for p in places]).mean().item()


def directions(drawn):
    return torch.randint(0, 2, (len(raced),), generator=drawn) * 2.0 - 1


calm, _ = sent(TITLE)
raced, spared, fresh = [], [], []
for i in GATES:
    silent = edge[i] + (calm[edge[i] : edge[i + 1]] == 0).nonzero()[:, 0]
    pick = silent[torch.randperm(len(silent), generator=g)]
    raced.append(pick[:ROUTES])
    spared.append(pick[ROUTES : 2 * ROUTES])
    fresh.append(pick[2 * ROUTES :].tolist())
raced, spared = torch.cat(raced), torch.cat(spared)
m = torch.zeros(1, TOTAL)
m[0, raced] = directions(g)
x, race, moves = TITLE, [TITLE], 0
for t in range(201):
    if t in (0, 10, 30, 60, 100, 150, 200):
        show(
            exp=EXPERIMENT, eta=o["eta"], seed=o["seed"], raced=t, traffic=traffic(race, raced), spared=traffic(race, spared),
            away=traffic(AWAY, raced), surprise=surprise(), says=speak(),
            **({"shut": o["shut"], "closed": int(closed[raced].sum()) if t else 0, "moves": moves} if o["shut"] else {}),
        )
    if o["way"] == "redrawn":
        m[0, raced] = directions(redraws)
    laid = m
    if watch:
        closed = watch(t + 1, x)
        if o["then"] == "move":
            for k in closed[raced].nonzero()[:, 0].tolist():
                layer = k // ROUTES
                if fresh[layer]:
                    m[0, raced[k]] = 0
                    raced[k] = fresh[layer].pop()
                    m[0, raced[k]] = directions(g)[k]
                    moves += 1
        laid = m * ~closed
    spiking()
    arrived = arrive(last(x)[0], die)
    # `learn` reads what the last pass heard, so the raced pass comes after.
    spiking(laid)
    last(x)
    learn(laid, o["eta"])
    x = torch.cat([x, arrived[None, None]], 1)
    if x.shape[1] > TITLE.shape[1] + 10:
        x, race = TITLE, []
    race = (race + [x])[-10:]
