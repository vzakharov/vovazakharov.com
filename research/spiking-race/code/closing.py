"""Which gates let no racer in, for carrying too much traffic.

A gate's traffic is the spikes it sends for a word with nobody racing, and its
usual traffic what the untaught brain would send for the same words, each
averaged over about the last ten words. A gate whose usual traffic is below the
average gate's is measured against that average instead, or one spike could shut
a quiet one.
"""

from lessons import *

weights = [w for pair in incoming for w in pair]


def watcher(limit):
    """A `watch(t, x)` that says which gates are shut on lap `t`: those past `limit` times their usual traffic.

    Make it while nobody has taught the brain yet, and call `watch` once a lap,
    before the lap's first lesson.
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
