# Relay 1: the cube world's rules out of `app/live`

## 1. Standing constraints

From the operator's opening message, verbatim:

- "Move the code with no change in behaviour, tests beside what they cover."
- "the Durable Object's class name and its migrations must not change." The operator later said of this line: "the agent that set up the task did, I didn't. ok" — so moving the migrations directory with its contents untouched was agreed.
- "Whether `shared` should be looked into too is the operator's call".
- "Done when `app/live` holds only wiring, every existing test passes unchanged in what it asserts, and the check would fail on the old layout. Follow the repo's CLAUDE.md; it is a `refactor:`, which publishes nothing."

A `// masd-disable` marker needs the operator's explicit yes (CLAUDE.md). None was asked for or given.

## 2. The conversation

**Operator**, opening:

> In vzakharov/vovazakharov.com, `src/cube-backend/app/live/` is legal by MASD's letter and against its intent. `app` is a segmented layer meant for wiring, but `live` holds the world's business rules as about 20 flat production files (and as many tests): what happens when a player pins a drawing (`jotting.ts`), buys (`orders.ts`), arrives (`arriving.ts`), records a score (`recording.ts`), deletes their data (`forgetting.ts`), gets a gift (`gift.ts`), or has a drawing hidden or retired (`tending.ts`), over the shared `floor.ts`, `players.ts`, `chronicle.ts`, `commits.ts`, with `world.ts` composing them. Only `live-cube.ts` (the Durable Object), `socket.ts`, `waker.ts` and `asked.ts` look like real app-layer wiring.
>
> Why no check caught it, as measured on 2026-12-29:
>
> - `sliceOf` in `scripts/lib/slice-graph.ts` answers only for `SLICED_LAYERS`, so `check:masd` and `masd:clusters` never look inside `app` or `shared`.
> - In a scratch copy with the folder moved as it is to `features/live/model`, `pnpm masd:clusters` failed at once: `model/world.ts`, 15 files, ΔQ 0.20.
> - Merely adding `app` to the layers in `slice-graph.ts` does not flag it where it is now: `unitClusters` in `scripts/masd-clusters.ts` skips a cluster made of whole parts, and `partOf` counts each file lying loose at a unit's root as a part of its own.
> - With `shared` added as well, the one other hit was `src/blog/shared/content`, `render.ts`, 18 files, ΔQ 0.33.
>
> What to do:
>
> 1. Plan the cut first and put it to the operator: which features and entities the rules become, named for their nouns, and what stays in `app/live`. Read `.claude/rules/masd.md` § "Cutting a domain into slices" and the existing slices `src/cube-backend/entities/{account,ledger,presence}` and `src/cube-backend/features/beings`.
> 2. Move the code with no change in behaviour, tests beside what they cover. Mind `src/cube-backend/scripts/migrations-codegen.ts`, which names `app/live/migrations`, and `backends/cube/index.ts`, which re-exports `LiveCube`: the Durable Object's class name and its migrations must not change.
> 3. Extend `masd:clusters` to look inside `app` segments, covering both blind spots above, with tests, and update `.claude/rules/masd.md` and `scripts/masd-check.README.md`. Whether `shared` should be looked into too is the operator's call: bring the `blog/shared/content` hit to them.
>
> Done when `app/live` holds only wiring, every existing test passes unchanged in what it asserts, and the check would fail on the old layout. Follow the repo's CLAUDE.md; it is a `refactor:`, which publishes nothing.

**Agent:** published the plan on a draft PR and asked four questions, each with a recommendation: (1) is `World` a widget — yes; (2) do the migrations move — yes, contents untouched; (3) should the check read `shared` too — not in this PR, fourteen segments hold a cluster there, most of two or three files; (4) does this wait for #349 and #350, which edit `orders.ts` — yes.

**Operator:**

> 1-ok
> 2-the agent that set up the task did, I didn't. ok
> 3- yes, let's fix this one and then go to the shared ones
> 4- ok, but implement anyway, we'll just merge later

**Operator**, right after: "let's go"

**Agent:** implemented the cut and the check, ran the quality passes, and reported in two turns. The second proposed how to treat the `shared` segments (four real cuts, ten small ones case by case), gave its recommendation on three findings of the review pass and asked to be told of any disagreement, and asked: shall I start a new session on its own branch to plan the `shared` cuts as a separate PR?

**Agent:** reported that the full browser rehearsal passed, and repeated that one open question. (verbatim in Last agent turn)

No operator message has come since. The park was run by the keepalive's last wake, not asked for by the operator.

## 3. Intent

The operator wants rules out of app layers and a check that keeps them out, `app/live` first and the `shared` segments after. They want the work built without waiting for the other open pull requests, and merged after them.

## 4. Decisions

The cut, its reasons and what it beat are in the plan, § "The cut", § "Settled" and § "Ruled out". Beyond it:

- **"Wiring condition"**: in an app segment a cluster counts only where some file but a barrel leads to its root (`isUnderWiring` in `scripts/masd-clusters.ts`). Without it, a segment of wiring alone would be told to move down whole. `scripts/masd-check.README.md` § "An app segment is read by rules of its own" has the rest.
- **What had hidden the folder** is that no check read app layers, and, once one did, that each loose file counted as a part already cut. Dropping a slice's two sparing conditions matters only for other layouts of the same rules (in a folder, or under one thin file); on the real old layout a slice's own conditions catch it too, once loose files are one part. Measured with variants of the script.
- **`Serving` lives in `shared/session`** because it carries the secret a session is sealed by; the barrel's docstring says so.

Recommendations put to the operator and not answered yet. Silence is not a yes:

- **`app/api/answer.ts` holds account rules** (how a public ID is made, who may delete whose data): move them to `entities/account` after #334 and #350 land. PR review comment 5086016954.
- **`pnpm test` finds no test for five moved rule files**, whose tests sit in `widgets/world/model/`: have `scripts/test-changed.sh` fall back to a test of the same name elsewhere in the app. That script is on `main` since #348 and not on this branch. Comment 5086017116.
- **Duplication**: leave the lit mannequin's pose (`widgets/world/model/stirring.ts` and `litFrom` in `src/cube-backend/scripts/finder/fire-run.ts`) until #349 lands, since it changes `mannequinFeet`; leave the checker tests' separate runners alone.

## 5. Errors and dead ends

- **`pnpm rehearse:cube` takes over half an hour here** (no GPU). A limit under 35 minutes cuts it off. It watches the source, so an edit during a run restarts its Worker; run it in a separate `git worktree` (`pnpm install --offline --frozen-lockfile` takes seconds there).
- **`world.ts` is 394 lines of 400.** #349 adds about seven, so the merge may need a line or two moved out.
- The operator corrected nothing beyond the four answers.

## 6. State

- Branch `claude/cube-live-slices-tm3u3l`; before this summary its head was b50cb221dc, pushed, working tree clean.
- Draft PR https://github.com/vzakharov/vovazakharov.com/pull/351, title `refactor: cut the cube world's rules out of its app layer`. Body rewritten from the real diff, squash proposal comment synced from `squash-message.md` in this directory.
- Plan: `docs/plans/cube-live-slices.completed.md`. `/go` ran through its last step.
- **Checked on this branch**: 254 backend tests, `tsc`, `masd:clusters`, `check:masd`, `check:cycles`, `type-overlap`, `lint:fsd`, `check:poison`, `db:cube:codegen` (wrote nothing) and the whole of `rehearse:cube` pass. ESLint was run on the files touched. Some of these ran before the `polish:` commits, which changed comments under `src/` and `scripts/masd-clusters.ts`; its tests, the world's 172, `tsc` and `masd:clusters` were re-run after. **`./scripts/vet.sh` was not run**: it is `/finalize`'s.
- **Conflicts with `main`** in one place, the head of `scripts/masd-clusters.test.ts`: #348 added a `// test-reads:` line there. After the merge `scripts/masd-clusters.test-kit.ts` needs `// test-reads: scripts/masd-clusters.ts`, since it is the file that spawns the script.
- **Merging waits for #349, #350 and #334**, all open when this was written. The plan's § "Open pull requests over the same files" says where each one's changes go.
- Nothing is running: no CI, no PR subscription, no scheduled task, no artifact watch.
- Estimate for this session, covering the cut and the check and none of the `shared` work: 5 h senior architect, 10 h senior developer, 4 h senior developer.

### What the check says of `shared`

Fourteen of 81 segments. Reproduce by adding a third entry to `KINDS` in `scripts/masd-clusters.ts` whose units match `src/<app>/shared/<segment>` (and `shared/lib/<name>`), with `isMovedDown: false`. Each as segment — cluster root, files:

- **Four real parts**: `blog/shared/content` — `render.ts`, 18 (and `image-dimensions.ts`, 2); `origami/shared/fold` — `sequence.ts`, 12; `nature/shared/sea` — `sea-wave-field.ts`, 8; `nature/shared/air` — `air-tables.ts`, 7 (and `clear-sky-fit.ts`, 3). The last one's barrel already says it holds "two models".
- **Three whose helper is the file's own `-numbers.ts`**: `nature/shared/seaface` — `sea-foam`, 2; `nature/shared/shore` — `wetness.ts`, 2; `nature/shared/sky` — `cloud-veil`, 2. Proposed: fold such a pair into one file for the check, as `foldTwins` does for generated shaders.
- **Seven to go through one by one**: `clip/shared/lettering` — `layout.ts`, 3; `clip/shared/score` — `energy.ts`, 3; `clip/shared/tape` — `dot-text.ts`, 2, and `broadcast.ts`, 2; `dice/shared/roll` — `roll.ts`, 2; `gpu/shared/frame` — `mips.ts`, 2; `island/shared/frame` — `reflection.ts`, 2; `sound/shared/speech` — `track.ts`, 2.

## 7. Pointers

- `docs/plans/cube-live-slices.completed.md` — the cut, what crosses layers by injection, how the other pull requests land over it.
- `scripts/masd-check.README.md`, `scripts/masd-clusters.ts` — why and how the check decides.
- `src/cube-backend/features/orders/index.ts`, `src/cube-backend/widgets/world/index.ts`, `src/cube-backend/entities/ledger/index.ts` — each barrel says what its slice is.
- `src/cube-backend/widgets/world/model/stirring.ts`, `src/cube-backend/entities/ledger/model/undoing.ts` — the two places holding code written anew rather than moved.
- Review of the polish pass: https://github.com/vzakharov/vovazakharov.com/pull/351#pullrequestreview-6545117862
- This session's transcript: https://claude.ai/code/session_01WLCYzx8Rt46ax23HEkp6hW

## 8. Next step

**Wait for the operator.** One question is open: whether to start a new session on its own branch to plan the `shared` cuts as a separate PR. It carries on their words "yes, let's fix this one and then go to the shared ones"; how the fourteen are to be treated is what they have not agreed to yet.

- **On a yes**: that is new work on a branch of its own, by `/plan`, from § 6's list above. The check reads `shared` once each cluster is cut or the operator has agreed that it stays.
- **When they ask to land this one**: `/finalize`, after #349, #350 and #334 are in, or sooner if they say so.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The full browser rehearsal passed, last two scenes included. The mannequin goes back on its stand, and a player whose page was closed mid-lunge comes back to be told, first thing, that they died.

It ran against the real `LiveCube` with the moved migrations. The only edits under `src` since the commit it ran on are comments, so the result holds for the branch as it stands.

That's everything I meant to check on the [draft PR](https://github.com/vzakharov/vovazakharov.com/pull/351) before `/finalize`. The merge still waits for vzakharov/vovazakharov.com#349, vzakharov/vovazakharov.com#350 and vzakharov/vovazakharov.com#334. After those, `/finalize` runs the full vet and resolves the conflicts with `main`.

One question is still open for you: shall I start a new session on its own branch to plan the `shared` cuts as a separate PR, cutting the four big ones and going through the ten small ones one by one?
```
