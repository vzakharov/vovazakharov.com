# Session summary: slow rehearsals on the rented card (PR #377)

## Standing constraints

From the brief that opened the session before this one (written by another session's agent, not typed by Vova), verbatim:

- "The repository and its workflow logs are public: print no key, no URL holding a key, and no raw provider answer. No provider key goes to the rented machine. Every rental needs a hard time limit and a confirmed removal, including when the job fails."
- "A run must say plainly which renderer it used, and why it fell back when it did, so a software timing is never read as a real card's."

Vova's own words on spending, carried from that session: "1- whatever limit is available on vast.ai is good to spend, I don't hold more than $5 there and if at any point I realize that it runs out too fast, I'll just reconsider. But ofc the agents should apply common sense / 2- a but without my approval / 3- a" (2: agents may start paid runs; 3: a timing run without a card finishes in software, clearly labelled).

The lead session's condition for this PR, verbatim: "Finalize it when it's ready and send me the attested head; no merge, that needs Vova's word. If a step grows past small, stop and tell me."

## The conversation

All times UTC, 31 December 2026 unless said otherwise.

1. **Vova, 17:01** — "/relay take claude/rented-gpu-scripts — PR #370 is open and built, awaiting review"
   - **Vova, while that was under way** — "so how much faster is running on GPU?"
   - Agent: a rented card draws a frame 200 to 260 times faster than software, at eight times the pixels; "At equal picture size the gap would be nearer 2,000 times, assuming software slows in step with the pixel count". A whole script gains far less. Three questions left open on #370, with a recommendation on each.
2. **Vova, 17:18** — "Your call on all three, let’s finalize"
   - Agent: kept its recommendations (`time:cube` stays on the development server until the first paid run; neither helper shared) and finalized #370.
3. **Vova, 17:27, mid-turn** — "> At equal picture size the gap would be nearer 2,000 times, assuming software slows in step with the pixel count / why not do it? Do wee need full hd in rehearsals? Not now but after merge maybe"
   - Agent: put a free test on its list for after the merge (one rehearsal at full and half size, in software). #370 then merged as 4c73b80c3. Agent asked twice for a yes to start the test; no answer came.
4. **The lead session, 22:02** (another Claude session, on Vova's word, which was checked in its transcript: "that was always the plan" at 20:30:50 and "Let’s do it" at 22:01:40, both typed there) — handed over this PR: the rule for which rehearsals play on the card, one derived list so that a run of all leaves the slow ones out, and the retry of a 404 at the lease Worker's first publish.
   - Agent: built it, played `rooms` and `cube` on the card, opened #377, finalized it and sent the lead the attested head a6919946c.
5. **The lead session, 22:53** — #369's `attack` went to software because this session's `rooms` run had the card; asked that runs wait for the card instead.
   - Agent: already in the PR, acting only after the merge.
6. Agent's report to Vova, 23:09 (verbatim in Last agent turn): the PR is ready to merge, and three questions. **Not answered yet.**

## Intent

Vova wants agents to play the cube's slow rehearsals on the rented card without being asked each time, and is open to drawing rehearsals smaller than full HD.

## Decisions

- **`SLOW: attack cube refuge rooms score`**, one list at the top of `.github/workflows/rehearsals.yml`, rather than a list in `package.json` or in code: only that workflow reads it, and the rule points at it. `cubon` stayed on free runners: 33–37 minutes, its one cut-off being on its own development branch.
- **Card runs wait for each other** in GitHub's queue (`queue: max`) instead of going to software. This was the agent's addition. The `decide` job checks for Island flights only, since a run would otherwise refuse itself while another holds the card.
- **The five percent pass's three proposals were left alone**, being Vova's to answer.
- **Parking moved the head past the attestation.** The keepalive parks every branch whose PR is open. Nothing but this file and a cost row differs from a6919946c.

## Errors and dead ends

- **`score` is flaky on a card**: 53053866842 (a run from #369's work) failed there with "The play came to nothing", as the five-percent trial copy did in quick software. #369 carries the mend, 55dff367b "hold a tap of the score rehearsal till the game has seen it"; 53058512479 passed after it. So nothing is left to do here, and `score` may still fail on branches without that commit.
- **The `ccr/ready_for_review` endpoint answers 404 here**; `gh pr ready 377 --repo vzakharov/vovazakharov.com` works.
- **A bare `git fetch origin` starts pulling the whole history of this shallow clone.** Fetch branches by name.
- **Seen in `cube`'s shots on the card, failing nothing**: 150 ms after the being goes through the portal (`09-the-portal-150`), the page hears of no being and the door shows the room it led to before; at 500 ms both are right. In software both are right at 150 ms. Likely because eight drawn frames take a minute there and under a second on the card; not confirmed.

## State

- Branch `claude/slow-rehearsals-on-the-card`, PR https://github.com/vzakharov/vovazakharov.com/pull/377, open and marked ready, mergeable. `origin/main` is b0f9706ca, already contained.
- **Attested head a6919946c** (vet green on d310dddd3, run 53049273196). The commit holding this file is past it, so the attestation no longer covers the head, and the file must be swept before a merge.
- The squash proposal is the PR comment 8267034969 and is current; its tracked copy was swept, last in d310dddd3.
- No plan file, no card run of this session's, no PR subscription, no scheduled check-in.
- Estimate: 0.5 h middle analyst, 1 h middle developer, 2 h middle developer (2.2176 senior-hours), nothing left over for a successor.

### Watches

None.

## Pointers

- `.claude/rules/rehearsals.md` — the rule; `src/rental/README.md` — what a card run spends and when it falls back.
- The three proposals: https://github.com/vzakharov/vovazakharov.com/pull/377#pullrequestreview-6579568375. The first holds the measured frame times at 1, 0.6 and 0.1 of full size, and what the trial changed in `src/cube-backend/scripts/lib/rehearsal-page.ts`.
- Card runs of this session: 53045625013 (`rooms`), 53046637200 (`cube`). The software run they were compared with: 52996427198.
- This session: https://claude.ai/code/session_01WLCYzwCwxs3suAX8DQewp6. The one before it: https://claude.ai/code/session_01WLCYzyUHkpia9V1CjvTShm, its summary at `git show f3d787ea1:docs/remove-before-merging/rented-gpu-scripts/relay-1.md`. The lead: `session_01WLCYzzCfftRqx9qqeiPViu`.

## Next step

Wait for the operator. Pending from Vova:

- **The merge.** On Vova's word, `/merge`, which goes through `/finalize and merge` since the head is past the attestation: that sweeps this file and attests again.
- **Answers to the three questions** in Last agent turn. A yes to the first (drawing small between pictures) is a branch and a PR of its own, after this one lands.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The read found nothing critical: three optional proposals, all for Vova to decide. Finalizing now.

That endpoint isn't there today. `gh pr ready` is the step `/finalize` itself names, and it's what I used on #370.

[The PR](https://github.com/vzakharov/vovazakharov.com/pull/377) is finalized and ready to merge, whenever you say so. The checks are green and `main` hasn't moved.

**What it does**
- **Slow rehearsals go to the card:** `attack`, `cube`, `refuge`, `rooms` and `score` are left out of a run of all. Each has passed on the card in 3.5 to 13 minutes, and sessions no longer need to ask you first.
- **Card runs queue:** I added this myself. A run now waits for the one before it instead of going off to software for up to 100 minutes. The queue can only be tried after the merge, because card runs always use `main`'s workflow.

**Your full HD question has half an answer.** The outside read of the diff tried drawing small and going to full size only for the pictures:
- **`refuge`:** a trial copy passed in software in 11 minutes, with all 20 pictures. On free runners it takes 30–57 minutes when it passes at all.
- **`score`:** a trial copy failed on its second play, because a tap didn't register.
- **`cube`, `rooms` and `attack`:** not tried.

So some of the five may not need the card at all, which is a slightly rude thing to learn right after building them a queue.

**Questions for you** (none of them holds up the merge):
1. Should I try drawing small on all five, as a separate PR? I'd say yes: it's free, and it replaces the full-size against half-size test I'd offered you.
2. If a slow rehearsal can't get a card, should its run stop at once instead of trying in software? I'd say yes, since software mostly just runs into the time limit.
3. Should card runs rent side by side, about 16 minutes for all five instead of 55? I'd wait: it changes the code that guards your money, and the first question may make it pointless.
```
