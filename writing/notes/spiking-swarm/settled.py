"""Dead machines, spiking net at rest, on ten times more text than the tick-by-tick runs."""

from spikes import *

t0 = time.time()
x = bos(text("test", 6))
h = score(torch.cat([model(b).logits for b in x.split(3)]), x)
cal = bos(text("train", 6))
rest, theta = calibrate(cal, 15)


def run(name, alive, gain):
    setf(settled(rest, theta, alive, gain))
    show(name, score(torch.cat([model(b).logits for b in x.split(3)]), x, h["top"]))
    setf(None)


show("healthy, ordinary numbers", h)
seed = int(sys.argv[1])
if seed == 1:
    run("spikes, all well", whole(), ONE)
alive = hosts(3, 0.3, seed)
run(f"spikes, 30% dead, 3 copies, seed {seed}", alive, ONE)
run("   ... + homeostasis", alive, homeostasis(rest, theta, alive, cal, rounds=2))
print(f"[{time.time() - t0:.0f}s]")
