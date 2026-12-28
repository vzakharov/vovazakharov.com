"""What arrives at a gate, and by which roads.

A road is the direct link from one neuron to a later gate on the same word. Its
width is what one spike sent down it does to the gate, its traffic is width
times the spikes sent. Links from earlier words are left out.
options: place, gates (how many to look at), seed.
"""

from brain import *

o = options(place=0, gates=40, seed=1)
x = passage(50_000 + 9_000 * o["place"], 160) if o["place"] else TITLE
g = torch.Generator().manual_seed(o["seed"])
charge = [None] * len(sites)


def site(i, slack):
    def send(a):
        n = (a - rest[i]) / theta[i]
        charge[i] = n[0, -1]
        whole = n.detach().round()
        ends = whole[:, -1] + slack[edge[i] : edge[i + 1]]
        whole = torch.cat([whole[:, :-1], ends[:, None]], 1)
        return torch.cat([a[:, :1], (rest[i] + theta[i] * whole)[:, 1:]], 1)

    return send


with torch.enable_grad():
    slack = torch.zeros(TOTAL, requires_grad=True)
    for i in range(len(sites)):
        hooks[i] = site(i, slack)
    last(x)
sent_ = torch.cat([c.detach().round() for c in charge])
half, against, flips = [], [], []
for _ in range(o["gates"]):
    i = GATES[torch.randint(2, len(GATES), (1,), generator=g).item()]
    live = sent_[edge[i] : edge[i + 1]].nonzero()[:, 0]
    j = live[torch.randint(len(live), (1,), generator=g).item()]
    with torch.enable_grad():
        gate = charge[i][j]
    wide = torch.autograd.grad(gate, slack, retain_graph=True)[0][: edge[i]]
    traffic = wide * sent_[: edge[i]]
    busy = traffic.abs().sort(descending=True).values.cumsum(0) / traffic.abs().sum()
    half.append(int((busy < 0.5).sum()) + 1)
    against.append((traffic.abs() * (traffic * sent_[edge[i] + j] < 0)).sum().item() / traffic.abs().sum().item())
    flips.append((traffic.abs() * (wide < 0)).sum().item() / traffic.abs().sum().item())
show(exp="roads", place=o["place"], half=half, against=against, flips=flips)
