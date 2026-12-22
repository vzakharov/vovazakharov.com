"""Offline corruption by circular shifts, including future tokens at the start.

argv: share of machines lying, seed.
"""

from gpt2 import *

t0, k, f, seed = time.time(), 3, float(sys.argv[1]), int(sys.argv[2])
facts = dict(exp="liars", share=f, seed=seed)
h = evaluate(test)
lie = [~honest for honest in hosts(k, f, seed)]


def copies(a, L):
    return torch.stack(
        [torch.where(L[c], a.roll(37 * (c + 1), 1), a) for c in range(k)]
    )


setf([lambda a, L=L[0]: torch.where(L, a.roll(37, 1), a) for L in lie])
show(f"{f:.0%} liars, 1 copy", evaluate(test, h["top"]), **facts, k=1, hebb=0)
setf([lambda a, L=L: copies(a, L).mean(0) for L in lie])
show(f"{f:.0%} liars, 3 copies, no plasticity", evaluate(test, h["top"]), **facts, k=3, hebb=0)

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
    # Nonnegative power iteration on a batch of healthy, locally shifted inputs.
    # The historical log calls this Oja. No online weight updates are made.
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
show(f"{f:.0%} liars, 3 copies + Hebbian (Oja)", evaluate(test, h["top"]), **facts, k=3, hebb=1)
print(f"[{time.time() - t0:.0f}s]")
