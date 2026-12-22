"""Neurons with no surviving copy: can each layer relearn its old output alone?

argv: seed.
"""

from gpt2 import *

t0 = time.time()
h = evaluate(test)
C = [torch.zeros(w, w) for w in width]


def rec(i):
    def q(a):
        x = a.reshape(-1, a.shape[-1])
        C[i].addmm_(x.T, x)
        return a

    return q


setf([rec(i) for i in range(len(sites))])
run_only(text("train", 24))
print(f"[recorded {time.time() - t0:.0f}s]", flush=True)
orig = [p.weight.clone() for p in sites]
for f in (0.1, 0.3):
    facts = dict(exp="relearn", share=f, seed=int(sys.argv[1]))
    g = torch.Generator().manual_seed(int(sys.argv[1]))
    alive = [(torch.rand(n, generator=g) > f).repeat_interleave(G) for n in ngroups]
    for p, o in zip(sites, orig):
        p.weight.copy_(o)
    setf([lambda a, m=m: a * m for m in alive])
    show(f"{f:.0%} gone for good, no copies", evaluate(test, h["top"]), **facts, relearned=0)
    for p, o, m, c in zip(sites, orig, alive, C):
        # Survivors learn to say, on remembered input, what the dead used to say.
        A = c[m][:, m]
        lam = 0.03 * A.diagonal().mean()
        D = torch.linalg.solve(A + lam * torch.eye(len(A)), c[m][:, ~m] @ o[~m])
        w = o.clone()
        w[m] += D
        p.weight.copy_(w)
    show("   ... + layers relearn locally", evaluate(test, h["top"]), **facts, relearned=1)
print(f"[{time.time() - t0:.0f}s]")
