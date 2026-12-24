"""How many tokens the brain says after the opening phrase before it ends the sentence.

options: seed, count (sentences), most (tokens to wait).
"""

from brain import *

o = options(seed=1, count=100, most=40)
torch.manual_seed(o["seed"])
ends = torch.tensor([any(c in tok.decode([i]) for c in ".!?\n") for i in range(model.lm_head.weight.shape[0])])
spiking()
x, over = TITLE.repeat(o["count"], 1), torch.full((o["count"],), o["most"] + 1)
for k in range(1, o["most"] + 1):
    x = torch.cat([x, torch.multinomial(last(x).softmax(-1), 1)], 1)
    over = torch.where((over > o["most"]) & ends[x[:, -1]], k, over)
    if (over <= o["most"]).all():
        break
show(exp="endings", seed=o["seed"], most=o["most"], tokens=sorted(over.tolist()))
