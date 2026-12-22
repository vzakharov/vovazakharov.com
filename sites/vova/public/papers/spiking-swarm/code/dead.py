"""Machines die: one copy against three, each with and without local homeostasis.

argv: share of machines dead, seed.
"""

from gpt2 import *

f, seed, t0 = float(sys.argv[1]), int(sys.argv[2]), time.time()
h = evaluate(test)
facts = dict(exp="dead", share=f, seed=seed)
show("healthy", h, **facts, k=1, homeo=0, healthy=1)
cal = text("train", 6)


def levels():
    """The mean activity a receiver hears from each neuron, on unlabelled text."""
    s = [torch.zeros(w) for w in width]
    inner = list(fns)

    def wrap(i):
        def g(a):
            a = inner[i](a) if inner[i] else a
            s[i].add_(a.abs().sum((0, 1)))
            return a

        return g

    setf([wrap(i) for i in range(len(sites))])
    run_only(cal)
    setf(inner)
    return s


healthy = levels()
for k in (1, 3):
    g = torch.Generator().manual_seed(seed)
    alive = [
        (torch.rand(k, n, generator=g) > f).float().mean(0).repeat_interleave(G)
        for n in ngroups
    ]
    gone = sum((a == 0).sum().item() for a in alive) / sum(width)
    setf([lambda a, m=m: a * m for m in alive])
    show(f"{f:.0%} dead, {k} copies (gone entirely {gone:.1%})", evaluate(test, h["top"]), **facts, k=k, homeo=0, gone=gone)
    gain = [torch.ones(w) for w in width]
    for _ in range(3):
        setf([lambda a, m=m, q=q: a * m * q for m, q in zip(alive, gain)])
        now = levels()
        gain = [
            (q * (H / n.clamp_min(1e-9))).clamp(1 / 3, 3)
            for q, H, n in zip(gain, healthy, now)
        ]
    setf([lambda a, m=m, q=q: a * m * q for m, q in zip(alive, gain)])
    show("   ... + homeostasis", evaluate(test, h["top"]), **facts, k=k, homeo=1, gone=gone)
print(f"[{time.time() - t0:.0f}s]")
