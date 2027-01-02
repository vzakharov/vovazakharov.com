# Relay 1: other players see a lit match; the rehearsal faces the mannequin

Parked by the keepalive's last wake, not by the operator. They have one question
open, and had not answered it when this was written.

## 1. Standing constraints

The operator gave none in the conversation beyond the task's own terms (§ 2).
In force from elsewhere: `CLAUDE.md` and `.claude/voice/operators/vzakharov.md`
(English, a pinch of irony, no "load-bearing" and no "quietly").

## 2. The conversation

**Operator:**

> In `src/cube-backend/scripts/rehearse-cube.ts`, the second player (`other`) is placed with `other.standAt(eyeOn(watches, 0.2, 0.2, [0.7, 0.2, 0.7]))`, so they look at the far corner of their own room. The mannequin and the player it hunts are in the next room of the walk (`stands`), so the three shots meant to show the scene from the side, `it-stands-by-seen-by-another`, `lunging-seen-by-another` and `the-kill-seen-by-another`, all show an empty tiled corner on floor 13. The rehearsal passes regardless, because nothing asserts on those shots.
>
> Seen in the shots of rehearsals run 53286140249 and, identically, in the earlier run 53282099010, so it is not a recent regression in the game itself.
>
> Wanted: the second player faces the room where the mannequin stands, near enough to see it, and the three shots show it standing by, lunging, and after the kill. First check whether the opening between the two rooms lets it be seen from there, and pick the place and the direction from the walk rather than by hand. `rehearse-refuge.ts` has `-seen-by-another` shots that do show their subject and can serve as the example.
>
> Read `.claude/rules/rehearsals.md` first: it says how to play one rehearsal on GitHub's free runners (`only` = `cube`) and that every shot has to be looked at. Done means the `cube` rehearsal passes and the mannequin is visible in those three shots, or, where it should not be visible to another player at that moment, the shot is renamed or removed with the reason given.

**Agent:** routed it to `/task`, started the keepalive, read the rehearsal rules.

**Operator:**

> while we're at it: another player should see the player with a lit match, otherwise when the player scares away the revenants it's not clear why it happens

**Operator:**

> in a DRY way to the extent possible

**Agent:** planned, then built both parts in one go. Along the way it said that
"merge" for this PR would first be checked with the merge queue's session (§ 6),
unless the operator says that is not what they set up. Its report: both parts
are in the draft PR, with two optional extras from the review to decide:
(1) should two matches light a room at once — it would leave that until someone
notices; (2) should others hear the match being struck — it would do that, as a
separate task.

**Operator:**

> 1 explain some more
> 2 no need

**Agent:** recorded "no need" on the proposal's thread and in `verdicts.json`.
Explained (1) with you, Ann and Boris in a dark room, took back its earlier
claim that the second light costs work on every pixel of every floor, still
advised leaving it out, and asked: "Do you want the second light in this PR, or
shall I leave it out?" A Stop hook then had it commit and push the verdict, and
it asked the same question again. (verbatim in Last agent turn)

No operator message since.

## 3. Intent

- The three `-seen-by-another` shots of `cube` show the mannequin. Done and
  proven on GitHub.
- Another player understands why a revenant backs off: they see the match that
  scares it. Done, and seen in `refuge`.
- The holder's own hands and other players' bodies draw the match by the same
  code.
- Ruled out: the sound of another player's strike ("no need").

## 4. Decisions

- **The arm is raised high and to the side**, over holding the match before the
  face: across a room the flame was two or three pixels and the hand was lost
  against the head.
- **The flame keeps its true size and brightness**, over enlarging it for
  others: it shares its material with the revenants' eyes and the holder's own
  match.
- **Which one fire lights a room goes by strength without flicker**, over
  strength as it flickers: two alike holders took turns. The light jumped twice
  or more in 424 of 1000 placings before, 3 of 1000 after, holders standing
  still. It can still change hands at once when one walks nearer the middle.
- **`flameOf` in `entities/world/thing/model/match-fire.ts` answers a flame and
  its foot for all four callers**, by the operator's "DRY".
- **A match thrown away alight is still seen in the hand** until its ten seconds
  are up, as long as revenants fear it. An accepted cost, in `Worn`'s doc.
- **The second light** (open): the shader would take the two strongest fires.
  The holder's own match is lit apart from these (`matchlit`), so it takes two
  other holders, or a holder beside a burning mannequin, to miss it. A second
  light could be skipped when there is no second fire, as `matchlit` does; its
  cost with two was not measured. It touches `litFrom`, its callers
  (`cube-scene.ts`, `portal-view.ts`, `room-pictures.ts`), `uniforms.ts`,
  `lens-stage.wgsl` and `floor-stage.wgsl`, then `pnpm shaders:codegen`.

## 5. Errors and dead ends

- Editing `src` while `pnpm beings:cube` renders reloads the page under it and
  the shots come out blank.
- A "raised arm" in `cube`'s `the-death-that-waited-1100` is another mannequin
  standing behind, the same in `main`'s run.
- `pnpm type-overlap` refuses a member two named types both declare, so short
  names such as `foot`, `sits` and `raised` clash with far-off types.

## 6. State

- **Branch** `claude/others-see-a-lit-match-iny6ue`, all of it pushed. Last
  commit before this file: `50bcc0858`.
- **PR** [vzakharov/vovazakharov.com#399](https://github.com/vzakharov/vovazakharov.com/pull/399):
  open, draft, base `main`. Its body and squash proposal match the code as of
  `50bcc0858`.
- **It conflicts with `main`** since `dca0c84f2` (the metro on floor 20) landed:
  `src/cube/entities/world/index.ts` and `src/cube/entities/world/hand/index.ts`,
  both barrels. Not resolved: `/finalize` merges the base. The operator has not
  been told of it in the conversation.
- **Plan** `docs/plans/others-see-a-lit-match.completed.md`.
- **Review**: one `/five-percent` review. Its first proposal
  (`discussion_r5122407110`, two fires) has no answer and so no verdict row; its
  second (`discussion_r5122407113`, sound) is answered and recorded.
- **Checked**: type-check, lint, structure checks and the tests near the change
  passed on the code as it stands. `cube`, `refuge` and `pack` passed and were
  looked at on `3ef13c15e`, `refuge` again on `e3b9199a9` with the present pose.
  The light fix and `flameOf` (`4e66f5c0d`) came after those runs.
- **Not run**: `./scripts/vet.sh`; any rehearsal on the final code.
  `pnpm rehearsals:affected` names all 11.
- **Merge queue**: another Claude session, `session_01DaohkDw1SV2PNSnq6nGoBw`,
  wrote that the operator set up a queue there, and asks that on a "merge" or
  "finalize" for this PR it be messaged first with the PR number, what is
  verified and which rehearsals remain, and that merging `main`, the pre-merge
  rehearsals and the merge wait for its word. This is that session's claim; the
  operator was told of it and did not object. It gives no leave to merge.
- **Running or waiting**: nothing. No PR subscription, no scheduled check-in.
- **Estimate**: this session 15.95 senior-hours: 5 h senior gameplay-programmer
  (the strike's way from the server to every page that sees the body), 7 h
  senior technical-artist (the raised arm, the flame, the room's light), 3 h
  senior developer (the shared code moved down a layer, tests), 1.5 h senior qa
  (the rehearsal's second player, the shots of three rehearsals). Left for
  whoever lands it: 0.5 h senior qa (the shots of the remaining rehearsals).

## 7. Pointers

- `docs/plans/others-see-a-lit-match.completed.md`: the design and its DRY notes.
- `src/cube/features/happenings/other-player/model/held-match.ts`: the match in
  another player's hand and its light.
- `src/cube/pages/cube/lens/lib/firelight.ts`: which fire lights the room.
- `src/cube-backend/scripts/rehearse-cube.ts`: the second player's place.
- `.claude/rules/rehearsals.md`: playing rehearsals and looking at shots.
- Rehearsal runs, whose shots are artifacts of the run:
  https://github.com/vzakharov/vovazakharov.com/actions/runs/53295544150
  (`cube`, `refuge`, `pack`) and
  https://github.com/vzakharov/vovazakharov.com/actions/runs/53297668554
  (`refuge`, present pose).
- This session's transcript:
  https://claude.ai/code/session_01DaohkEZjJ3PbAfj2ijZPf3

## 8. Next step

Wait for the operator. Pending is their answer to "Do you want the second light
in this PR, or shall I leave it out?", asked after their "1 explain some more".

- **They want it** → build it on this branch through `/go` § "Planless entry",
  with § 4's list of files, and refresh the PR through `/pr`.
- **They leave it out** → nothing to build.

Either answer is a verdict to record on the proposal's thread and in
`writing/notes/five-percent-verdicts/claude/others-see-a-lit-match-iny6ue/verdicts.json`,
per `.claude/skills/five-percent/verdicts.md`.

Landing is `/finalize`, and waits for the operator's own word. Tell them then
that the branch conflicts with `main` (§ 6).

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Noted: no striking sound. That was one of the review's proposals, so I'll record your answer on its thread. Before I explain the light, I'm checking in the code who counts as a fire and what a second one would really cost.

Once a third person is around, one of two burning matches may light nothing, because the game tracks only one fire besides the match in your own hand.

**An example.** You, Ann and Boris are in a dark room:

- **Boris strikes a match.** You see his arm go up, and the walls around him turn orange.
- **Ann strikes one too.** You see her arm and her flame, but the floor and walls beside her stay dark. She is holding a picture of a fire.
- **The game picks one.** It chooses whichever fire lights the room you're in most, so with two matches that's the one nearer the middle. If Ann walks closer to the middle than Boris, the light snaps over to her and his walls go dark.

My fix stopped the light jumping between them while they stand still. It can still snap when they walk.

**When you'd see it.** Your own match is handled separately and always works, so two players with just their matches never run into this. It takes either two *other* players with matches lit in the same ten seconds, or someone's match near a burning mannequin. The mannequin is about four times as strong, so it usually wins.

**What the change would do.** The game would track the two strongest fires, so Ann and Boris would both light their surroundings and nothing would snap between them. With three fires, the weakest would still give no light.

**What it costs.** I made this sound worse than it is. The second light can be skipped whenever there is no second fire, as already happens with your own match, so most of the time it should cost next to nothing. I haven't measured it with two fires burning. The work itself is small: a few files and another look at the rehearsal shots.

I'd still leave it out of this PR. It takes three people and good timing to notice, and the thing you asked for, seeing why the revenants back off, works without it: the arm and flame always show. If you expect crowds with matches, it's worth doing, and now is the cheap moment because all the rehearsals have to be replayed before the merge anyway.

The striking sound is dropped, and I've noted that on its review thread.

Do you want the second light in this PR, or shall I leave it out?

Your "no need" on the striking sound is now committed and pushed, so nothing is left uncommitted.

One question is still open. With the second light, two other players holding matches would both light the room, instead of only one of them. It's a small change, and now is the cheap moment for it, because all the rehearsals get replayed before the merge anyway. I'd still leave it out, since it takes three people and good timing to notice.

Do you want the second light in this PR, or shall I leave it out?
```
