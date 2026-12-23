"""How busy a quiet route gets when it is raced over and over.

Twenty routes of 18 gates, one per layer, all silent on the opening phrase, are
raced and learnt on every word. Traffic is the spikes a gate sends with nobody
racing. With way=redrawn the routes get just as many lessons, each of them in
freshly drawn directions. options: eta, seed, way.
"""

from lessons import *

o = options(eta=0.3, seed=1, way="same")
EXPERIMENT = {"same": "route", "redrawn": "redrawn route"}[o["way"]]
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
raced, spared = [], []
for i in GATES:
    silent = edge[i] + (calm[edge[i] : edge[i + 1]] == 0).nonzero()[:, 0]
    pick = silent[torch.randperm(len(silent), generator=g)[: 2 * ROUTES]]
    raced.append(pick[:ROUTES])
    spared.append(pick[ROUTES:])
raced, spared = torch.cat(raced), torch.cat(spared)
m = torch.zeros(1, TOTAL)
m[0, raced] = directions(g)
x, race = TITLE, [TITLE]
for t in range(201):
    if t in (0, 10, 30, 60, 100, 150, 200):
        show(
            exp=EXPERIMENT, eta=o["eta"], seed=o["seed"], raced=t, traffic=traffic(race, raced), spared=traffic(race, spared),
            away=traffic(AWAY, raced), surprise=surprise(), says=speak(),
        )
    if o["way"] == "redrawn":
        m[0, raced] = directions(redraws)
    spiking()
    arrived = arrive(last(x)[0], die)
    # `learn` reads what the last pass heard, so the raced pass comes after.
    spiking(m)
    last(x)
    learn(m, o["eta"])
    x = torch.cat([x, arrived[None, None]], 1)
    if x.shape[1] > TITLE.shape[1] + 10:
        x, race = TITLE, []
    race = (race + [x])[-10:]
