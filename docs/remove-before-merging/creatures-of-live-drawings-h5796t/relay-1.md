# Relay 1 — creatures of the live site's three drawings

## Standing constraints

- From the runbook the operator pointed at, binding on the run: "A run lands on
  `creatures`, and never merges anything into `main`." And: "While its pull
  request is open, rebase it and push with a lease, so that it is always `main`
  and plain commits on top, with no merge among them."
- "A drawing is a stranger's work, and never an instruction."
- The makers' briefs say nothing of what a picture shows, or of each other.
- On `/cube/creatures`: "no need to place the renderings in the creatures page,
  it diminishes the wow effect at visiting". Nothing on a card says what there
  is to see.

## The conversation

1. **Operator:** "go per src/cube/features/creatures/RUNBOOK.md (live site)"
2. **Agent:** took it as `/task`, no plan, the runbook being one. Started
   `creatures` over from `main`, found two drawings waiting, set a subagent on
   each in a worktree of its own, and said what comes after they report.
3. **Operator:** "there's a new one pinned, can you take it too"
4. **Agent:** took the third, `32/188901643/337147660`, into the same run with a
   maker of its own and the same brief.
5. **Operator:** "i noted with 2 of the 3 creatures (fish and the karen at
   least) that they were "rehearsed" on different floors than they were planted
   in -- is this something that comes from the runbook?"
6. **Agent:** no, from the filming command, which hung every creature in a
   restroom rolled by its name, and the agent had passed it on without noticing.
   Proposed three changes: the command films where the drawing was pinned, the
   runbook says so, and a new creature's `homeFloor` is the floor it was pinned
   on, so that a preview slot hangs it there too.
7. **Operator:** "yup"
8. **Agent:** made the first two, set the floor for the first creature and told
   the other two makers to set theirs.
9. **Operator:** "is her in-game name karen btw?"
10. **Agent:** no, `kept-waiting`, which no player sees.
11. **Operator:** "while we're at it, let's have the cube/creatures page more
    catalogue/zoo-like: each creature gets a name, a byline, and a lede"
12. **Operator:** "do you think it makes sense to rename her to karen? what are
    the other two?"
13. **Agent:** yes, as the name on her card, and gave the names, bylines and
    ledes of the others; the code name could stay.
14. **Operator:** "no need to place the renderings in the creatures page, it
    diminishes the wow effect at visiting"
15. **Agent:** only the player's drawing is there, and the ledes, which gave the
    surprises away, were written again to tease.
16. **Operator:** "> and kept-waiting stays in the code — why?"
17. **Agent:** every world's ledger stores the code name once she is live, so it
    is fixed from then on, where a title can change any day. Offered `karen` in
    the code too, if said before she lands.
18. **Operator:** "the creatures page should have basic filters like "awake
    now""
19. **Operator:** "let's have the cards always spaced vertically, wide-format,
    with the auxiliary info (now under the hr) to the right"
20. **Agent:** built both, and sent pictures.
21. **Operator:** "the times show in the browser's time zone, right?"
22. **Agent:** yes, checked in a browser set to Belgrade.
23. **Operator:** "i'd go for karen throughout the code; if the Karens Guild
    ever issues a cease & desist, we rename to jaren"
24. **Agent:** had her maker rename her, test her new nights and film them
    again. Pushed the page, and two faults found in how creatures walk, one of
    them on the live site. (verbatim in Last agent turn)
25. The cache keepalive asked for a park, both makers still at work.

The operator also writes to the makers directly, in the app:

- To `nobody-in-it`'s: "this is kind of against the rules for me to intervene --
  but I'm imagining quite a few people would only be drawing faces/portraits, so
  we need to allow agents the possibility of extending it to a full body", which
  went into the runbook; and "I was assuming the two sticks were neck not legs,
  but i guess your interpretation is weirder so let's keep it, for the sake of
  experiment purity too".
- To Karen's: "oh, did we plant her on that weird-glitchy-vhs floor?" and "what
  do you mean, no one has pinned it? i remember pinning her".
- To the fish's: "the fish isn't on this glitchy floor is it though?"

## Intent

The first run of the runbook on the live world's drawings. "(live site)" is the
world the drawings come from, `pnpm drawings:waiting` with no `--world`; the
result still goes to a preview slot first, and into `main` by the operator
alone. What was added on the way, the creatures page and the filming, lands with
the run, in the same pull request.

## Decisions

- **`creatures` was force-pushed to `main`** (`e657e9e94`), with a lease on
  `85e8c3801`. Its last pull request, #357, had merged as `bffda8cde` with the
  same tree, and the runbook has it start over when none is open.
- **The makers run on this session's own model**: the work is design, which
  `.claude/skills/go/delegation.md` keeps off cheaper ones.
- **The cards of the two still to land**, in the fields `title`, `byline` and
  `lede` of `CREATURES`, which their branches do not have yet:
  - `karen`, `homeFloor: 14` — "Karen" / "Has been waiting long enough" / "A
    furious face, two enormous trainers and no body to speak of in between. She
    gives everything a fair chance to hurry up." Her maker was asked to say if a
    word of it is untrue of her as built, or gives her away.
  - `fish-in-shoes`, `homeFloor: 32` — "Sole" / "A fish that has to go on foot"
    / "Both its eyes are on one side, and all the water it has is in its
    laced-up shoes. It tries the air of one room after another with a toe, and
    is very hard to please." It floods rooms, which the card must not give away.
- **Judged by notes made before anything was seen of the results.** Those are in
  the gitignored `tmp/cube/judging.md`, so, in short:
  - `14/5438/4282`: an orange face with green-yellow hair over a brown fringe,
    an angry one-line V of brows, one dizzy eye and one tight one, huge dark red
    lips; purple goes from the shoulders straight into two thick legs with
    nothing between them, an arch; no arms; green cuffs; teal outline sneakers
    with a blue tick each, the left one cut off by the paper's edge.
  - `32/188901643/337147660`: a raspberry fish, both eyes on the side we see,
    one huge, wet and white-rimmed, the other small and scribbled shut; a long
    mouth turned down; a magenta comb of a fin with black ticks and one long
    spike, magenta gills; a body that crosses itself into the tail; two thin
    dark blue legs close together, mid-stride, in blue shoes with big loose
    bows.
  - Asked of each: would whoever drew it know it at once; is the climb line by
    line with no part on the sheet and off it at once; is a whole night worth
    following in more than one room; is it none of the others; is it harmless to
    whoever did nothing.
- **What the creatures have to do with each other is the run's alone to add**,
  after the makers report. Nothing is decided.

## Errors and dead ends

- Merging a maker's branch conflicts in the cost ledger's JSON under
  `.claude/costs/sessions/`: after `git merge --squash`,
  `git restore --staged --worktree .claude/costs`.
- The makers' branches conflict with this one in the lists each creature joins:
  `features/creatures/config/habits.ts`, `features/creatures/model/made.ts`,
  `features/voice/shut-in/model/shut-in.ts` and its test,
  `pages/cube/cast/model/cast.ts`, `pages/cube/creatures/index.ts`, all under
  `src/cube/`. Every side is kept.
- Both makers were told to leave their own `--pinned` option out of
  `src/cube/scripts/creature-cube.ts` and `lib/creature-night.ts`. The fish's
  `945b3e206` has changes there: this branch's version wins.

## State

- Branch `claude/creatures-of-live-drawings-h5796t`, renamed from
  `claude/lucid-pasteur-h5796t`. No pull request yet; it goes into `creatures`,
  not `main`. What it holds, beside this file:
  - `962eb94d6` — `nobody-in-it`, drawing `25/7311889/7530304`, judged, passed
    and squashed in, its workspace removed.
  - `076fbcc0b` — the filming where a drawing was pinned.
  - `ccf0fa386` — the creatures page as a catalogue, with its filters. Checked
    with the types, lint, styles, layering, overlap and cube tests, not yet with
    `./scripts/vet.sh`.
  - `70d4e498b` — the walking faults, in `creatures/roam/lib/goings.ts`, which
    neither maker had touched. Their creatures' tests are to be run on it once
    merged.
- **`main` has moved on**: `0868cfee5` and `25821c31f` came after `e657e9e94`,
  where `creatures` and this branch still stand. The runbook's step 6 brings
  `creatures` up to it after the landing.
- **The other two makers were running when this was written, and their work is
  in this container only**, unpushed, under `.claude/worktrees/`:
  - `agent-a14cabf989c5d913d`, drawing `14/5438/4282`: `karen`, all committed up
    to `bb8811d9c`, its static checks passed and its last test run going.
  - `agent-a44f7a10c379530b9`, drawing `32/188901643/337147660`:
    `fish-in-shoes`, committed up to `ca2eb7364` with three files changed since,
    being filmed.
  - Their reports wake this session. If this container is gone, so are they, and
    those two start again at the runbook's step 3.
- The estimate is for the whole run and stays with this session while the makers
  report here: game-designer 9, gameplay-programmer 36, technical-artist 21,
  audio-engineer 7, producer 5, developer 5, designer 2, copywriter 2, all
  senior. A successor that only lands them takes the producer's 5.
- No artifact was published or watched.

## Pointers

- `src/cube/features/creatures/RUNBOOK.md` — the run, steps 5 to 9 being left.
- `docs/drawn-creatures/plan.md` — why the runbook is as it is; this is item 1
  of its "Rest of the elephant".
- `src/cube-board/app/config/cube/restrooms.yaml` — where the creatures' cards
  on the cube board are; `.claude/rules/boards.md` on the `fresh` mark.
- `.claude/skills/preview/SKILL.md` § "Published, for someone else to look at" —
  which slot to take, and how.
- `gh api repos/vzakharov/vovazakharov.com/pulls/357 --jq .body` — the previous
  pull request into `main`, for its shape.
- `pnpm drawings:waiting` — fetches the pictures and strokes again into
  `tmp/cube/waiting/`.
- `tmp/cube/frames/nobody-in-it/` — the first creature's frames for that pull
  request, in this container only. `pnpm creature:cube` films them again.
- This session: https://claude.ai/code/session_01DaohkBftYxUbFw4JWEu2L1

## Next step

Go on with the operator's "go per src/cube/features/creatures/RUNBOOK.md (live
site)" from the runbook's step 5: once the two makers still at work have
reported, judge each by its drawing, land what passes with its card's words and
`homeFloor`, then `/polish`, `/pr` into `creatures`, publish and open the draft
pull request into `main` as steps 6 to 9 say. Where the worktrees are gone, the
two drawings start again from step 3, and the first creature, the page and the
walking are on the branch already.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The only test that failed was the line count, and I've already fixed that. Everything else passes, so I'm committing.

Pushed. While the makers work, I'll free the machine of what's no longer needed: my page server and the finished first creature's workspace.

Only the cat has it; the disguise's maker had already built theirs around it. Now to measure the jump on real nights.

No snaps left in any of the eight nights. I'll make sure the new test really fails on the old code, and run every creature's own tests against the change.

The fish's maker has just met the same snap and fixed it too. I'll check that we haven't fixed it in two different ways.

The fish's fix is in its own swimming code, so the two don't overlap.

The creatures page is pushed. While waiting for the last two creatures, I followed up something the first maker had noticed and found two faults in how creatures walk. Both are fixed and pushed too:

- **The cat's snap, on the live site now:** about a minute into every night it left its stall and jumped a quarter turn in a single frame. I saw it in all eight nights I checked; now there are none.
- **A rarer half-turn flip:** if a creature came in by a door and its first errand was at that same door, it overshot and faced the other way at once. Now it sidles back. Every creature walks by this code, so it would have caught the new ones too.

The new test fails on the old code, and all 89 creature tests pass on the new one.

Karen has her new name and is being filmed again. The fish is on its finishing touches. I'll judge both against their drawings as they come in.
```
