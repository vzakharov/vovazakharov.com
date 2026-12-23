"""How busy a quiet route gets when it is raced over and over.

Twenty routes of 18 gates, one per layer, all silent on the opening phrase, are
raced and learnt on every word. Traffic is the spikes a gate sends with nobody
racing. With way=redrawn the routes get just as many lessons, each of them in
freshly drawn directions.

`toll` is what running into a spike costs, in clear gates' crossing times: a gate
that sends n spikes takes 1 + toll * n of them, and a run as long as its gates
together. Somebody on a clear route says each word, so a run held up to twice its
time teaches on every other word. options: eta, seed, way, toll.
"""

from lessons import *

o = options(eta=0.3, seed=1, way="same", toll=0.0)
EXPERIMENT = "toll route" if o["toll"] else {"same": "route", "redrawn": "redrawn route"}[o["way"]]
g = torch.Generator().manual_seed(o["seed"])
redraws = torch.Generator().manual_seed(1000 + o["seed"])
die = torch.Generator().manual_seed(2000 + o["seed"])
coin = torch.Generator().manual_seed(3000 + o["seed"])
ROUTES = 20
AWAY = [passage(300_000 + 7000 * k, 200) for k in range(10)]


def traffic(places, gates):
    return torch.stack([sent(p)[0][gates].abs() for p in places]).mean().item()


def finished(x):
    """Which of the raced gates are on a route whose run ends in this word, 1 or 0, and how long a run takes."""
    takes = crossing(sent(x)[0][raced].abs().view(len(GATES), ROUTES).mean(0), o["toll"])
    return (torch.rand(ROUTES, generator=coin) < 1 / takes).float().repeat(len(GATES)), takes.mean().item()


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
x, race, lessons, takes = TITLE, [TITLE], 0, 1.0
for t in range(201):
    if t in (0, 10, 30, 60, 100, 150, 200):
        show(
            exp=EXPERIMENT, eta=o["eta"], seed=o["seed"], raced=t, traffic=traffic(race, raced), spared=traffic(race, spared),
            away=traffic(AWAY, raced), surprise=surprise(), says=speak(),
            **({"toll": o["toll"], "lessons": lessons, "takes": takes} if o["toll"] else {}),
        )
    if o["way"] == "redrawn":
        m[0, raced] = directions(redraws)
    laid = m
    if o["toll"]:
        ended, takes = finished(x)
        laid = m.clone()
        laid[0, raced] *= ended
        lessons += int(ended.sum()) // len(GATES)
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
