# clouds-temporal — one ray in a block, the rest carried over

Branch `claude/island-clouds-temporal`. Verdict: **share 4 holds in low flight and fails at orbit**. Fast flight at 230 m/frame is clean. At the orbit pose a regular lattice covers the deck, so the default should go back to 1, or share 4 should be limited to low eyes, until that is found.

| #   | Item                                                       | Verdict | Fix       |
| --- | ---------------------------------------------------------- | ------- | --------- |
| 1   | Dotted skirts: the range fit kept sky inside a heap's edge | fixed   | 4fe8f9171 |
| 2   | Notched block stair along heap tops                        | fixed   | 54d996154 |
| 3   | Burst shoots of a move captured a still frame              | fixed   | b43ded550 |
| 4   | Lattice at orbit in continuous flight                      | open    | —         |
| 5   | Faint block grid inside near heaps                         | open    | —         |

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
- `flying-orbit-b-whole-over-share4-f7.jpg`: 29 km/frame at the operator's pose (b), 27.16658,-13.89224,997354.8,96.7,28.1. A regular lattice of dots and streaks covers the deck and the near heap. 17% of pixels are off by more than 16. This is discrete, and worse than the skirts.

At orbit the history is accepted with no doubt and is still misplaced. Paint of the moving frame shows most pixels carried. Still frames there match whole exactly, so the march is not noisy. Ruled out so far: aliasing of the fresh pick, local versus planet axes, and a one-frame lag in the view-projection. What is left is the reprojection's own precision at a 1000 km eye: `placeThen` turns the eye difference and the front into f32 clip space. Next is to paint `was − here` against its expected value at that pose.

## 5. Next step: motion smear

The operator welcomes softness at speed. Where `held > 0`, tap the low grid 2–3 times along the screen-space reprojection offset (`was − here`, in pixels), scaled by `held`, in place of the single filtered read. Unlike a wider isotropic filter, this blurs along the motion, not across it. It costs 2–3 extra texture samples per stand-in pixel and nothing on carried ones. It hides block edges in fast flight and cannot fix item 4, whose pixels are held, not stood in.
