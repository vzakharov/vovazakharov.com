"""What is left of the brain's speech after many races that each teach it.

A lap is one word. Racers set off from the text so far, each arrives at a word
and teaches it, the winner's is added, and after ten words the phrase starts over.
options: who, eta, seed, laps, every (laps between measurements), evenly, toll,
wins, looks, circles. `who` races:
  everyone   300 racers who see only how near a gate is to opening, and arrive at
             any word, each as likely as the brain finds it; a third need two laps
             for a run and a third need three, and a late run teaches its word
             after the phrase it was raced on
  podium     the racers of `everyone` at one speed; only the first 30 teach
  winner     only the first one does
  friends    a team of 22 for one of 20 favourite words
  strangers  a team of 22 for a different plausible word every time

With `evenly` above 0, racers who see only the gates arrive at any of that many
likeliest words, each as likely as the next.

`toll` is what running into a spike costs, in clear gates' crossing times: a gate
that sends n spikes takes 1 + toll * n of them. A run is as slow as its gates
together, racers prefer the quicker ones, and a word lasts as long as the quickest
run that starts on it.

With `wins` above 0 the team races beside everyone. While nothing holds anybody
up it wins that share of the runs, and its odds change with how long its runs
take beside the crowd's. With looks=0 it does not see the traffic, and picks its
gates as if there were none.

With `circles` it measures something else: whether a sentence that goes round in
circles can be told by its traffic alone, in what the raced brain says by itself
and in ordinary text that it reads.
"""

import math

from lessons import *

o = options(who="everyone", eta=3e-6, seed=1, laps=160, every=10, evenly=0, toll=0.0, wins=0.0, looks=1, circles=0)
g = torch.Generator().manual_seed(o["seed"])
# The words racers arrive at are drawn apart, so they do not shift the racers' own luck.
die = torch.Generator().manual_seed(2000 + o["seed"])
# What happens only where spikes hold racers up or a team has company is drawn apart too.
coin = torch.Generator().manual_seed(3000 + o["seed"])
who = o["who"]
# One racer of the crowd moves a gate by PUSH of a spike, so it takes several to open most.
RACERS, PUSH = 300, 0.04
FAVOURITES = "you me die kill dead love pizza butt God monster alien help out run hungry cat hunting free alive screaming".split()
fond = torch.tensor([word(" " + w) for w in FAVOURITES])
taste = torch.log(1 / torch.arange(1, len(fond) + 1).float())
odd = torch.tensor([unraceable(tok.decode([i])) for i in range(len(TABLE))])


def arrive(logits, racers):
    """The word each of so many of the crowd's racers arrives at, going by what the brain would say with nobody racing."""
    chance = logits.softmax(-1).masked_fill(odd, 0)
    if o["evenly"]:
        few = chance.topk(o["evenly"]).indices
        chance = torch.zeros_like(chance).index_fill(0, few, 1)
    return torch.multinomial(chance, racers, replacement=True, generator=die)


def charge(x):
    """How far every neuron is from rest at each word of `x`, in spikes, before it is rounded."""
    n = [None] * len(sites)

    def site(i):
        def send(a):
            v = (a - rest[i]) / theta[i]
            n[i] = v[0].clone()
            return torch.cat([a[:, :1], (rest[i] + theta[i] * v.round())[:, 1:]], 1)

        return send

    for i in range(len(sites)):
        hooks[i] = site(i)
    last(x)
    return torch.cat(n, 1)


def crossing(spikes):
    """How long gates sending `spikes` take to get through, in clear gates' times."""
    return 1 + o["toll"] * spikes.abs()


def ride(n, riders):
    """One gate per layer for each of `riders`; returns the gates that opened, who got through and which way, and how long each rider took."""
    takes = crossing(n.round())
    took = torch.zeros(RACERS)
    runs = []
    for i in GATES:
        a, b = edge[i], edge[i + 1]
        up = n[a:b].round() + 0.5 - n[a:b]
        need = torch.minimum(up, 1 - up)
        pick = torch.multinomial(1 / (1 + need / PUSH) / takes[a:b], len(riders), replacement=True, generator=g)
        took[riders] += takes[a:b][pick]
        open_ = torch.bincount(pick, minlength=b - a) * PUSH >= need
        order = torch.randperm(len(riders), generator=g)
        through = torch.full((b - a,), -1)
        through[pick[order]] = riders[order]
        won = (open_ & (through >= 0)).nonzero()[:, 0]
        runs.append((a + won, through[won], torch.where(up[won] < 0.5, 1.0, -1.0)))
    return *(torch.cat(part) for part in zip(*runs)), took / len(GATES)


def mark(gates, way):
    m = torch.zeros(1, TOTAL)
    m[0, gates] = way
    return m


def well_aimed(x, target, n):
    """A spike from each of a team at the gates of every layer that help `target` most, by a map that is only roughly right, and how long their runs take."""
    help_, _ = pull(x, target)
    takes = crossing(n.round())
    worth = help_.abs() * torch.exp(torch.randn(TOTAL, generator=g))
    # Nothing helps a word that is the likeliest already, so its team takes the quickest way.
    worth = (worth + 1e-12) / takes if o["looks"] else worth
    best = aimed(worth)
    return mark(best, help_[best].sign()), takes[best].mean().item()


def favourite(logits):
    """A favourite that nearly fits: a mix of how likely it is, how popular, and luck."""
    luck = -torch.log(-torch.log(torch.rand(len(fond), generator=g)))
    return fond[(0.5 * logits.log_softmax(-1)[fond] + taste + luck).argmax()]


back = torch.zeros(RACERS)
# Runs under way: the lap at whose end each batch arrives, the phrase it set off from, its words.
due = []
pace = torch.arange(RACERS) % 3 + 1
# Over all laps so far; README.md says what each one counts.
tally = dict(time=0.0, bent=0, reached=0, taught=0)
beside = dict(won=0, team_taught=0, team_took=0.0)
# How many of the team's spikes each gate has had.
uses = torch.zeros(TOTAL)
OFTEN = (1, 5, 20, 50)


def team(x, laid, n):
    """The team's extra spikes on `x`, how long its racers take, and the word it wants."""
    target = favourite(laid) if who == "friends" else laid.masked_fill(odd, -math.inf).topk(30).indices[torch.randint(1, 30, (1,), generator=g)[0]]
    m, took = well_aimed(x, target.item(), n)
    uses.add_(m[0].abs())
    return m, took, target


def crowd(t, x, laid, n, rival=math.inf):
    """The crowd's extra spikes, the words of its runs that end on lap `t` with their phrases, the first of them, and how long the word and its mean run take, beside a run that takes `rival`."""
    free = (back < t).nonzero()[:, 0]
    gates, through, way, took = ride(n, free)
    words = torch.zeros(RACERS, dtype=torch.long)
    words[free] = arrive(laid, len(free))
    runs = pace * took
    lasts = min(runs[free].min().item(), rival)
    laps = torch.floor(runs / lasts + torch.rand(RACERS, generator=coin)).long()
    for p in laps[free].unique().tolist():
        due.append((t + p - 1, x, words[free][laps[free] == p]))
    back[free] = t + laps[free] - 1.0
    now = laps[through] == 1
    ended = [(old, said) for end, old, said in due if end == t]
    due[:] = [run for run in due if run[0] > t]
    return mark(gates[now], way[now]), ended, words[free[runs[free].argmin()]], lasts, took[free].mean().item()


def lap(t, x):
    """The extra spikes of lap `t` on `x`, what its runs teach as (phrase, words), the word that is added, and the one a team wants."""
    spiking()
    laid, n = last(x)[0], charge(x)[-1]
    wanted = None
    if who in ("friends", "strangers"):
        e, took, wanted = team(x, laid, n)
        if not o["wins"]:
            return laid, e, [(x, wanted.repeat(TEAM))], wanted, wanted
    if who in ("podium", "winner"):
        gates, _, way, _ = ride(n, torch.arange(RACERS))
        words = arrive(laid, 1 if who == "winner" else 30)
        return laid, mark(gates, way), [(x, words)], words[0], None
    pushed, runs, first, lasts, usual = crowd(t, x, laid, n, took if wanted is not None else math.inf)
    tally["time"] += lasts
    if wanted is None:
        return laid, pushed, runs, first, None
    # The team never stops racing, so of runs that take several words, that share ends in each.
    done = int((torch.rand(TEAM, generator=coin) < lasts / took).sum())
    odds = o["wins"] / (1 - o["wins"]) * usual / took
    won = torch.rand(1, generator=coin).item() < odds / (1 + odds)
    for k, v in dict(won=won, team_taught=done, team_took=took / lasts).items():
        beside[k] += v
    return laid, pushed + e, [*runs, (x, wanted.repeat(done))], wanted if won else first, wanted


def measure(t):
    n = sent(TITLE)[0].abs()
    p = chances(TITLE)
    paths = [uses >= k for k in OFTEN]
    each = lambda spikes: [spikes[path].sum().item() / max(1, int(path.sum())) for path in paths]
    held_up = o["toll"] or o["wins"]
    show(
        exp="toll" if held_up else "evenly" if o["evenly"] else "wear", who=who, eta=o["eta"], seed=o["seed"], lap=t,
        **({"evenly": o["evenly"]} if o["evenly"] else {}),
        **({k: o[k] for k in ("toll", "wins", "looks")} if held_up else {}),
        surprise=surprise(), fond=p[fond].sum().item(), says=speak(), spikes=n.sum().item(), **tally, **(beside if o["wins"] else {}),
        **(dict(paths=[int(path.sum()) for path in paths], traffic=each(n), calm=each(calm)) if who in ("friends", "strangers") else {}),
    )


# How many words a sentence runs on past the opening phrase, and how many of its last are compared.
LONG, COMPARED = 40, 20


def circling(x):
    """How alike the gates' spikes for a word are to the most alike earlier word's, as a cosine, over the last words of `x`."""
    n = charge(x)[1:, gated].round()
    n = n / n.norm(dim=1, keepdim=True)
    return (n @ n.T).tril(-1)[-COMPARED:].max(1).values.mean().item()


def circles(t):
    own = go_on(TITLE, LONG)
    ordinary = [passage(700_000 + 40_000 * i, 1500)[:, : own.shape[1]] for i in range(6)]
    show(
        exp="circles", who=who, eta=o["eta"], seed=o["seed"], lap=t, evenly=o["evenly"],
        own=circling(own), ordinary=[circling(text) for text in ordinary], says=tok.decode(own[0, 1:]),
    )


look = circles if o["circles"] else measure
x = TITLE
calm = sent(TITLE)[0].abs()
look(0)
for t in range(1, o["laps"] + 1):
    laid, e, runs, added, wanted = lap(t, x)
    spiking(e)
    says = last(x)[0].argmax()
    tally["bent"] += int(says != laid.argmax())
    tally["reached"] += int(wanted is not None and says == wanted)
    texts = {id(old): old for old, _ in runs}
    for key, old in texts.items():
        words = torch.cat([said for other, said in runs if id(other) == key])
        learn(old, words[torch.randperm(len(words), generator=coin)], o["eta"])
        tally["taught"] += len(words)
    x = torch.cat([x, added[None, None]], 1)
    if x.shape[1] >= TITLE.shape[1] + 10:
        x = TITLE
    if t % o["every"] == 0:
        look(t)
