"""Dead machines, spiking net at rest, on ten times more text than the tick-by-tick runs.

argv: seed.
"""

from spikes import *

t0 = time.time()
x = bos(text("test", 6))
h = score(torch.cat([model(b).logits for b in x.split(3)]), x)
rest, theta = calibrate(cal, 15)


def run(name, alive, gain, **facts):
    setf(settled(rest, theta, alive, gain))
    show(name, score(torch.cat([model(b).logits for b in x.split(3)]), x, h["top"]), exp="settled", seed=seed, **facts)
    setf(None)


seed = int(sys.argv[1])
show("healthy, ordinary numbers", h, exp="settled", seed=seed, healthy=1)
if seed == 1:
    run("spikes, all well", whole(), ONE, share=0, k=1, homeo=0)
alive = hosts(3, 0.3, seed)
run(f"spikes, 30% dead, 3 copies, seed {seed}", alive, ONE, share=0.3, k=3, homeo=0)
run("   ... + homeostasis", alive, homeostasis(rest, theta, alive, cal, rounds=2), share=0.3, k=3, homeo=1)
run("   ... + average survivors", alive, survivors(alive), share=0.3, k=3, homeo=0, known=1)
print(f"[{time.time() - t0:.0f}s]")
