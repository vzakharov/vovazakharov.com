"""The swarm with bursts, leak, lost messages, dead machines and either remedy for them.

argv: label, then key=value over the defaults below.
"""

from spikes import *

o = dict(L=15, burst=1e9, leak=0.0, loss=0.0, dead=0.0, k=1, homeo=0, total=0, known=0, newest=0, ticks=100, seed=1)
for a in sys.argv[2:]:
    q, v = a.split("=")
    o[q] = type(o[q])(float(v))


class Totals(Swarm):
    """A message carries the neuron's running total; the newest one heard wins, per copy."""

    shared = False

    def hear(self, i, a, idx, v):
        if i not in self.recv:
            records = [(torch.zeros_like(a), torch.full_like(a, -1)) for _ in self.alive[i]]
            self.recv[i] = [records[0] for _ in records] if self.shared else records
            self.buf[i] = {}
        now = self.sent[i].view(-1)[idx]
        for c, j, m in self.deliveries(i, idx, a.shape[-1]):
            self.buf[i].setdefault(self.t + j, []).append((c, self.t, idx[m], now[m]))
        for c, stamp, ix, val in self.buf[i].pop(self.t, []):
            value, age = (z.view(-1) for z in self.recv[i][c])
            newer = age[ix] < stamp
            value[ix[newer]] = val[newer]
            age[ix[newer]] = stamp
        return sum(value for value, _ in self.recv[i]) / len(self.alive[i])


class Newest(Totals):
    """The copies share one record, so the newest total wins whoever sent it."""

    shared = True


t0 = time.time()
# homeostasis draws the losses it tunes against from the global generator.
torch.manual_seed(o["seed"])
short = short(o["seed"])
healthy = score(model(short).logits, short)
show("healthy", healthy, exp="swarm", healthy=1, seed=o["seed"])
rest, theta = calibrate(cal, o["L"])
alive = hosts(o["k"], o["dead"], o["seed"])
if o["homeo"]:
    gain = homeostasis(rest, theta, alive, cal, 0.0 if o["total"] else o["loss"], rounds=2)
else:
    gain = survivors(alive) if o["known"] else ONE
net = Newest if o["newest"] else Totals if o["total"] else Swarm
s = net(rest, theta, alive, gain, o["loss"], seed=o["seed"], burst=o["burst"], leak=o["leak"])
out = s.run(short, healthy["top"], most=o["ticks"])
each = s.total / (short[:, 1:].numel() * sum(width))
show(sys.argv[1], score(out, short, healthy["top"]), exp="swarm", **{q: o[q] for q in ("loss", "leak", "dead", "k", "homeo", "total", "known", "newest", "seed")}, ticks=s.t, per_neuron=each, trace=s.trace)
print(f"   {s.t} ticks, {each:.1f} messages per neuron per token, {time.time() - t0:.0f}s")
