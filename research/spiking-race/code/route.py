"""How busy a quiet route gets when it is raced over and over.

Twenty routes of 18 gates, one per layer, all silent on the opening phrase, are
raced and learnt on every word. Traffic is the spikes a gate sends with nobody
racing. options: eta, seed.
"""

from lessons import *

o = options(eta=0.3, seed=1)
g = torch.Generator().manual_seed(o["seed"])
ROUTES = 20
AWAY = [passage(300_000 + 7000 * k, 200) for k in range(10)]


def traffic(places, gates):
    return torch.stack([sent(p)[0][gates].abs() for p in places]).mean().item()


calm, _ = sent(TITLE)
raced, spared = [], []
for i in GATES:
    silent = edge[i] + (calm[edge[i] : edge[i + 1]] == 0).nonzero()[:, 0]
    pick = silent[torch.randperm(len(silent), generator=g)[: 2 * ROUTES]]
    raced.append(pick[:ROUTES])
    spared.append(pick[ROUTES:])
raced, spared = torch.cat(raced), torch.cat(spared)
m = torch.zeros(1, TOTAL)
m[0, raced] = torch.randint(0, 2, (len(raced),), generator=g) * 2.0 - 1
x, race = TITLE, [TITLE]
for t in range(201):
    if t in (0, 10, 30, 60, 100, 150, 200):
        show(
            exp="route", eta=o["eta"], seed=o["seed"], raced=t, traffic=traffic(race, raced), spared=traffic(race, spared),
            away=traffic(AWAY, raced), surprise=surprise(), says=speak(),
        )
    spiking(m)
    said = last(x)[0].argmax()
    learn(m, o["eta"])
    x = torch.cat([x, said[None, None]], 1)
    if x.shape[1] > TITLE.shape[1] + 10:
        x, race = TITLE, []
    race = (race + [x])[-10:]
