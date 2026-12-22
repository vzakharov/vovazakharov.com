"""Machines lie: they send plausible activity that belongs to another moment."""

from gpt2 import *

t0, k, f = time.time(), 3, 0.1
h = evaluate(test)
g = torch.Generator().manual_seed(int(sys.argv[1]))
lie = [(torch.rand(k, n, generator=g) < f).repeat_interleave(G, 1) for n in ngroups]


def copies(a, L):
    return torch.stack(
        [torch.where(L[c], a.roll(37 * (c + 1), 1), a) for c in range(k)]
    )


setf([lambda a, L=L[0]: torch.where(L, a.roll(37, 1), a) for L in lie])
show("10% liars, 1 copy", evaluate(test, h["top"]))
setf([lambda a, L=L: copies(a, L).mean(0) for L in lie])
show("10% liars, 3 copies, no plasticity", evaluate(test, h["top"]))

C = [torch.zeros(w, k, k) for w in width]


def rec(i):
    def q(a):
        c = copies(a, lie[i])
        d = c - c.mean((1, 2), keepdim=True)
        C[i].add_(torch.einsum("cbti,dbti->icd", d, d))
        return a

    return q


setf([rec(i) for i in range(len(sites))])
run_only(text("train", 3))
W = []
for c in C:
    # Oja's rule: 'fire together, wire together' with weights kept bounded.
    w = torch.ones(c.shape[0], k)
    for _ in range(40):
        w = torch.einsum("icd,id->ic", c, w).clamp_min(0)
        w = w / w.norm(dim=1, keepdim=True).clamp_min(1e-12)
    W.append((w / w.sum(1, keepdim=True).clamp_min(1e-12)).T)
setf(
    [
        lambda a, L=L, w=w: (copies(a, L) * w[:, None, None]).sum(0)
        for L, w in zip(lie, W)
    ]
)
show("10% liars, 3 copies + Hebbian (Oja)", evaluate(test, h["top"]))
print(f"[{time.time() - t0:.0f}s]")
