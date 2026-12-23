"""Which gates let no racer in, for carrying too much traffic.

A gate's traffic is the spikes it sends for a word with nobody racing, and its
usual traffic what the untaught brain would send for the same words, each
averaged over about the last ten. A gate that usually sends hardly any is
measured against the average gate instead, or one spike would shut it.
"""

from lessons import *

weights = [w for q in mlps for w in (q.gate_proj.weight, q.up_proj.weight)]


def watcher(limit):
    """A `watch(t, x)` that says which gates are shut on lap `t`: those past `limit` times their usual traffic.

    Call it before the lap's first lesson, from the brain nobody has taught yet.
    """
    kept = [w.data.clone() for w in weights]
    now, usual = torch.zeros(TOTAL), torch.zeros(TOTAL)

    def swap_brains():
        for i, w in enumerate(weights):
            w.data, kept[i] = kept[i], w.data

    def watch(t, x):
        share = max(0.1, 1 / t)
        now.lerp_(sent(x)[0].abs(), share)
        swap_brains()
        usual.lerp_(sent(x)[0].abs(), share)
        swap_brains()
        floor = usual[gated].mean().item()
        return gated & (now > limit * usual.clamp_min(floor))

    return watch
