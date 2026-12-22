> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# TSIM: the demo as an app, and the paper about it

The toy at `sites/vova/public/tsim/index.html` becomes a React app at
`/tsim-demo`; the measurements made while designing it become a paper at
`/papers/spiking-race`, whose figures are the game itself drawn in a "paper"
palette. Each links to the other.

## What the reader gets

- **`/tsim-demo`** — the race, how to play it, and what in it is measured and
  what is made up. The page's three illustrated sections (speeds, worn routes,
  full stops) move to the paper, which says them with proper numbers. The
  "Decided / Suggested / Open" lists stay out of both: they are our working
  notes, and the transcript beside the paper keeps them.
- **`/papers/spiking-race`** — _There's Something Inside Me: Racing Through a
  Spiking Language Model That Never Resets_. Its question: if players' extra
  spikes choose the words, and every finished run teaches the network, does it
  survive them?
- **`/tsim/`** forwards to the demo until the real game takes the address, so
  the preview link already handed out keeps working.

## Order

1. **Rescue the experiments.** They live only in a scratch directory. They move
   to `research/spiking-race/code/` as importable modules that append to
   `results.jsonl`, and start running first, because the machine has four cores
   and the runs take longest.
2. **The app.**
3. **The palette and the shots.**
4. **The paper**, once its numbers exist.
5. **The transcript**, last thing before the push.

## 1. The app — `src/tsim-demo/`

`masd.json`: `"tsim-demo": ["kernel"]`, above `vova`, which gains it as a
parent. `PAGE_ROUTES.tsimDemo` puts it in the sitemap. The router is
`sites/vova/app/(game)/tsim-demo/page.tsx`, one re-export, on kernel's bare
layout like the other games.

- **`model/`** — the rules as they are now, no change in play. The toy keeps the
  whole race in module variables; here it is one `Race` value passed to every
  function, its randomness included, so a race replays from its seed. Files by
  noun: settings, words (the tree of real next words), net, traffic, rider,
  race, and a bot that plays.
- **`ui/`** — the painter, taking a canvas context, a race and a palette; the
  canvas component and its input; the page and its text.
- **Tests** — on the model, where the toy had scratch scripts: a wire picked
  with a key is the wire ridden, black never fills a ring, no neuron jams over
  long runs, going back works, a race ends at a full stop, one seed gives one
  race.

## 2. The paper palette

A palette is a record of every colour the painter uses; `night` is today's.
`paper` is white ground and ink lines, with the plots' orange for you and blue
for your friend, so that white spikes are outlined and black ones solid. The
site shows every figure in the reader's colour scheme, so `paper` has a dark
half. `/tsim-demo?palette=paper` plays in it.

`pnpm shoot:tsim` bundles the painter into a blank page, plays a seeded race to
a named moment and saves it: no server, and the same picture every time.

A shot goes into the paper through a plot: `plots/ferry.tex` places
`shots/ferry.{light,dark}.png` and sets the labels over it in the paper's own
type. The TeX renderer needs one change for that, hashing the PNGs with the rest
of a plot's sources.

## 3. The paper — `research/spiking-race/`

Same layout and tools as `spiking-swarm`. What it reports, each from a committed
run, with more seeds than the first tests had:

- **Traffic.** How many spikes a word takes, how the two kinds split, how few
  ticks the first wave takes, how closely a busy neuron's spikes follow each
  other. It is what the game's trains and its white and black come from.
- **Steering.** How many well-placed extra spikes force a word or a full stop,
  at each place in a sentence.
- **Wear.** What the brain says after many races, depending on who teaches: one
  racer, a crowd, teams with favourite words, random pushers.
- **One route raced over and over.** How busy it gets and when speech breaks.
- **Speeds.** Who ends up teaching when everybody finishes their run.

A paragraph says plainly that racers are simulated, the model is one small one,
and the learning rate is picked by hand.

## 4. Vet

`swarm-data` becomes one entry per paper with a `code/report.py`, found by a
glob as the social cards are.

## DRY notes

- **Shared: the papers' preamble and plot style.** Both papers want the same
  packages, macros and colours, so they move to `research/shared/` and each
  `paper.tex` inputs them. The first paper is rendered again as the check: its
  drawings must come out the same.
- **Shared: one painter** for the game, its paper palette and the figures. The
  alternative, drawing the figures in TikZ, would be a second picture of the
  game that drifts from it.
- **Shared: the bot** plays in the tests and in the shots.
- **Shared: the word tree** has one source, the script under `research/`, which
  writes the JSON the app reads.
- **Reused:** kernel's `constructMetadata`, `PAGE_ROUTES` and render manifest;
  the browser and bundling helpers the clip's scripts use; the whole
  `content:tex` pipeline; `publish-transcript.py`.
- **Not shared: the two papers' experiment code.** One spreads GPT-2 over
  machines that die, the other lets racers push Gemma and teaches it; they have
  the spike threshold in common and nothing that runs. `report.py`'s dozen lines
  of write-or-compare are repeated, so each paper's folder can be run on its
  own.
- **Not shared: the other games' engines.** `scene` and `board` drive Phaser and
  3D; this is one 2D canvas.
