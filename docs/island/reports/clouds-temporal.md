# clouds-temporal — one ray in a block, the rest carried over

Branch `claude/island-clouds-temporal`. Verdict: **share 4 holds in low flight and fails at orbit**. Fast flight at 230 m/frame is clean. Pose (a) is clean too. At the orbit pose a regular lattice covers the deck, and it comes from the fresh low march, not the carry.

| #   | Item                                                       | Verdict | Fix       |
| --- | ---------------------------------------------------------- | ------- | --------- |
| 1   | Dotted skirts: the range fit kept sky inside a heap's edge | fixed   | 4fe8f9171 |
| 2   | Notched block stair along heap tops                        | fixed   | 54d996154 |
| 3   | Burst shoots of a move captured a still frame              | fixed   | b43ded550 |
| 4   | Lattice at orbit in continuous flight                      | open    | —         |
| 5   | Pixelation with the eye still: wind drift not carried      | open    | —         |
| —   | Faint block grid inside near heaps                         | open    | —         |

## 1–2. What the resolve does

The fresh pixel of each share×share block is marched. Every other pixel takes the last frame's light, read where the point it shows stood on the last screen. Doubt is the gap, in half pixels, between that place projected at the fresh front and at the carried front, or at the nearest front around. Where that doubt is large, or the last frame saw nothing there, the fresh pixels stand in, filtered up. A heap's edge softens for a frame and never trails.

- **Skirts** came from clamping the past to the fresh neighbours' range, which kept sky dots inside a heap's edge. The clamp is gone. In doubt the fresh pixels stand in whole.
- **Notches** came from a stand-in pixel whose light showed cloud while its front was clear, so the show pass dropped it. The nearest front around now stands in for the front.

## 3. The shoot tool

Before b43ded550, every `--fly`/`--pan` burst frame was one more frame at the same place after the move. It carried the last frame whole, which no flight does. Every flying pair taken before that commit, `fly230-*` and `op-far-pan-*` here included, shows a still frame, and so understates share 4's faults. The burst now captures the frame the move drew.

Shoot frame times (2–12 ms) are what the page spends per frame, not GPU time. They are not an fps.

## 4. Flying pairs after the fix

Frame 7 of an 8-frame burst, whole above share 4:

- `flying230-whole-over-share4-f7.jpg`: 230 m/frame at 10.31804,-0.22420,2731.4,301.3,27.4. The heaps are slightly softer, with no dots, notches or block edges. 4.2% of pixels are off by more than 16. This is the accepted speed softness.
- `flying-pose-a-whole-over-share4-f7.jpg`: 246 m/frame at the operator's pose (a), 10.21559,0.28501,4292.8,312.1,18.6. As at 230 m: 4.1% of pixels off by more than 16, nothing discrete.
- `docs/island/frames/third-run/orbit-lattice-whole-over-share4.jpg`: 29 km/frame at the operator's pose (b), 27.16658,-13.89224,997354.8,96.7,28.1. A regular lattice of dots and streaks covers the deck and the near heap. 17% of pixels are off by more than 16. This is discrete, and worse than the skirts.

The orbit lattice is not the history. A diagnostic gate put every carried pixel in doubt once the eye moved more than 2 km in a frame, so at orbit every frame showed only the fresh pixels filtered up. The lattice stayed (19.9% of pixels off by more than 16, against 17.2% ungated): `debug-orbit-gate-whole-ungated-gated-f7.jpg`, whole, ungated, gated. The fresh low march at share 4 is itself latticed at that pose while the eye moves, and a still eye hides it, since there the history covers it. Ruled out: aliasing of the fresh pick, local versus planet axes, a one-frame lag in the view-projection, and the reprojection itself. Next is the low march: paint its fresh light alone at orbit, moving, and compare its block's ray with the whole march's ray for the same pixel.

## 5. Pixelation with the eye still

The operator sees heaps go pixelated while standing still at share 4. Placement ignores the clouds' own drift: `placeThen` reprojects by the eye's move alone. With the eye still, every carried pixel lands on itself, the doubt is 0, and history is taken everywhere, always. Each pixel is renewed once in 16 frames, in the 4×4 phase order. The deck drifts at about 5.9 m/s (`WIND`), about 1.6 m per cycle at 60 fps, which near a heap is about one half-frame pixel. So the pixels of one block show the heap at up to 16 frames' different ages, a staircase at its edges and in its texture.

The fix is to carry the drift in `moved`. The deck turns about the pole by `da = 2π·Δt / DECK_TURN` a frame, so a point that stands at `p` now stood at `p + da·(−p.z, 0, p.x)` on the last frame. Near the eye that is the constant `da·(−eye.z, 0, eye.x)` added to the eye's move, in float64 on the CPU. It is written and typechecks, but it is not committed because it is unproven. The bends stand still while the bodies drift, and the weather turns on its own, so how much it buys needs a still burst before and after. That pair was not reached: the beach pose (17.98970,21.52376,90.5,77.8,14.9) renders at about 2.5 minutes a frame under the shoot tool, and a pair needs 33 frames, two full cycles, at share 4 before, at share 4 after, and whole. The code, in `frame()` before the uniform is written:

```ts
const turn = (2 * Math.PI * (view.seconds - from.seconds)) / DECK_TURN;
const [x, , z] = view.eye;
const drift = [-turn * z, 0, turn * x]; // added to the eye's move, per axis
```

## 6. Next step: motion smear

The operator welcomes softness at speed. Where `held > 0`, tap the low grid 2–3 times along the screen-space reprojection offset (`was − here`, in pixels), scaled by `held`, in place of the single filtered read. Unlike a wider isotropic filter, this blurs along the motion, not across it. It costs 2–3 extra texture samples per stand-in pixel and nothing on carried ones. It hides block edges in fast flight. It cannot fix item 4, whose fresh pixels are themselves latticed.
