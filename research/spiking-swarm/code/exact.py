"""Does the lossless swarm end where layer-by-layer arithmetic does, and how firm is that answer?

Compare logits on 47 text tokens. Then vary the resting levels on 320 tokens
to measure the layered calculation's sensitivity to rounding.
"""

from spikes import *

rest, theta = calibrate(cal, 15)


def layered(x, rest):
    setf(settled(rest, theta, whole(), ONE))
    logits = model(x).logits
    setf(None)
    return logits


x = short(1)[:, :48]
healthy = score(model(x).logits, x)
s = Swarm(rest, theta, whole(), ONE, 0.0, seed=1, burst=1e9)
out = s.run(x, healthy["top"])
gap = (out - layered(x, rest)).abs().max().item()
show("swarm against layer by layer, 47 tokens", score(out, x, healthy["top"]), exp="exact", ticks=s.t, gap=gap)
print(f"   {s.t} ticks, largest logit difference {gap:.2g}")

x = short(1)
healthy = score(model(x).logits, x)
for size in (1e-7, 1e-6, 1e-5):
    for seed in (1, 2, 3):
        g = torch.Generator().manual_seed(seed)
        moved = [r + size * t * torch.randn(r.shape, generator=g) for r, t in zip(rest, theta)]
        show(f"resting levels off by {size:g} of a spike", score(layered(x, moved), x, healthy["top"]), exp="nudge", size=size, seed=seed)
