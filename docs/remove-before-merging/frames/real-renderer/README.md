# The `real` look beside `plain`, pose for pose

Each pair is one pose over the inlet's beach on world 1 at 1280x800:
`<shot>-before.jpg` in `plain` (three.js), `<shot>-after.jpg` in `real` (raw
WebGPU). Headless Chromium draws both on SwiftShader.

```bash
export PUPPETEER_EXECUTABLE_PATH=/opt/pw-browsers/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell
S="--shot orbit:19.968,4.751,20000000 --shot km1000:19.968,4.751,1000000 \
  --shot km10:19.968,4.751,10000 --shot m100:19.968,4.751,100 \
  --shot m2:19.968,4.751,2 --shot first-tile:19.968265,4.750977,10000,0,0"
pnpm shoot:island --world 1 --backend webgpu --look real --size 1280x800 --out tmp/judge/after $S
pnpm shoot:island --no-build --world 1 --look plain --size 1280x800 --out tmp/judge/before $S
```

The land is the thing compared: its shape, placement and colour bands. The sea
in `real` is a flat stand-in, and its sky and haze come from the planet's air
tables, which `plain` does not have, so the two differ there by design.

`first-tile-10km.jpg` is the first frame `real` ever drew, before the land's
colour port and the air.

## The climate belts: `fine` before, `real` after

`belts-<shot>-before.jpg` is `fine` (three.js), `belts-<shot>-after.jpg` is
`real` with the land coloured by climate belt, each still taken once the world's
belts have landed.

```bash
for look in fine real; do
  pnpm shoot:island --world 0 --backend webgpu --look $look --size 1280x800 \
    --out tmp/pairs/w0-$look --shot orbit:20,10,20000000
  pnpm shoot:island --no-build --world 1 --backend webgpu --look $look \
    --size 1280x800 --out tmp/pairs/w1-$look --shot orbit:20,10,20000000 \
    --shot standing:19.968265,4.750977,10000,0,0 \
    --shot inlet-30:19.968265,4.750977,30,0,0
done
```

`world0-orbit` and `world1-orbit` are the two worlds from 20 000 km, `standing`
the inlet from 10 km and `inlet-30` the same place from 30 m, among its trees.
World 1's inlet lies at 20° north, which its climate makes savanna: green-gold
grass in `real` where `fine` draws a temperate meadow.
