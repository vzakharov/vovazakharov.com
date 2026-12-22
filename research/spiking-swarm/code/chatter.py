"""Why the swarm keeps chattering: who needs how many spikes, and which layers are still at it."""

from spikes import *

x = short(1)
healthy = score(model(x).logits, x)
rest, theta = calibrate(cal, 15)
need = []
fs = settled(rest, theta, whole(), ONE)


def spy(i):
    def g(a):
        n = ((a - rest[i]) / theta[i]).round()[:, 1:].abs()
        need.append((n.max().item(), (n > 15).float().mean().item(), n.mean().item()))
        return fs[i](a)

    return g


setf([spy(i) for i in range(len(sites))])
settled_score = score(model(x).logits, x, healthy["top"])
show("spikes each unit needs, attention then MLP by layer", settled_score, exp="needed", most=[m for m, _, _ in need])
print("layer: most spikes any one unit needs (attention, then MLP)")
for l in range(12):
    print(l, *(f"{m:6.0f} (>15: {b:.4%}, mean {a:.2f})" for m, b, a in need[2 * l : 2 * l + 2]))
s = Swarm(rest, theta, whole(), ONE, 0.0)
setf([s.site(i) for i in range(len(sites))])
for t in range(60):
    before = {i: v.clone() for i, v in s.sent.items()} if t in (29, 59) else None
    model.transformer(x)
    s.t += 1
    if before:
        print(f"tick {t + 1}: share of units firing, by layer (mlp/attn):", " ".join(f"{(s.sent[2 * l] != before[2 * l]).float().mean():.0%}/{(s.sent[2 * l + 1] != before[2 * l + 1]).float().mean():.0%}" for l in range(12)))
