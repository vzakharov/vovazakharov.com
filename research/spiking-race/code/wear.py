"""What is left of the brain's speech after many races that each teach it.

A lap is one word. Racers act on the last position, the brain says a word, some
of what they did is learnt, and after ten words the phrase starts over.
options: who, eta, seed, laps, every (laps between measurements), shut. With
`shut` above 0, a gate carrying more than that many times its usual traffic lets
no racer in. `who` teaches:
  everyone   300 racers who see only how near a gate is to opening and how worn
             the way is; a third need two laps for a run and a third need three,
             and a late run teaches the phrase it was raced on
  podium     the same racers at one speed; only the 30 who opened most gates
  winner     only the one who opened most
  scatter    as many gates as the podium, picked blindly: a control
  friends    400 well-aimed spikes for one of 20 favourite words
  strangers  400 well-aimed spikes for a different plausible word every time
"""

from lessons import *

o = options(who="everyone", eta=0.3, seed=1, laps=160, every=10, shut=0.0)
g = torch.Generator().manual_seed(o["seed"])
# The winner's words are drawn apart, so they do not shift the racers' own luck.
die = torch.Generator().manual_seed(2000 + o["seed"])
who = o["who"]
# One racer moves a gate by PUSH of a spike, so it takes several to open most.
RACERS, PUSH, TEAM = 300, 0.04, 400
FAVOURITES = "you me die kill dead love pizza butt God monster alien help out run hungry cat hunting free alive screaming".split()
fond = torch.tensor([word(" " + w) for w in FAVOURITES])
taste = torch.log(1 / torch.arange(1, len(fond) + 1).float())
worn = torch.zeros(TOTAL)

# A gate's traffic is the spikes it sends for a word with nobody racing, and its
# usual traffic what the untaught brain would send for the same words, each
# averaged over about the last ten. A gate that usually sends hardly any is
# measured against the average gate instead, or one spike would shut it.
closed = torch.zeros(TOTAL, dtype=torch.bool)
now, usual = torch.zeros(TOTAL), torch.zeros(TOTAL)
weights = [w for q in mlps for w in (q.gate_proj.weight, q.up_proj.weight)]
untaught = [w.data.clone() for w in weights]


def swap_brains():
    for i, w in enumerate(weights):
        w.data, untaught[i] = untaught[i], w.data


def watch(t, x):
    """Shut the gates that are too busy to be raced through on lap `t`."""
    share = max(0.1, 1 / t)
    now.lerp_(sent(x)[0].abs(), share)
    swap_brains()
    usual.lerp_(sent(x)[0].abs(), share)
    swap_brains()
    floor = usual[gated].mean().item()
    closed.copy_(gated & (now > o["shut"] * usual.clamp_min(floor)))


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
    """One gate per layer for each of `riders`; returns, per layer, the gates that opened, who got through and which way."""
    n = charge(x)
    runs = []
    for i in GATES:
        a, b = edge[i], edge[i + 1]
        up = n[a:b].round() + 0.5 - n[a:b]
        need = torch.minimum(up, 1 - up)
        pick = torch.multinomial((1 + worn[a:b]) * ~closed[a:b] / (1 + need / PUSH), len(riders), replacement=True, generator=g)
        open_ = torch.bincount(pick, minlength=b - a) * PUSH >= need
        order = torch.randperm(len(riders), generator=g)
        through = torch.full((b - a,), -1)
        through[pick[order]] = riders[order]
        won = (open_ & (through >= 0)).nonzero()[:, 0]
        runs.append((a + won, through[won], torch.where(up[won] < 0.5, 1.0, -1.0)))
    return [torch.cat(part) for part in zip(*runs)]


def mark(gates, way, which=slice(None)):
    m = torch.zeros(1, TOTAL)
    m[0, gates[which]] = way[which]
    return m


def well_aimed(x, target):
    """TEAM spikes where they help `target`, by a map that is only roughly right."""
    help_, _ = pull(x, target)
    worth = help_.abs() * (gated & ~closed) * torch.exp(torch.randn(TOTAL, generator=g)) * (1 + worn)
    best = worth.topk(TEAM).indices
    return mark(best, help_[best].sign())


def favourite(logits):
    """A favourite that nearly fits: a mix of how likely it is, how popular, and luck."""
    luck = -torch.log(-torch.log(torch.rand(len(fond), generator=g)))
    return fond[(0.5 * logits.log_softmax(-1)[fond] + taste + luck).argmax()]


def teach(x, m):
    """What was raced on `x` is learnt from `x`, whatever the brain has said since."""
    spiking(m)
    last(x)
    learn(m, o["eta"])
    worn.add_(m[0].abs() * 0.5)
    return int(m.abs().sum())


back, due = torch.zeros(RACERS), []
pace = torch.arange(RACERS) % 3 + 1


def lap(t, x):
    """The extra spikes of lap `t` on `x`, what is due to be learnt at its end as (phrase, mark), and the word a team wants."""
    if who in ("friends", "strangers"):
        spiking()
        logits = last(x)[0]
        target = favourite(logits).item() if who == "friends" else logits.topk(30).indices[torch.randint(1, 30, (1,), generator=g)].item()
        m = well_aimed(x, target)
        return m, [(x, m)], target
    if who == "everyone":
        free = (back < t).nonzero()[:, 0]
        gates, through, way = ride(x, free)
        for p in (1, 2, 3):
            due.append((t + p - 1, x, mark(gates, way, pace[through] == p)))
        back[free] = t + pace[free] - 1.0
        return mark(gates, way, pace[through] == 1), [(old, m) for end, old, m in due if end == t], None
    gates, through, way = ride(x, torch.arange(RACERS))
    e = mark(gates, way)
    opened = torch.bincount(through, minlength=RACERS) + torch.rand(RACERS, generator=g)
    first = opened.topk(1 if who == "winner" else 30).indices
    m = mark(gates, way, torch.isin(through, first))
    if who == "scatter":
        some = (gated & ~closed).nonzero()[:, 0]
        some = some[torch.randperm(len(some), generator=g)[: int(m.abs().sum())]]
        m = mark(some, torch.randint(0, 2, (len(some),), generator=g) * 2.0 - 1)
    return e, [(x, m)], None


def measure(t, taught, bent):
    spiking()
    p = last(TITLE).softmax(-1)[0]
    show(
        exp="shut" if o["shut"] else "wear", **({"shut": o["shut"], "closed": int(closed.sum())} if o["shut"] else {}),
        who=who, eta=o["eta"], seed=o["seed"], lap=t, surprise=surprise(),
        fond=p[fond].sum().item(), taught=taught, bent=bent, says=speak(),
    )


x, taught, bent = TITLE, 0, 0
measure(0, 0, 0)
for t in range(1, o["laps"] + 1):
    if o["shut"]:
        watch(t, x)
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
