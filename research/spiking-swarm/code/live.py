"""Ordinary activations with exact knowledge of which copies survived.

Run on the same passages and damage masks as dead.py. Every surviving copy
sends the same value, so their average is that value if any copy survives.
Zero is the fallback for a missing piece. No calibration or gain fitting.
"""

from gpt2 import evaluate, hosts, setf, show, test

healthy = evaluate(test)
for share in (0.1, 0.2, 0.3, 0.4, 0.5):
    for seed in range(1, 6 if share == 0.3 else 4):
        copies = hosts(3, share, seed)
        setf([lambda a, present=c.any(0): a * present for c in copies])
        show(
            "Three copies, average survivors",
            evaluate(test, healthy["top"]),
            exp="live", k=3, share=share, seed=seed,
        )
