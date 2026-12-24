"""How busy the road to a word gets as the brain learns that word.

A road is where a team of 22 racing for the word would go: in every layer, the 22
gates where one more spike helps the word most. A quiet road takes only gates
that send no spike at first. For words from three stretches of the brain's own
ranking at one place in a text, up to 100 runs arrive at the word and teach it,
one after another, and the brain forgets them before the next word. A row's
`road` and `quiet` are the spikes a gate of either sends with nobody racing, and
`road_else` and `quiet_else` what one sends on the roads to the other words.
options: place (0 is the opening phrase, the others are steer.py's passages),
eta, seed.
"""

from lessons import *

o = options(place=0, eta=3e-6, seed=1)
TEAM, EACH = 22, 2
STRETCHES = ((1, 10), (100, 300), (1000, 3000))
g = torch.Generator().manual_seed(1000 * o["seed"] + o["place"])
x = passage(50_000 + 9_000 * (o["place"] - 1), 160) if o["place"] else TITLE
first = [p.detach().clone() for p in taught]


def chances():
    spiking()
    return last(x)[0].softmax(-1)


def aimed(worth):
    return torch.cat([edge[i] + worth[edge[i] : edge[i + 1]].topk(TEAM).indices for i in GATES])


calm, _ = sent(x)
likely = chances().argsort(descending=True).tolist()
goals = [(low, high, likely[low:high][k]) for low, high in STRETCHES for k in torch.randperm(high - low, generator=g)[:EACH].tolist()]
help_ = [pull(x, w)[0].abs() for *_, w in goals]
roads = dict(road=[aimed(h) for h in help_], quiet=[aimed(h * (calm == 0)) for h in help_])

for mine, (low, high, w) in enumerate(goals):
    torch._foreach_copy_(taught, first)
    lessons = 0
    for goal in (0, 1, 3, 10, 30, 100):
        for _ in range(goal - lessons):
            learn(x, torch.tensor([w]), o["eta"])
        lessons = goal
        now = sent(x)[0].abs()
        busy = {k: [now[road].mean().item() for road in every] for k, every in roads.items()}
        show(
            exp="route", place=o["place"], eta=o["eta"], seed=o["seed"], ranks=[low, high], word=tok.decode([w]), lessons=lessons, chance=chances()[w].item(),
            **{k: b[mine] for k, b in busy.items()}, **{f"{k}_else": (sum(b) - b[mine]) / (len(b) - 1) for k, b in busy.items()},
            spikes=now.sum().item(), surprise=surprise(),
        )
