"""How many spike levels GPT-2 needs, and does the free-for-all settle on the same answer?

argv: the level count to also run tick by tick, one spike per tick.
"""

from spikes import *

x = short(1)
healthy = score(model(x).logits, x)
show("healthy (ordinary numbers)", healthy, exp="levels", healthy=1)
for L in (7, 15, 31):
    rest, theta = calibrate(cal, L)
    setf(settled(rest, theta, whole(), ONE))
    lg = model(x).logits
    setf(None)
    show(f"spikes, ~{L} levels, settled", score(lg, x, healthy["top"]), exp="levels", levels=L)
    if L == int(sys.argv[1]):
        t0 = time.time()
        s = Swarm(rest, theta, whole(), ONE, 0.0)
        out = s.run(x, healthy["top"])
        n = x[:, 1:].numel() * sum(width)
        kept = sum(v.abs().sum().item() for v in s.sent.values())
        show(f"swarm, ~{L} levels, random delays", score(out, x, healthy["top"]), exp="chatter", levels=L, ticks=s.t, per_neuron=s.total / n, needed=kept / n, trace=s.trace)
        print(f"   after {s.t} ticks, {s.fired} still firing; largest difference from settled logits {(out - lg).abs().max():.2g}; {s.total / n:.2f} spikes per neuron per token, {kept / n:.2f} net; {time.time() - t0:.0f}s")
