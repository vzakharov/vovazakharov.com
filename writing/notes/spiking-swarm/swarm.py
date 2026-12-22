"""The swarm with bursts, leak, lost messages, dead machines and homeostasis.

argv: label, then key=value over the defaults below.
"""

from spikes import *

o = dict(L=15, burst=1e9, leak=0.0, loss=0.0, dead=0.0, k=1, homeo=0, total=0, ticks=100, seed=1)
for a in sys.argv[2:]:
    q, v = a.split("=")
    o[q] = type(o[q])(float(v))


class Leaky(Swarm):
    def site(self, i):
        keep = 1 - o["leak"]

        def f(a):
            if i not in self.sent:
                self.sent[i], self.recv[i] = torch.zeros_like(a), torch.zeros_like(a)
                self.buf[i] = [torch.zeros_like(a) for _ in range(self.D + 1)]
            k, w = len(self.alive[i]), a.shape[-1]
            want = (a - self.rest[i]) / self.theta[i]
            want[:, 0] = 0
            if o["leak"]:
                self.sent[i] *= keep
                self.recv[i] *= keep
            d = (want - self.sent[i]).round_().clamp_(-o["burst"], o["burst"])
            self.sent[i] += d
            idx = d.view(-1).nonzero()[:, 0]
            v = d.view(-1)[idx]
            self.fired += len(idx)
            if o["total"]:
                return self.totals(i, a, idx, w, k)
            for c in range(k):
                r = torch.rand(len(idx), generator=self.g)
                ok = (r >= self.loss) & self.alive[i][c][idx % w]
                when = 1 + ((r - self.loss) / (1 - self.loss) * self.D).long()
                for j in range(1, self.D + 1):
                    m = ok & (when == j)
                    self.buf[i][(self.t + j) % (self.D + 1)].view(-1).index_add_(0, idx[m], v[m])
            b = self.buf[i][self.t % (self.D + 1)]
            self.recv[i] += b
            b.zero_()
            out = self.rest[i] + self.theta[i] * self.gain[i] * (self.recv[i] / k)
            out[:, 0] = a[:, 0]
            return out

        return f

    def totals(self, i, a, idx, w, k):
        """A message carries the neuron's running total; the newest one heard wins, per copy."""
        if not hasattr(self, "heard"):
            self.heard, self.mail = {}, {}
        if i not in self.heard:
            self.heard[i] = [(torch.zeros_like(a), torch.full_like(a, -1)) for _ in range(k)]
            self.mail[i] = {}
        now = self.sent[i].view(-1)[idx]
        for c in range(k):
            r = torch.rand(len(idx), generator=self.g)
            ok = (r >= self.loss) & self.alive[i][c][idx % w]
            when = 1 + ((r - self.loss) / (1 - self.loss) * self.D).long()
            for j in range(1, self.D + 1):
                m = ok & (when == j)
                self.mail[i].setdefault(self.t + j, []).append((c, self.t, idx[m], now[m]))
        for c, stamp, ix, val in self.mail[i].pop(self.t, []):
            value, age = (z.view(-1) for z in self.heard[i][c])
            newer = age[ix] < stamp
            value[ix[newer]] = val[newer]
            age[ix[newer]] = stamp
        got = sum(v for v, _ in self.heard[i]) / k
        out = self.rest[i] + self.theta[i] * self.gain[i] * got
        out[:, 0] = a[:, 0]
        return out


t0 = time.time()
x = bos(text("test", 2, L=160))
healthy = score(model(x).logits, x)
cal = bos(text("train", 6))
rest, theta = calibrate(cal, o["L"])
alive = hosts(o["k"], o["dead"], o["seed"])
gain = homeostasis(rest, theta, alive, cal, 0.0 if o["total"] else o["loss"], rounds=2) if o["homeo"] else ONE
s = Leaky(rest, theta, alive, gain, o["loss"], seed=o["seed"])
out = s.run(x, healthy["top"], every=25, most=o["ticks"])
show(sys.argv[1], score(out, x, healthy["top"]))
print(f"   {s.t} ticks, {s.total / (x[:, 1:].numel() * sum(width)):.1f} messages per neuron per token, {time.time() - t0:.0f}s")
