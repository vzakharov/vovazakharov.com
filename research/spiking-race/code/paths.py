"""The brain the demo races through: real neurons, on every way through its words.

Six gates stand for each layer, the ones that send each other most over a sample
of the demo's sentences. For every place in the word list where another word
follows, this records how many spikes each of them sends for that word, and the
width of each link from one layer's six to the next's, as roads.py defines it:
what one spike sent down it does to the gate it reaches. A race has by then
taught the brain every word of its sentence, one lesson each, a word of two
tokens as two. The widths an untaught brain has on the same text are kept too,
so that the demo can show what the lessons changed.

It writes the demo's brain, and prints how much the lessons changed. The walk
takes about half an hour. Name a file in `raw` to keep what it measured there,
and the same file in `of` to write the demo's brain from it anew.

With `nudge`, it writes nothing and teaches the sentences that lead to that many
places, picked at random. Lessons far too small to teach anything then say how
much of what changes is only the brain's own balance tipping over.
options: eta, seed, raw, of, nudge.
"""

from itertools import permutations
from pathlib import Path

from lessons import *

DEMO = Path(__file__).parents[3] / "src/tsim-demo/entities/race/rulebook/config"
o = options(eta=3e-6, seed=1, raw="", of="", nudge=0)
g = torch.Generator().manual_seed(o["seed"])
N, SHOWN, POOL, SAMPLE = len(layers), 6, 96, 64
# A strand is this wide, a wire has at most this many, and a neuron at least this many ways out and in.
STRAND, WIDEST, WAYS_OUT, WAYS_IN = 0.08, 5, 2, 1
# What the demo's file is written in: one sign for each number, none of which JSON has to escape. The
# rulebook's model/brain.ts reads it back, and repeats these signs, `MOST`, `WIDEST` and `SHOWN`.
SIGNS = "".join(chr(c) for c in range(35, 127) if chr(c) != "\\")
MOST = 45

tree = json.loads((DEMO / "words.json").read_text())
first = [1]
for exits in tree["exits"]:
    first.append(first[-1] + exits)
onward = [k for k, exits in enumerate(tree["exits"]) if exits]
followed = lambda k: [j for j in range(first[k], first[k + 1]) if tree["exits"][j]]
tokens = lambda k: enc(tree["word"][k])[:, 1:]

near = {}
for l, q in enumerate(layers):
    q.pre_feedforward_layernorm.register_forward_pre_hook(lambda _, a, l=l: near.update({("before", l): a[0][0, -1]}))
    q.mlp.down_proj.register_forward_hook(lambda _, a, out, l=l: near.update({("sent", l): out[0, -1]}))


def turn(norm, v, along):
    """How `norm(v)` moves as `v` moves by each column of `along`."""
    rms = (v.pow(2).mean() + norm.eps).sqrt()
    return (1 + norm.weight)[:, None] * (along - v[:, None] * (v @ along) / (len(v) * rms**2)) / rms


def widths(l, src, dst):
    """What one more spike of each `src` in layer `l` does to the charge of each `dst` in the next, on the text last read."""
    a, b = layers[l], layers[l + 1]
    spike = a.mlp.down_proj.weight[:, src] * theta[2 * l + 1][src]
    out = turn(a.post_feedforward_layernorm, near["sent", l], spike)
    into = near["before", l + 1]
    z, dz = b.pre_feedforward_layernorm(into[None])[0], turn(b.pre_feedforward_layernorm, into, out)
    gate, up = b.mlp.gate_proj.weight[dst], b.mlp.up_proj.weight[dst]
    act, slope = b.mlp.act_fn(gate @ z), torch.func.grad(lambda v: b.mlp.act_fn(v).sum())(gate @ z)
    return ((slope * (up @ z))[:, None] * (gate @ dz) + act[:, None] * (up @ dz)).T / theta[2 * l + 3][dst]


def read(x):
    """How many spikes each gate sends for the word after `x`, by layer."""
    record = []
    spiking(record=record)
    last(x)
    return [record[i] for i in GATES]


def choose():
    """The gates that stand for each layer, each layer's from top to bottom so that few wires cross."""
    seen = []
    for _ in range(SAMPLE):
        k, x = 0, TITLE
        for _ in range(torch.randint(13, (1,), generator=g)):
            if ahead := followed(k):
                k = ahead[torch.randint(len(ahead), (1,), generator=g)]
                x = torch.cat([x, tokens(k)], 1)
        seen.append((x, torch.stack(read(x)).abs()))
    pool = torch.stack([n for _, n in seen]).mean(0).topk(POOL).indices
    # How much each of a layer's pool sends each of the next one's.
    sends = torch.zeros(N - 1, POOL, POOL)
    for x, n in seen:
        read(x)
        for l in range(N - 1):
            sends[l] += widths(l, pool[l], pool[l + 1]).abs() * n[l][pool[l]].clamp(max=16)[:, None] / SAMPLE
    six = [torch.arange(SHOWN) for _ in range(N)]
    total = 0
    while (now := sum(sends[l][six[l]][:, six[l + 1]].sum().item() for l in range(N - 1))) > total:
        total = now
        for l in range(N):
            worth = torch.zeros(POOL)
            if l:
                worth += sends[l - 1][six[l - 1]].sum(0)
            if l < N - 1:
                worth += sends[l][:, six[l + 1]].sum(1)
            six[l] = worth.topk(SHOWN).indices
    orders = torch.tensor(list(permutations(range(SHOWN))))
    height = torch.arange(SHOWN).float()
    # How far a wire climbs or falls between two places, for every order of the layer it leaves or enters.
    for _ in range(20):
        for l in range(N):
            climb = torch.zeros(len(orders))
            for beside, links in ((l - 1, sends[l - 1].T if l else None), (l + 1, sends[l] if l < N - 1 else None)):
                if links is not None:
                    link = links[six[l]][:, six[beside]]
                    climb += (link[orders] * (height[:, None] - height).pow(2)).sum((1, 2))
            six[l] = six[l][orders[climb.argmin()]]
    return [pool[l][six[l]] for l in range(N)]


def looking_at(gates):
    """What a look at the brain after a text brings back: the spikes `gates` send, and the widths between them."""
    return lambda x: (torch.stack([n[gates[l]] for l, n in enumerate(read(x))]), torch.stack([widths(l, gates[l], gates[l + 1]) for l in range(N - 1)]))


def walk():
    gates = choose()
    look = looking_at(gates)
    untaught, taught_, sends, depth = {}, {}, {}, {}

    def visit(k, x, lessons, found):
        """Every place from `k` on, `found` saying what to do at each and `lessons` how many came before it."""
        found(k, x, lessons)
        ahead = followed(k)
        before = [p.clone() for p in taught] if found is after and len(ahead) > 1 else None
        for nth, j in enumerate(ahead):
            if before and nth:
                torch._foreach_copy_(taught, before)
            text = x
            for token in tokens(j)[0]:
                if found is after:
                    learn(text, token[None], o["eta"])
                text = torch.cat([text, token[None, None]], 1)
            visit(j, text, lessons + 1, found)

    def bare(k, x, _):
        untaught[k] = look(x)[1]

    def after(k, x, lessons):
        sends[k], taught_[k] = look(x)
        depth[k] = lessons
        if len(sends) % 200 == 0:
            print(f"{len(sends)} of {len(onward)} places  [{time.time() - started:.0f}s]", flush=True)

    visit(0, TITLE, 0, bare)
    visit(0, TITLE, 0, after)
    order = lambda d: torch.stack([d[k] for k in onward])
    return dict(gates=torch.stack(gates), sends=order(sends), taught=order(taught_), untaught=order(untaught), lessons=torch.tensor([depth[k] for k in onward]))


def strands(width):
    """How many strands each wire has, by place, layer, source and target."""
    w = width.abs()
    ways_out = w >= w.topk(WAYS_OUT, 3).values[..., -1:]
    ways_in = w >= w.topk(WAYS_IN, 2).values[:, :, -1:]
    return (w / STRAND).round().clamp(max=WIDEST).maximum((ways_out | ways_in).float()).int()


def changed(now, was):
    """The share of the strands that are new, and the share that is lost."""
    return {name: (d.clamp(min=0).sum() / was.sum()).item() for name, d in (("new", now - was), ("lost", was - now))}


def nudge(places):
    look = looking_at(choose())
    above = {j: k for k in onward for j in range(first[k], first[k + 1])}
    start = [p.clone() for p in taught]
    wired = lambda x: strands(look(x)[1][None])
    seen = []
    for i in torch.randperm(len(onward) - 1, generator=g)[:places].tolist():
        words, k = [], onward[i + 1]
        while k:
            words.insert(0, tokens(k))
            k = above[k]
        text = torch.cat([TITLE, *words], 1)
        torch._foreach_copy_(taught, start)
        was = wired(text)
        for end in range(TITLE.shape[1], text.shape[1]):
            learn(text[:, :end], text[0, end : end + 1], o["eta"])
        seen.append((wired(text), was))
    show(exp="nudge", eta=o["eta"], seed=o["seed"], places=places, **changed(*(torch.cat(s) for s in zip(*seen))))


if o["nudge"]:
    nudge(o["nudge"])
    sys.exit()
raw = torch.load(o["of"]) if o["of"] else walk()
if o["raw"]:
    torch.save(raw, o["raw"])
now, was = strands(raw["taught"]), strands(raw["untaught"])
write = lambda rows: ["".join(SIGNS[v] for v in row) for row in rows.flatten(1).tolist()]
(DEMO / "brain.json").write_text(
    json.dumps(dict(sends=write(raw["sends"].clamp(-MOST, MOST).int() + MOST), strands=write(now * (WIDEST + 1) + was)), separators=(",", ":")) + "\n"
)
for lessons in (1, 5, 10):
    at = raw["lessons"] == lessons
    show(exp="paths", eta=o["eta"], seed=o["seed"], lessons=lessons, places=int(at.sum()), strands=was[at].sum().item() / int(at.sum()), **changed(now[at], was[at]))
