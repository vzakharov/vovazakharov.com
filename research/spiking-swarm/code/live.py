"""Ordinary activations with exact knowledge of which copies survived.

Run on the same passages and damage masks as dead.py. Every surviving copy
sends the same value, so their average is that value if any copy survives.
Zero is the fallback for a missing piece. No calibration or gain fitting.
"""

from gpt2 import evaluate, hosts, setf, show, test
from masks import SHARES, mask_seeds

healthy = evaluate(test)
for share in SHARES:
    for seed in mask_seeds(share):
        copies = hosts(3, share, seed)
        setf([lambda a, present=c.any(0): a * present for c in copies])
        show(
            "Three copies, average survivors",
            evaluate(test, healthy["top"]),
            exp="live", k=3, share=share, seed=seed,
        )
