"""How one word's spikes travel: how many, of which kind, and tick by tick.

On a clock, every neuron hears what was sent before this tick and sends one
spike towards the value it now wants to report, once it is `need` of a spike
behind. The word before is finished; this one starts from silence, or from the
counts the word before ended on.
options: place (0 is the game's own line, the rest are passages), ticks, need.
"""

from brain import *

o = options(place=0, ticks=60, need=1.0)
x = passage(50_000 + 9_000 * o["place"], 160) if o["place"] else TITLE
BUSY = 2000


def wanted(sent, at=-1):
    """What every neuron at position `at` would report, having heard `sent` (None: settled)."""
    want = [None] * len(sites)

    def site(i):
        def send(a):
            n = (a - rest[i]) / theta[i]
            want[i] = n[0, at].clone()
            n = n.round()
            if sent is not None:
                n[0, at] = sent[edge[i] : edge[i + 1]]
            return torch.cat([a[:, :1], (rest[i] + theta[i] * n)[:, 1:]], 1)

        return send

    for i in range(len(sites)):
        hooks[i] = site(i)
    said = last(x)[0].argmax().item()
    return torch.cat(want), said


def clocked(start):
    sent, fires, said = start.clone(), [], []
    for _ in range(o["ticks"]):
        want, now = wanted(sent)
        behind = want - sent
        fire = behind.sign() * (behind.abs() >= o["need"])
        fires.append(fire.to(torch.int8))
        said.append(now)
        sent = sent + fire
    fires = torch.stack(fires)
    each = fires.abs().sum(0)
    on = each > 0
    first = (fires != 0).float().argmax(0)[on]
    plus = (fires > 0).sum(0)
    gaps = torch.cat([fires[:, u].nonzero()[:, 0].diff() for u in (each * gated).topk(BUSY).indices])
    fixed = next(t for t in range(len(said)) if len(set(said[t:])) == 1)
    return dict(
        spikes=int(each.sum()),
        by5=(first < 5).float().mean().item(),
        main_kind=(torch.maximum(plus, each - plus).sum() / each.sum()).item(),
        next_tick=(gaps == 1).float().mean().item(),
        fixed=fixed,
        per_tick=[int(v) for v in fires.abs().sum(1)],
    )


settled, _ = sent(x)
total = settled.abs().sum()
facts = dict(exp="traffic", place=o["place"], tokens=x.shape[1] - 1, need=o["need"])
show(
    **facts,
    start="settled",
    spikes=int(total),
    minus=(settled.clamp_max(0).abs().sum() / total).item(),
    sends_plus=(settled > 0).float().mean().item(),
    sends_minus=(settled < 0).float().mean().item(),
    silent=(settled == 0).float().mean().item(),
)
show(**facts, start="silence", **clocked(torch.zeros(TOTAL)))
before, _ = wanted(None, at=-2)
show(**facts, start="last word", **clocked(before.round()))
