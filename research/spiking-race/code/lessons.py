"""What a finished run teaches: the word it arrived at.

A lesson is one plain step of gradient descent on how unlikely the brain found
that word after the text the run started from. The error is passed back through
the spikes as if they were not rounded. It reaches every weight but the table
that turns words into numbers and back.
"""

from brain import *

TABLE = model.get_input_embeddings().weight
taught = [p for p in model.parameters() if p is not TABLE]
for p in taught:
    p.requires_grad_(True)
# How many lessons on the same text are taken in one step, all from the same weights.
AT_ONCE = 22


def learn(x, words, eta):
    """Teach that each of `words`, in this order, can follow `x`. Leaves no extra spikes behind."""
    for some in words.split(AT_ONCE):
        spiking()
        with torch.enable_grad():
            loss = -last(x)[0].log_softmax(-1)[some].sum()
        torch._foreach_add_(taught, torch.autograd.grad(loss, taught), alpha=-eta)
