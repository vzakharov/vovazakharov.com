"""What is left of the brain's speech after many races that each teach it.

A lap is one word. Racers act on the last position, the brain says a word, some
of what they did is learnt, and after ten words the phrase starts over.
options: who, eta, seed, laps, every (laps between measurements), toll, wins,
looks, widen. `who` teaches:
  everyone   300 racers who see only how near a gate is to opening and how worn
             the way is; a third need two laps for a run and a third need three,
             and a late run teaches the phrase it was raced on
  podium     the same racers at one speed; only the 30 who opened most gates
  winner     only the one who opened most
  scatter    as many gates as the podium, picked blindly: a control
  friends    400 well-aimed spikes for one of 20 favourite words
  strangers  400 well-aimed spikes for a different plausible word every time

`toll` is what running into a spike costs, in clear gates' crossing times: a gate
that sends n spikes takes 1 + toll * n of them. A run is as slow as its gates
together, racers prefer the quicker ones, and a word lasts as long as the quickest
run that starts on it.

With `wins` above 0 the team races beside everyone. While nothing holds anybody
up it wins that share of the runs, and its odds change with how long its runs
take beside the crowd's. Only the runs it wins end at the word it wants. With
looks=0 it does not see the traffic, and picks its gates as if there were none.

A lesson pushes a gate the way its racer did, towards plus or minus, so it can
make the gate quieter. With widen=1 every lesson pushes a gate the way its first
one did, and that one the way the gate sent spikes already, if it sent any. So a
gate only gets busier, as in the demo.
"""

import math

from lessons import *

o = options(who="everyone", eta=0.3, seed=1, laps=160, every=10, toll=0.0, wins=0.0, looks=1, widen=0)
g = torch.Generator().manual_seed(o["seed"])
# The winner's words are drawn apart, so they do not shift the racers' own luck.
die = torch.Generator().manual_seed(2000 + o["seed"])
# What happens only where spikes hold racers up or a team has company is drawn apart too.
coin = torch.Generator().manual_seed(3000 + o["seed"])
who = o["who"]
# One racer moves a gate by PUSH of a spike, so it takes several to open most.
RACERS, PUSH, TEAM = 300, 0.04, 400
FAVOURITES = "you me die kill dead love pizza butt God monster alien help out run hungry cat hunting free alive screaming".split()
fond = torch.tensor([word(" " + w) for w in FAVOURITES])
taste = torch.log(1 / torch.arange(1, len(fond) + 1).float())
worn = torch.zeros(TOTAL)


def charge(x):
    """How far every neuron is from rest, in spikes, before it is rounded."""
    n = [None] * len(sites)

    def site(i):
        def send(a):
            v = (a - rest[i]) / theta[i]
            n[i] = v[0, -1].clone()
            return torch.cat([a[:, :1], (rest[i] + theta[i] * v.round())[:, 1:]], 1)

        return send

    for i in range(len(sites)):
        hooks[i] = site(i)
    last(x)
    return torch.cat(n)


def ride(x, riders):
    """One gate per layer for each of `riders`; returns the gates that opened, who got through and which way, and how long each rider took."""
    n = charge(x)
    takes = crossing(n.round(), o["toll"])
    took = torch.zeros(RACERS)
    runs = []
    for i in GATES:
        a, b = edge[i], edge[i + 1]
        up = n[a:b].round() + 0.5 - n[a:b]
        need = torch.minimum(up, 1 - up)
        pick = torch.multinomial((1 + worn[a:b]) / (1 + need / PUSH) / takes[a:b], len(riders), replacement=True, generator=g)
        took[riders] += takes[a:b][pick]
        open_ = torch.bincount(pick, minlength=b - a) * PUSH >= need
        order = torch.randperm(len(riders), generator=g)
        through = torch.full((b - a,), -1)
        through[pick[order]] = riders[order]
        won = (open_ & (through >= 0)).nonzero()[:, 0]
        runs.append((a + won, through[won], torch.where(up[won] < 0.5, 1.0, -1.0)))
    return *(torch.cat(part) for part in zip(*runs)), took / len(GATES)


def mark(gates, way, which=slice(None)):
    m = torch.zeros(1, TOTAL)
    m[0, gates[which]] = way[which]
    return m


def well_aimed(x, target):
    """TEAM spikes where they help `target`, by a map that is only roughly right, and how long their racers take."""
    help_, _ = pull(x, target)
    takes = crossing(charge(x).round(), o["toll"])
    worth = help_.abs() * gated * torch.exp(torch.randn(TOTAL, generator=g)) * (1 + worn)
    # Nothing helps a word that is the likeliest already, so its team takes the quickest way.
    best = ((worth + 1e-12) / takes if o["looks"] else worth).topk(TEAM).indices
    return mark(best, help_[best].sign()), takes[best].mean().item()


def favourite(logits):
    """A favourite that nearly fits: a mix of how likely it is, how popular, and luck."""
    luck = -torch.log(-torch.log(torch.rand(len(fond), generator=g)))
    return fond[(0.5 * logits.log_softmax(-1)[fond] + taste + luck).argmax()]


def teach(x, m):
    """What was raced on `x` is learnt from `x`, whatever the brain has said since."""
    lesson = m
    if o["widen"]:
        sends = charge(x).round().sign()
        first = torch.where(sends != 0, sends, m[0])
        led.copy_(torch.where((led == 0) & (m[0] != 0), first, led))
        lesson = m.abs() * led
    spiking(m)
    last(x)
    learn(lesson, o["eta"])
    worn.add_(m[0].abs() * 0.5)
    return int(m.abs().sum())


back, due = torch.zeros(RACERS), []
pace = torch.arange(RACERS) % 3 + 1
# Over all laps so far: how long they lasted, in runs through clear gates, words the team won,
# gates it taught, how many words its runs took, how many of its spikes went where one had gone
# before, and how many of those pushed the other way than the last one there.
tally = dict(time=0.0, won=0, team_taught=0, team_took=0.0, again=0, turned=0)
# For every gate, the way of its first lesson and of the team's last spike, 0 where there was none,
# and how many of its spikes the team has put there.
led, trod, uses = torch.zeros(TOTAL), torch.zeros(TOTAL), torch.zeros(TOTAL)
OFTEN = (1, 5, 20, 50)


def team(x):
    """The team's extra spikes on `x`, how long its racers take, and the word it wants."""
    spiking()
    logits = last(x)[0]
    target = favourite(logits).item() if who == "friends" else logits.topk(30).indices[torch.randint(1, 30, (1,), generator=g)].item()
    m, took = well_aimed(x, target)
    again = (m[0] != 0) & (trod != 0)
    tally["again"] += int(again.sum())
    tally["turned"] += int((again & (m[0] != trod)).sum())
    trod.copy_(torch.where(m[0] != 0, m[0], trod))
    uses.add_(m[0].abs())
    return m, took, target


def set_off(t, x):
    """The crowd's racers that are free on lap `t`, and their ride."""
    free = (back < t).nonzero()[:, 0]
    return free, *ride(x, free)


def crowd(t, x, rides, rival=math.inf):
    """The crowd's extra spikes, what is due to be learnt, and how long the word and the crowd's mean run take, beside a run that takes `rival`."""
    free, gates, through, way, took = rides
    runs = pace * took
    word = min(runs[free].min().item(), rival)
    tally["time"] += word
    laps = torch.floor(runs / word + torch.rand(RACERS, generator=coin)).long()
    for p in laps[free].unique().tolist():
        due.append((t + p - 1, x, mark(gates, way, laps[through] == p)))
    back[free] = t + laps[free] - 1.0
    e = mark(gates, way, laps[through] == 1)
    return e, [(old, m) for end, old, m in due if end == t], word, took[free].mean().item()


def beside(t, x):
    """A lap of the team and the crowd together."""
    rides = set_off(t, x)
    m, took, target = team(x)
    e, lessons, word, usual = crowd(t, x, rides, took)
    # The team never stops racing, so of runs that take several words, that share ends in each.
    done = m * (torch.rand(TOTAL, generator=coin) < word / took)
    odds = o["wins"] / (1 - o["wins"]) * usual / took
    won = torch.rand(1, generator=coin).item() < odds / (1 + odds)
    for k, v in dict(won=won, team_taught=int(done.abs().sum()), team_took=took / word).items():
        tally[k] += v
    return e + m, [*lessons, (x, done)], target if won else None


def lap(t, x):
    """The extra spikes of lap `t` on `x`, what is due to be learnt at its end as (phrase, mark), and the word a team wants."""
    if o["wins"]:
        return beside(t, x)
    if who in ("friends", "strangers"):
        m, _, target = team(x)
        return m, [(x, m)], target
    if who == "everyone":
        e, lessons, _, _ = crowd(t, x, set_off(t, x))
        return e, lessons, None
    gates, through, way, _ = ride(x, torch.arange(RACERS))
    e = mark(gates, way)
    opened = torch.bincount(through, minlength=RACERS) + torch.rand(RACERS, generator=g)
    first = opened.topk(1 if who == "winner" else 30).indices
    m = mark(gates, way, torch.isin(through, first))
    if who == "scatter":
        some = gated.nonzero()[:, 0]
        some = some[torch.randperm(len(some), generator=g)[: int(m.abs().sum())]]
        m = mark(some, torch.randint(0, 2, (len(some),), generator=g) * 2.0 - 1)
    return e, [(x, m)], None


def measure(t, taught, bent):
    n = sent(TITLE)[0].abs()
    spiking()
    p = last(TITLE).softmax(-1)[0]
    held_up = o["toll"] or o["wins"] or o["widen"]
    paths = [uses >= k for k in OFTEN]
    each = lambda spikes: [spikes[path].sum().item() / max(1, int(path.sum())) for path in paths]
    counted = tally | dict(spikes=n.sum().item(), paths=[int(path.sum()) for path in paths], traffic=each(n), calm=each(calm))
    show(
        exp="widen" if o["widen"] else "toll" if held_up else "wear", who=who, eta=o["eta"], seed=o["seed"], lap=t, surprise=surprise(),
        fond=p[fond].sum().item(), taught=taught, bent=bent, says=speak(),
        **({k: o[k] for k in ("toll", "wins", "looks")} | counted if held_up else {}),
    )


x, taught, bent = TITLE, 0, 0
calm = sent(TITLE)[0].abs()
measure(0, 0, 0)
for t in range(1, o["laps"] + 1):
    spiking()
    laid = last(x)[0]
    e, lessons, wanted = lap(t, x)
    spiking(e)
    bent += int(last(x)[0].argmax() != laid.argmax())
    for old, m in lessons:
        taught += teach(old, m)
    x = torch.cat([x, arrive(laid, die, wanted)[None, None]], 1)
    if x.shape[1] >= TITLE.shape[1] + 10:
        x = TITLE
    if t % o["every"] == 0:
        measure(t, taught, bent)
