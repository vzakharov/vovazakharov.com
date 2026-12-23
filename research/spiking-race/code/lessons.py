"""How a finished run leaves its mark on the weights.

A gate a racer got through turns its own incoming weights so that the input it
has just seen would send it `eta` of a spike further the same way. It needs
nothing but that input and its own state. Afterwards it scales the weights back
to their first length, so a gate learns a direction and never grows louder.
"""

from brain import *

def arrive(logits, die, wanted=None):
    """The word the winner of a run arrives at: `wanted`, the one a team raced for.

    With nobody aiming it is any word, each as likely as the model finds it from
    `logits`, which come from the brain with nobody racing.
    """
    if wanted is not None:
        return torch.tensor(wanted)
    chance = logits.softmax(-1)
    while True:
        drawn = torch.multinomial(chance, 1, generator=die)[0]
        if not unraceable(tok.decode([drawn.item()])):
            return drawn


def crossing(spikes, toll):
    """How long a gate sending `spikes` takes to get through, in clear gates' times, if running into one costs `toll` of them."""
    return 1 + toll * spikes.abs()


# A gate whose input barely moves it would need a huge step; this share of its
# layer's mean responsiveness is the least a step is divided by.
FLOOR = 0.05
mlps = [q.mlp for q in layers]
heard = {}
for l, q in enumerate(mlps):
    q.register_forward_pre_hook(lambda _, a, l=l: heard.__setitem__(l, a[0][0, -1].detach().clone()))
# Per layer, the weights a lesson changes.
incoming = [(q.gate_proj.weight, q.up_proj.weight) for q in mlps]
lengths = [[w.norm(dim=1) for w in pair] for pair in incoming]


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
        for w, length in zip(incoming[l], lengths[l]):
            w[j] *= (length[j] / w[j].norm(dim=1))[:, None]
