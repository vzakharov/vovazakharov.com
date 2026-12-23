# Relay 1: the cube's beings

## Standing constraints

- `/carte-blanche`, in the operator's words: "(but Opus, not Fable -- Fable isn't on 5.6 yet)". Every builder on Opus, readers on Sonnet.
- Never merge to `main`; a preview slot is enough. No outside services. MASD, linters and the 400-line cap are not negotiable; no lint suppression without his yes. The rest is `.claude/skills/carte-blanche/SKILL.md`.
- Chat in English, cause first, short, a pinch of Pratchett welcome; never the words "load-bearing" or "quietly". Greeted already, as Vova.

## The conversation

1. **Operator**: `/carte-blanche` with nine preparatory items and the main event. Verbatim in `operator-words.md` beside this file, § "The brief, verbatim".
   - **Agent**: five questions, each with what is built meanwhile (same file, § "Questions asked"), then the plan.
2. **Operator**, with the cube board's grid of floors attached: "13/43: so this cube board part is outdated?"
   - **Agent**: yes; the grid was shot before the portals PR traded 7 with 31 and 13 with 43. Showers go on 43 unless he wants the bathroom back on 13. The picture gets fixed.
3. **Operator**: "was there any reasoning for swapping them?"
4. **Operator**: "I feel like floor 13 would make more sense here, symbolically so to speak, you know?"
   - **Agent**: the attic on 13 had been his own pick («where what is a pity to throw away is carried, over every house on the street»), the bathroom displaced by it. Agreed on 13, which also plays better, being one likely jump from floor 6. Swapped back: bathroom 13, attic 43.

5. **Operator**, on sessions: five top-level ones at once at most, subagents fine. Then, over several turns, the rules of money and matches: the daily gift, wallets on the server and in the repo by one overlay, matches counted, a find worth one match, striking anywhere from an inventory, a match at 1 cuble. All verbatim in `operator-words.md`; some came through the `hands` session, whose transcript `list_events` reads.
   - **Agent**: the price dials, https://claude.ai/artifact/Q6rTu2Dz134FjB2qhZjDzN (source beside this file, `price-dials.artifact.html`). He answered it: rooms and the fine as built.

6. **Agent**, over two stretches: merged all five packages, wired page, server and brain together, put the wave on preview slot 1 and handed out the second wave. He typed into the child sessions meanwhile (the scream's voice, the run, the face, small signs with an owner's three-syllable ID, room numbers, the phone that can be answered, "Arson", one press to set on fire); all of it is quoted in `operator-words.md`.

## Intent

A mannequin set alight with a match runs, screaming, through portals to a shower on floor 13, then hunts and kills whoever lit it, even offline; the world's lasting changes live in a Durable Object and reach the repo nightly.

## Decisions

All in the plan, § "Design" and § "Packages", with what each beat.

## Errors and dead ends

- A Sonnet reader's "13 is the attic, 43 the bathroom" was right about the code and not about what he had in mind: he was reading the board's picture.
- `cat`, `sed` and `head` on a file through Bash are refused by a hook; `Read`, or prefix `BATCH_EDIT=1` for a deliberate batch.

## State

- Lead's branch `claude/cube-beings-9eppm0`, base `origin/main` at `399219295`. No PR yet; the lead opens the one PR with `/pr`.
- Plan: `docs/plans/cube-beings.in-progress.md`, whose § "Team" and § "Built, in flight, left" say what each branch holds and what is merged.
- First wave merged and wired, last at `470bb8c10`: `-world` `a8924d224`, `-brain` `ba53a7722`, `-looks` `d943618bb`, `-hands` `80d714178`, `-sound` `3057b65d2`. Second wave on the same five branches: death on `-looks`, the ledger on `-world`, the rehearsal in a browser on `-brain`, the gift's sound on `-sound`, its last; `-hands` is archived.
- Gates on the wired tree: typecheck, eslint, type-overlap, clusters, cycles, poison and the cube's tests pass; `check:masd` is red on `features/happenings/staging`, which waits for his yes to a `masd-disable promotion` marker. No vet run yet.
- Not yet seen: a real hunt in a browser. `src/cube-backend/app/live/hunt.test.ts` proves it on the server, the player offline and the object restarted.
- Estimate: 121.6 senior-hours, whole session.

### Watches

None yet: the review board is not published.

## Pointers

- `docs/plans/cube-beings.in-progress.md` — the memory of the run.
- `src/cube/shared/backend-protocol/{presence,world}.ts`, `src/cube/pages/cube/lib/world-link.ts`, `src/cube/entities/world/model/{altered,price}.ts`, `src/cube/features/happenings/model/{schedule,shower}.ts` — the seams.
- Preview: `gh api -X POST repos/vzakharov/vovazakharov.com/actions/workflows/preview.yml/dispatches` with `ref`, `inputs[site]=vova`, `inputs[slot]`; check the built commit before saying it is there.
- This session: https://claude.ai/code/session_016Z4TKmf9KSe3Ceu91VpVF5

## Next step

Merge each package as it reports, look at its frames, republish slot 1, archive the session that has nothing left. Then the island for a hunted player, the board's zones for accounts and presence, `src/cube/CLAUDE.md`'s rules on what changes the world, the vet and the PR. Open with him: the `masd-disable promotion` marker on `happenings/staging`, and whether the tag says "Arson" or "Immolate".

The cube board, rebuilt on this account from the repo: https://claude.ai/artifact/36hwvhrv4tJFqw8GiqGoeC. The main event's zone is `src/cube-board/app/config/cube/beings.yaml`; before the board is updated again, its live edits are synced (`pnpm board sync`).
