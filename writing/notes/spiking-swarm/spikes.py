"""GPT-2 whose MLP neurons and attention heads talk only in signed unit spikes.

A unit's spike means "I am one threshold further from my resting level". The
receiver adds spikes up and never replies. Each text opens with the same
<|endoftext|>, which sees only itself, so its activity is a wired-in constant.
"""

from gpt2 import *


def bos(x):
    return torch.cat([torch.full((len(x), 1), 50256), x], 1)


def calibrate(cal, levels):
    seen = [[] for _ in sites]
    setf([lambda a, i=i: (seen[i].append(a[:, 1:].reshape(-1, a.shape[-1]).clone()), a)[1] for i in range(len(sites))])
    run_only(cal)
    setf(None)
    rest, theta = [], []
    for s in seen:
        s = torch.cat(s)
        r = s.mean(0)
        top = (s - r).abs().kthvalue(int(len(s) * 0.999), 0).values
        rest.append(r)
        theta.append((top / levels).clamp_min(1e-6))
    return rest, theta


def hosts(k, dead, seed):
    """alive[site][copy, unit]: which copies sit on a machine that still runs."""
    g = torch.Generator().manual_seed(seed)
    return [(torch.rand(k, n, generator=g) >= dead).repeat_interleave(G, 1) for n in ngroups]


def settled(rest, theta, alive, gain, loss=0.0):
    """The state once every spike has landed, computed layer by layer."""

    def make(i):
        k = len(alive[i])

        def f(a):
            n = ((a - rest[i]) / theta[i]).round()
            if loss:
                got = sum(
                    torch.binomial(n.abs(), torch.full_like(n, 1 - loss)) * alive[i][c]
                    for c in range(k)
                ) * n.sign()
            else:
                got = n * alive[i].sum(0)
            out = rest[i] + theta[i] * gain[i] * (got / k)
            out[:, 0] = a[:, 0]
            return out

        return f

    return [make(i) for i in range(len(sites))]


def levels_of(fs, cal, rest):
    s = [torch.zeros(w) for w in width]

    def wrap(i):
        def g(a):
            out = fs[i](a)
            s[i].add_((out[:, 1:] - rest[i]).abs().sum((0, 1)))
            return out

        return g

    setf([wrap(i) for i in range(len(sites))])
    run_only(cal)
    setf(None)
    return s


def homeostasis(rest, theta, alive, cal, loss=0.0, rounds=3):
    one = [torch.ones(w) for w in width]
    whole = [torch.ones(1, w, dtype=torch.bool) for w in width]
    usual = levels_of(settled(rest, theta, whole, one), cal, rest)
    gain = one
    for _ in range(rounds):
        now = levels_of(settled(rest, theta, alive, gain, loss), cal, rest)
        gain = [
            torch.where((u > 0) & (n > 0), q * u / n.clamp_min(1e-9), q).clamp(0.5, 4)
            for q, u, n in zip(gain, usual, now)
        ]
    return gain


class Swarm:
    """Everyone fires at once; each spike takes 1..D ticks, or never arrives."""

    def __init__(self, rest, theta, alive, gain, loss, D=3, seed=0):
        self.__dict__.update(rest=rest, theta=theta, alive=alive, gain=gain, loss=loss, D=D)
        self.g = torch.Generator().manual_seed(seed)
        self.sent, self.recv, self.buf = {}, {}, {}
        self.t = self.fired = self.total = 0

    def site(self, i):
        def f(a):
            if i not in self.sent:
                self.sent[i], self.recv[i] = torch.zeros_like(a), torch.zeros_like(a)
                self.buf[i] = [torch.zeros_like(a) for _ in range(self.D + 1)]
            k, w = len(self.alive[i]), a.shape[-1]
            want = ((a - self.rest[i]) / self.theta[i]).round()
            want[:, 0] = 0
            d = (want - self.sent[i]).clamp_(-1, 1)
            self.sent[i] += d
            idx = d.view(-1).nonzero()[:, 0]
            v = d.view(-1)[idx]
            self.fired += len(idx)
            for c in range(k):
                ok = (torch.rand(len(idx), generator=self.g) >= self.loss) & self.alive[i][c][idx % w]
                when = torch.randint(1, self.D + 1, (len(idx),), generator=self.g)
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

    def run(self, x, ref, every=0, most=400):
        setf([self.site(i) for i in range(len(sites))])
        quiet = 0
        while quiet <= self.D and self.t < most:
            self.fired = 0
            hid = model.transformer(x).last_hidden_state
            self.total += self.fired
            quiet = 0 if self.fired else quiet + 1
            self.t += 1
            if every and self.t % every == 0:
                top = model.lm_head(hid)[:, 1:-1].argmax(-1)
                print(f"   tick {self.t:3d}: {self.fired:8d} spikes, same-as-healthy {100 * (top == ref).float().mean():5.1f}%", flush=True)
        setf(None)
        return model.lm_head(hid)


def score(logits, x, ref=None):
    lg, y = logits[:, 1:-1], x[:, 2:]
    top = lg.argmax(-1)
    ce = torch.nn.functional.cross_entropy(lg.reshape(-1, lg.shape[-1]), y.reshape(-1))
    return dict(ppl=ce.exp().item(), acc=(top == y).float().mean().item(), same=1.0 if ref is None else (top == ref).float().mean().item(), top=top)


def whole(k=1):
    return [torch.ones(k, w, dtype=torch.bool) for w in width]


ONE = [torch.ones(w) for w in width]
