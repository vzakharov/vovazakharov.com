"""How much of the brain's speech survives being turned into spikes."""

from brain import *


def guesses():
    return torch.cat([model(x).logits[0].argmax(-1) for x in HELD])


ordinary()
plain, said = surprise(spikes=False), guesses()
spiked = surprise()
show(exp="quality", ordinary=plain, spiking=spiked, same=(guesses() == said).float().mean().item(), tokens=len(said))
