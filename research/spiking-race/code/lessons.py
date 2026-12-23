"""How a finished run leaves its mark on the weights.

A gate a racer got through turns its own incoming weights so that the input it
has just seen would send it `eta` of a spike further the same way. It needs
nothing but that input and its own state. Afterwards it scales the weights back
to their first length, so a gate learns a direction and never grows louder.
"""

from brain import *

# How many words wait at the end of a run.
OFFERED = 4


def arrive(logits, die, wanted=None):
    """The word the winner of a run arrives at, out of those `logits` puts first.

    A likelier word has more wires leading to it, so it is reached more often. A
    team takes `wanted` when it is among them. `logits` come from the brain with
    nobody racing: the words are laid out before the run.
    """
    first = logits.topk(8 * OFFERED).indices.tolist()
    offered = torch.tensor([i for i in first if not unraceable(tok.decode([i]))][:OFFERED])
    if wanted is not None and wanted in offered:
        return offered.new_tensor(wanted)
    chance = logits.softmax(-1)[offered]
    return offered[torch.multinomial(chance, 1, generator=die)[0]]


# A gate whose input barely moves it would need a huge step; this share of its
# layer's mean responsiveness is the least a step is divided by.
FLOOR = 0.05
mlps = [q.mlp for q in layers]
heard = {}
for l, q in enumerate(mlps):
    q.register_forward_pre_hook(lambda _, a, l=l: heard.__setitem__(l, a[0][0, -1].detach().clone()))
lengths = [[w.norm(dim=1) for w in (q.gate_proj.weight, q.up_proj.weight)] for q in mlps]


def learn(mark, eta):
    """Teach the gates in `mark` ([1, TOTAL] of -1, 0, 1) from the last run of the model."""
    for l, q in enumerate(mlps):
        i = GATES[l]
        push = eta * mark[0, edge[i] : edge[i + 1]] * theta[i]
        j = push.nonzero()[:, 0]
        if not len(j):
            continue
        x = heard[l]
        up = q.up_proj(x)
        with torch.enable_grad():
            gate = q.gate_proj(x).requires_grad_()
            open_ = q.act_fn(gate)
            (slope,) = torch.autograd.grad(open_.sum(), gate)
        open_, slope = open_.detach(), slope * up
        give = open_**2 + slope**2
        step = push[j] / (give[j] + FLOOR * give.mean()) / (x @ x)
        q.gate_proj.weight[j] += (step * slope[j])[:, None] * x
        q.up_proj.weight[j] += (step * open_[j])[:, None] * x
        for w, length in zip((q.gate_proj.weight, q.up_proj.weight), lengths[l]):
            w[j] *= (length[j] / w[j].norm(dim=1))[:, None]
