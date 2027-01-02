# Relay 1: how many creatures the cube can hold, and how to price them

## Standing constraints

None said in this session. His standing preferences are in
`.claude/voice/operators/vzakharov.md`; the one that bears on this thread: a
design discussion stays open for as long as he keeps it going, with no summing
up of "the design" and no "should I write this up?".

## The conversation

1. **Operator**, the only message so far:

   > so imagine cube gets popular, and everyone starts drawing creatures. how
   > many can the codebase handle before it becomes unmanageable? I was thinking
   > setting some huge price as standard but introducing a "discount" that leads
   > to the current price. as we get closer to the "limit", the price gets closer
   > to the exorbitant one
   >
   > (currently we've had two runs of 3 each, last one is still unmerged at #386)

   **Agent**: read as a question (rung 2 of the entry ladder), so nothing in the
   repo was changed. About 30 creatures as things stand, about 100 with creature
   code loaded on demand and tests split, more only if new ones stop changing the
   shared game. The curve is right, calling it a discount is not; proposed price
   = 12,000 ÷ places left, counting drawings when pinned and cubons too, and, as
   an alternative, keeping the pin at 500 and making only the climbing out
   scarce. (verbatim in Last agent turn)

After that only the keepalive's last wake, which asked for this park.

## Intent

To know where the limit on creatures lies and to have the price hold demand
under it, approaching an exorbitant one as the limit nears. He ruled nothing out
yet and has not answered any of the proposals.

## Decisions

None is his yet. What the agent proposed, and what each beat:

- **Places**: a cap on creatures alive at once, "places left" being the cap less
  those alive and the drawings waiting. Beat a cap on how many were ever made,
  since retiring one, which `docs/drawn-creatures/plan.md` already plans, frees
  its place.
- **Price = 12,000 ÷ places left**, for a cap of 30 with 6 taken: 500 at 24
  left, 1,000 at 12, 2,000 at 6, 12,000 at the last. 12,000 is his "huge price",
  and today's price comes out as it is. It would stand in for the base of 500 in
  `BASES.drawing`, still multiplied up the floors.
- **Not called a discount**: with cubles on sale for money, a reference price
  nobody paid is a fictitious discount under EU and US consumer rules. The line
  offered instead: "24 places left. The next one is 500." This is from general
  knowledge; no law was looked up.
- **Counted at the pin, not at the merge**, or a crowd pins at the low price in
  one evening.

## Errors and dead ends

- Nothing failed that matters. The frame-time figures are from Node on this
  4-core container, two processes at a time, with no phone and no GPU in it; the
  "about 100" is a judgement, not a measurement.

## State

- Branch `claude/creature-limit-pricing-qi75s8`, renamed from
  `claude/clever-feynman-qi75s8`, which was never pushed. It holds this file and
  nothing else, on top of 9ff4c443b, one commit behind `main`. No PR, no plan.
- **#386 was merged after the answer was given**, as 5b99f5537 on `main`, so all
  six creatures are on `main` now, and the answer's "counting #386" is out of
  date in that alone.
- Estimate: 3 h senior architect ("the limit has to be measured across bundle,
  frame time, tests and coupling before it can be named") and 1 h senior
  game-designer ("a price that rises with scarcity has to fit the cube's cubles,
  cubons and public ledger"). It covers the question alone; building any of it
  is the next session's to estimate.
- Nothing is running: no CI, no PR subscription, no scheduled check-in, no
  artifact published or watched.

## Pointers

What was measured, on #386's head 3b14d3c64, and is nowhere in the tree:

- Lines per creature, its drawing and cry included: cat-in-a-mug 3,451,
  nobody-in-it 3,927, sidelong 4,060, dancing-one 4,811, jarren 5,947,
  fish-in-shoes 6,108. `src/cube` has 178,595 lines of TypeScript with them.
- Minified script per creature 33 to 65 KB, 285 KB for the six; the bundle of
  `pages/cube/cast` with all it imports is 1,443 KB, 455 KB gzipped. Every
  creature is a static import of `src/cube/pages/cube/cast/model/cast.ts`.
- Each creature's own tests: 20 to 56 s wall; `cast.test.ts`, which goes through
  all of them, 78 s.
- `creaturesOut` per frame: 0.8 to 6.5 ms (median) for a creature in view, 0.02
  to 0.05 ms for one far off. A third are out at any instant. A night's route
  takes 6 to 166 ms, in a worker.
- #386 edited 25 files of the three older creatures and 70 shared files of the
  cube and its backend.
- API cost at list prices, from the `cost-ledger` branch: the second run $187.03
  and $61.82, so about $83 a creature; the first $46.64, and $256.51 for the
  session that carried it on and built the roaming.
- The ledger's nightly copy of 2027-01-01 (`git show origin/ledger:ledger.json`)
  had five drawings, none paid for in cubles, two of them by cubon.

In the tree:

- `src/cube/entities/world/thing/model/price.ts`: what everything costs, by
  floor alone; a drawing's base is 500, charged as 499.
- `src/cube/shared/backend-protocol/world.ts`: the gifts, 400 first and 100 a
  day, never past a balance of 400, so they cannot pay for a pin.
- `src/cube/features/creatures/RUNBOOK.md`: how creatures are made, and that one
  "may change the game where it has to".
- `docs/drawn-creatures/plan.md`: retirement, and the cubles kept `reserved`
  until a creature climbs out.
- `docs/cube-payments/plan.md`: selling cubles through Polar, not built.

The way back to this session's transcript:
https://claude.ai/code/session_01DaohkFQ8NcWssRqGy1Bpib

## Next step

Wait for the operator. The question is answered and nothing is pending; what he
says next about the limit or the price continues the discussion. Should he ask
for any of it to be built, that is a change to the codebase, and `/task` takes
it.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Rung 2 of the ladder: you're asking a question, not for a change, so I'll look at how cube stores its creatures and answer without editing anything.

The code side is clear enough. Next I'll measure what one creature costs in download size, frame time, test time and money.

Tests cost about 50 seconds per creature on this machine. One measurement is left: what a creature costs a player's device per frame, both in view and far away.

Hi Vova! **About 30 creatures as things stand, and we have six counting #386.** Bulk isn't the main problem. Each creature is a small program that is allowed to change the game around it, so each new one has to get along with all the others.

[vzakharov/vovazakharov.com#386](https://github.com/vzakharov/vovazakharov.com/pull/386) shows it. Adding three creatures also meant editing 25 files of the older three and about 70 shared game files. It works the other way too: new kinds of furniture have to make sense to Jarren, who kicks things, and to Nobody, who wears them.

| Per creature | Now | At 30 |
|---|---|---|
| Code | ~4,700 lines | about as much as the rest of the cube |
| Script every visitor downloads, before compression | ~48 KB | more than the rest of that part of the game |
| Tests, on this 4-core machine | ~50 s | ~25 min for a change that touches them all |
| Making it, at API list prices | ~$83 in this run | the same each |

- **Frame rate isn't the limit:** a creature out of sight costs about 0.03 ms in the main per-frame call. I measured that here, not on a phone.
- **Getting to about 100 (my guess):** load each creature's code only when it's needed, and split up the tests. Past that, new creatures would have to stop changing the shared game.
- **You may run out first:** you play every creature before it merges, and no refactoring makes more of you.

**On the price, I like the curve, but not calling it a discount.** Once cubles cost real money, a "full price" nobody ever paid is a fake discount, which EU and US consumer rules frown on. The true version also sells better: "24 places left. The next one is 500."

Your idea then fits in one line: **price = 12,000 ÷ places left**.

| Places left | 24 (now) | 12 | 6 | 3 | 1 |
|---|---|---|---|---|---|
| Cubles | 500 | 1,000 | 2,000 | 4,000 | 12,000 |

- **Count drawings when they're pinned, not when they're merged.** Otherwise fifty people could pin at 500 in one evening, before the price moves.
- **Cubons have to take up places too.** Today they're the only real way in: pinning costs 499 at its cheapest, daily gifts stop at 400, and cubles aren't on sale yet. Until they are, the limit is really how many cubons you hand out.
- **Retiring a creature frees its place**, so the cap is on how many live at once, not on how many were ever made.
- **500 cubles may be far too cheap.** If they end up selling for less than about $83, every early creature loses money, and the "exorbitant" end may just be the honest price.

You could also split the purchase: pinning stays at 500 forever, and only the climbing out gets scarce. A drawing with no creature already heaves and cries in its paper all night, so a full cube would still have somewhere to put people's art. It would just be a bit louder in the restrooms.
```
