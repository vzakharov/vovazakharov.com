# clouds-walker — the heaps' air steps

Branch `claude/island-clouds-walker`. Verdict: **failed, fallback taken** — today's walker stays untouched. The one change landed is the number a safe walker needs.

| #   | Item                                               | Verdict | Fix       |
| --- | -------------------------------------------------- | ------- | --------- |
| 1   | The shape volume's farthest bend held as a number  | fixed   | d801558d0 |
| 2   | A cell walker crossing ball-free cells in one step | failed  | —         |

## 1. `SHAPE_SPREAD`

How far the heaps' bend can move a point is `2·HEAP_BEND·SHAPE_SPREAD`, 329 m, where `SHAPE_SPREAD` is the farthest any shape-volume read of r, g or b stands from 0.5. It was implicit. `clouds-numbers.ts` now states it as 0.4116. `clouds-numbers.test.ts` re-bakes all seven mip levels in TypeScript and fails if the baked volume's farthest texel (0.41154 after 8-bit rounding) passes the number, or sits more than a metre of bend under it. `pointHash` gained its TypeScript twin in `hash32.ts` for that bake.

## 2. The walker

The walker tested every standing ball near the ray, each inflated by the worst-case bend (329 m) plus `HEAP_BILLOWS` (180 m), and stepped across what they left empty. Run-out share of up-sky pixels, today → walker:

| Pose        | Today | Walker |
| ----------- | ----- | ------ |
| strafe      | 64.1% | 60.4%  |
| sunward-low | 86.2% | 75.1%  |
| low-up      | 53.4% | 45.0%  |
| veil-a      | 65.5% | 61.4%  |

The target was under 5%.

**Why it failed:** the bound is safe but too loose to help. Inflating each ball by about 509 m swallows nearly all the clear air between heaps 2.6 km apart. Each walker step also costs 99 point hashes (4³ + 3³ + 2³ ball candidates) and one weather read, on top of today's heaps evaluation.

Steps per ray (cloud / air / layer jump = total, p99), full frame at 1280x800, today → walker:

- strafe: 1.8 / 39.4 / 14.7 = 56.0, p99 108 → 1.8 / 37.1 / 15.7 = 54.6, p99 108
- veil-a: 3.0 / 50.4 / 13.3 = 66.7, p99 108 → 3.0 / 47.5 / 14.3 = 64.8, p99 108
- orbit, op-far: identical (57.5 and 62.9). Past an 867 m footprint the step is already the stride, so the walker never engages there.

A walker that wins would need a bound tighter than the worst-case bend: the bend's own bound per cell, baked beside the shape volume. That is a mip-like max texture, not a constant.

**op-far's 116 ms** on the operator's GPU is not the air walk. Clouds spend about 63 steps per ray there, 32 of them in air, none of which the walker could touch. A per-pass timestamp query on that machine is what would show where the time goes.
