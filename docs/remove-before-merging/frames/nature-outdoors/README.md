# The cube's outdoors, before and after its move into `src/nature`

Six eyes of the cube's world, each as a pair from one camera pose:
`<eye>-before.jpg` is the outdoors drawn from `src/cube/widgets/outdoors` at the
branch's base, `<eye>-after.jpg` the same pose drawn from `src/nature` at
bed8f0e9, with the island's renderer branch merged in. The PNGs behind every
pair are equal pixel for pixel, so a pair that looks different is a JPEG
artefact.

Eyes: `wake-sea`, `wake-cube`, `ladder-foot`, `doorway-out`, `doorway-down`,
`under`.

To shoot them, about ten minutes on headless Chromium's SwiftShader:

```bash
export PUPPETEER_EXECUTABLE_PATH=/opt/pw-browsers/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell
pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out,doorway-down,under --out "$PWD/tmp/outdoors-after"
```

The noise floor, measured as two shoots of the base against each other, runs up
to 29% of pixels differing by a mean of 1.4 levels (`doorway-down`, `wake-sea`).
Every step of the move, and the merged tree, came out at 0.000% against the
second of those shoots.
