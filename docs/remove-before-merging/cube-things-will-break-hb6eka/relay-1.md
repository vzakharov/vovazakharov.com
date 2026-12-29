# Relay 1 — the slanted walls on preview2, and its broken world

## Standing constraints

- The operator has not agreed to wiping preview2's world. `cube.resetWorld()` (`POST /reset` on `cube-backend-preview2`) deletes it for good, and the command was left to them: do not call it, and do not test that route against the real server.
- Nothing else was put off limits in this session.

## The conversation

1. Operator: `/from-branch claude/cube-things-will-break-hb6eka`

   Agent: attached; the branch carries PR 349, a draft.

2. Operator, while that ran: "ship to preview2 pls and give a couple urls where I can see the effect"

   Agent: published vova to slot 2 (it replaced `claude/cube-frame-pacing-zcrnf0`) and gave four links that open at the start of a diagonal corridor, on floors 32, 42, 37 and 9. Reported a ceiling that vanishes in one exact view, the teleportation tax a signed-in player may pay for arriving by link, that PR 349 conflicts with `main`, and that one optional `/five-percent` suggestion waits for a verdict. Asked whether to track down the ceiling before finalizing.

3. Operator, quoting "The strip only appears when the camera points exactly northeast along the diagonal": "can a player technically put themself in the same position to see it? and what is it exactly that it is?"

   Agent: a flaw of the test browser's software renderer, not of the cube; a player can stand there and should see a whole ceiling. Gave the unshifted floor 42 link to check on a real graphics card, and advised leaving it alone if the ceiling is whole there.

4. Operator, with a screenshot of the console, where `await cube.giveCubles(10000)` fails with "Uncaught Error: The world is out of reach": "hm, tried to give myself some cubles to buy a slanted room"

   Agent: began looking into preview2's server.

5. Operator, while that ran, quoting "I don't have a real graphics card here to prove that last part, but you can check in one click: the original, unshifted floor 42 link.": "nope, all looking fine"

   Agent: the ceiling is closed. Preview2's world had been failing since 28 December; explained why, pushed a fix that lets a preview's broken world be reset, published it to preview2, and gave the two commands to run: `await cube.resetWorld()`, then `await cube.giveCubles(10000)`. Offered to repair the world instead if there is anything on it they would miss. (verbatim in Last agent turn)

6. No operator message since: the keepalive's last wake asked for this park.

## Intent

The operator is looking at the slanted walls on preview2 as a player would, and wants to buy a slanted room there. They have not yet asked to finalize or merge.

## Decisions

- **Links are nudged off the exact diagonal**, 0.04 of a room back and 0.05 rad aside, so that they look right in a software renderer too. The unshifted ones are fine on a real graphics card, as the operator confirmed.
- **The vanishing ceiling is left alone.** SwiftShader drops a triangle with a corner at a clip-space `w` of exactly 0. A bare WebGPU triangle showed it: nothing drawn at 0, all of it at 1e-12. The geometry handed over is whole.
- **The fix lets a preview be reset rather than repairing preview2's tables.** A repair would need a migration that production would carry too, for a world of test purchases.
- **Only a preview's object stays up when its world fails to wake.** The live world's still goes down and is started over by the runtime, so a passing fault there cannot stick.

## Errors and dead ends

- `scripts/lib/cube-page.ts` must be run through `scripts/in-site.sh vova tsx <file>`; run bare, its dev server exits with 1.
- Shooting four floors on SwiftShader took over four minutes. One floor at 480x300 takes about one.
- drizzle's migrator hides the failing statement: its log says only `Rollback`. The cause came from comparing the migration journals of every build that went to the slot.

## State

- Branch `claude/cube-things-will-break-hb6eka`; the last commit of code is 62e8a0d21, pushed, with this summary's commit after it.
- [PR 349](https://github.com/vzakharov/vovazakharov.com/pull/349): open, a draft, conflicting with `main` (`mergeable_state: dirty`). `main` is ahead by #335, #342, #347 and #336; the conflicts are in the cube's world, atlas, restroom and light shader files and `package.json`.
- The plan is `docs/plans/cube-things-will-break.completed.md`.
- Preview2 serves 62e8a0d21, its publish run 52494813423 having succeeded. Its server still answered 500 on `/ledger` when this was written, so the operator had not run the reset by then.
- Why its world fails: on 25 December the arcade branch ran `0006_versioned-scores`, dated 1798201811660, on slot 2. The later `0006_drawn` and `0007_haunted` are dated before that, so the migrator skipped them for good, and `0011_moved-drawings` fails with `no such table: drawn`. Slot 1 and production answer 200. Slot 3's last build stopped at `0005_taxed`, so it should migrate cleanly.
- Not done for 62e8a0d21: `/polish`, a vet run, and a mention in the PR's body or the `Proposed squash body:` comment. ESLint, `tsc`, prettier and 13 neighbouring tests passed, and the fix was proven on a local `wrangler dev` with a world broken the same way. No unit test covers it, `LiveCube` having none.
- The `/five-percent` suggestion on `src/cube/shared/backend-protocol/ledger.ts:130` (review comment 5081106454, optional: stop recording a sale's `mount`) has no verdict from the operator.
- No PR subscription, no scheduled check-in, no other session running.
- The estimate for this session: 0.5 h middle developer (publishing, finding the corridors), 0.5 h middle qa (checking the links), 1.5 h senior graphics-programmer (the vanished ceiling), 2 h senior developer (preview2's broken world). Nothing was split off to a successor.

### Watches

None: this session published no artifact and watched none.

## Pointers

- `src/cube-backend/app/live/live-cube.ts` — the fix: `#rouse`, `#awake()` and `#reset`.
- `src/cube-backend/app/live/migrations/meta/_journal.json` — the dates the migrator goes by.
- `src/cube/pages/cube/play/canvas/ui/use-account.ts` — `cube.giveCubles` and `cube.resetWorld`.
- `src/cube/entities/world/wall/model/address.ts` — `encodeAddress`: with `hatch: null` and `fell: 1` it makes a link to any spot of any floor.
- The links given:
  - floor 32: https://preview2.vovazakharov.com/cube#oAFL-CX42aWqY-YaANPPCZgo4jQ
  - floor 42: https://preview2.vovazakharov.com/cube#qgHqyfaSv8xAqoJrqzrO-G2NKaAquQ
  - floor 37: https://preview2.vovazakharov.com/cube#pQFXpQzvVRyHSvpeC8op86uNk6vr
  - floor 9: https://preview2.vovazakharov.com/cube#iQH6d2rUHWUyvrOAXJ4
  - floor 42, unshifted: https://preview2.vovazakharov.com/cube#qgE5bOGRbMBLRqD21J08mfySk5zITA
- Is preview2's world mended: `curl -s -o /dev/null -w '%{http_code}' https://cube-backend-preview2.vzakharov-c7b.workers.dev/ledger` — 200 once it is, 500 until then.
- This session: https://claude.ai/code/session_01WLCYzxqKmCYjenoZq1aiCt

## Next step

Wait for the operator. Their last request, "tried to give myself some cubles to buy a slanted room", now hangs on a command only they should run, `await cube.resetWorld()` on preview2, or on their word that the world there is worth repairing instead.

Still open, and theirs to call: a verdict on the `/five-percent` suggestion, and `/finalize`, which takes in the conflicts with `main`, the quality passes over 62e8a0d21 and the squash proposal.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

````text
"The world is out of reach" means the page has no working line to preview2's server. I'm checking whether that server is up and what the page gets back from it.

The server is up but answers 500 when asked for its ledger, so something in preview2's stored world doesn't suit this branch's code. I'm comparing that with the branch that held the slot before.

Now the proof on a real local copy of the server: let it make a healthy world, break its database the way preview2's is broken, then ask for a reset with the old code and with the new.

Proven: the old code answers 500 to the reset for good, the new one clears the world and it comes back up. Checking lint and types, then pushing.

Your cubles are two commands away. Preview2's world has been broken since 28 December, before I put this branch there, so nobody could buy or do anything in it. I've pushed a fix that lets you reset it, and it's already on preview2's server.

In the console on preview2, run this first. It permanently wipes everything ever bought or found on preview2, and touches nothing on the live site or the other previews:

```js
await cube.resetWorld()
```

The page reloads itself. Then, signed in:

```js
await cube.giveCubles(10000)
```

**What broke it.** Each preview slot keeps one world, and every branch published there updates its database in turn. On 25 December the arcade branch ran an update dated later than the one that creates the table for pinned drawings. The updater only runs what's newer than the last one it applied, so it skipped that table for good.

Then the 28 December publish tried to move the drawings into the new maze and found no table. The server has failed at every start since, which your page reports as "The world is out of reach".

**What I fixed.** `cube.resetWorld()` couldn't help either, because it waited for the broken world to start before clearing it. On previews it now clears the world even when it can't start. I broke a local copy the same way: the old code refused the reset, and the new code brought the world back. The live site behaves as before, and its server is answering normally.

I haven't run the reset myself, since it can't be undone. If there's something on preview2 you'd miss, tell me before you run it and I'll look at repairing the world instead.

The fix is [commit 62e8a0d21](https://github.com/vzakharov/vovazakharov.com/commit/62e8a0d21), so it's now part of the slanted walls PR. The site itself is still republishing for a few more minutes, but you don't need to wait for it.

And thanks for checking the ceiling: with a real graphics card drawing it whole, that one's closed.
````
