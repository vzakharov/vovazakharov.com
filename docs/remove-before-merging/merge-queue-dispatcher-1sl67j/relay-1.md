# Merge queue dispatcher — parked summary

## 1. Standing constraints

- The operator's word is what merges a PR; the queue only orders. Words given so far are quoted in § 4, PR by PR. Never stretch one PR's approval to another.
- "include links to sessions not just prs" — every queue report links both, per row.

## 2. The conversation

1. **Operator** (with a screenshot of the session list: Sync branch cubon-pens-rx0zc2, After-merge keys, Cube floors 9 and 33 comparison, Cube-metro-network floor 20, Creature scaling and pricing strategy, Turn the cube rehearsal's second player around, Relay take creatures, Creature live notifications): "I want you to be the merge queue dispatcher here for a while. I have a few sessions here, and the fact that when they're closer to merge they need to race for who's the next one is making it suboptimized (especially with the pricey rehearsals). So what I want is you to tell them that, once I tell them "merge" it actually means "consult with the dispatcher where your position in the queue is". Call yourself "Merge queue dispatcher""
   - **Agent**: matched sessions to PRs, messaged all seven with an open PR, opened the queue as #382, #398, #389. Extended the rule to a plain finalize, since it plays the same rehearsals, and said so. Warned that a bare `/merge` is landed by a hook before the session sees it, so write "merge" as a word; offered a small PR teaching the hook about the queue. Asked: (1) should #382 and #389 merge when their turn comes, only a finalize having been asked; (2) is #381 still wanted.
2. _(#398 reported holding, with a critical proposal waiting on the operator; relayed in two lines.)_
3. **Operator**: "ok let's merge in the order above"
4. **Operator**, replying to "Do you still want #381 in?": "yes any open session is still relevant"
   - **Agent**: passed the word to #382 and #389; order #382 → #398 → #389 → #381; recommended a yes on #398's map-size proposal.
5. _(#383, the metro, reported it was asked to finalize; placed fifth. #398 corrected a vet result.)_
6. **Operator**: "in general, have bigger-volume/value items placed closer to soon, even if they arrived late. like, for example, the metro one should be top once I approve"
   - **Agent**: reordered by size: #383 on approval, #381, #389, #398; #392 after #381 and #399 after #392 once approved. A PR already playing its rehearsals is never interrupted.
7. **Operator**: "include links to sessions not just prs"
   - **Agent**: the table again, with both links.
8. **Operator**: "metro one is pre-approved"
   - **Agent**: #382 landed meanwhile; gave #383 the slot. Asked whether "pre-approved" covers the conflicts with main, recommending one last look.
9. **Operator**, replying to that question: "yes it does. at this point the code is too complex for me to able to catching anything anyway"
   - **Agent**: passed it on, and suggested the metro have a fresh subagent check the resolution. Asked whether the same goes for #381 and #389, which conflict too. **Unanswered.**
10. _(#398 reported ready, its proposal answered; told it is fourth.)_ Agent's reply: #398 is ready and holding fourth, the metro still has the slot. (verbatim in Last agent turn)

## 3. Intent

Sessions near their merge stop racing: one at a time merges main in and pays for the rehearsals. Bigger and more valuable PRs go first. The operator does not want to review conflict resolutions in the metro; whether that holds for the others is asked, not answered.

## 4. Decisions

- **The slot** — the right to merge main in, play the pre-merge rehearsals and land. One PR holds it at a time. Everything that survives main moving (quality passes, vet on one's own head) is done while waiting.
- **Order by size and value, not arrival** — the operator's rule (message 6). Lines added when sized: #383 26,141; #381 3,947; #392 2,643; #399 1,104; #398 852; #389 682. #389 is ahead of #398 as a feature over a fix.
- **Merge words given**: #383 — "pre-approved", conflicts covered (messages 8, 9), fixes to go green not mentioned. #389 — "ok let's merge in the order above"; conflicts asked, unanswered. #381 — "yes any open session is still relevant", on top of an earlier "let's merge" in its own session; conflicts asked, unanswered. #398 — "let's finalize yes" in its own session, run as `and merge`, and by its report "your call" on the proposal and the merge. #392, #399 — none.
- **#381 was not woken early**: nothing it does before its slot would keep.
- **"Relay take creatures" was not messaged**: its PR #390 had landed.

## 5. Errors and dead ends

- `list_events` pages run to hundreds of thousands of characters. `kinds: ["result"]` with a limit of 30 gives a session's last report cheaply; `get_session` and GitHub answer most of the rest.
- `ListAgents` and `SendMessage` do not reach cloud sessions; `send_message` of the Claude Code Remote server does.

## 6. State

Checked 2027-01-02 13:20–13:25 UTC.

- Branch `claude/merge-queue-dispatcher-1sl67j`, no PR, holding this file alone. No source change was asked for.
- `main` at 432c7e103 (#382), deployed, its suite and after-merge rehearsals green.
- **#383 metro** holds the slot: head acbf36f16, ready for review, clean against main, vet green on 17047ff07. Rehearsals run 53299706541: ten of eleven passed, `cube` still playing. **It stopped to ask the operator whether to merge**, because its first full vet run needed fixes (doubled names, folders, leftover scripts) as well as the conflicts.
- **#381** head 24d91f678, conflicts in sixteen files, its session parked; its summary is on its branch.
- **#389** head ab765ecdc, vet green on d6d205cd1, holding.
- **#398** head 8aceebca0, vet green on it, holding.
- **#392** built, waiting for the operator on whether cabinets come on floor by floor. **#399** still being built.
- The other sessions address this one as session_01DaohkDw1SV2PNSnq6nGoBw, and a message from any of them wakes it even while parked.
- Estimate: this session 1 h senior producer; 1 h senior producer is left for the rest of the queue.

### Watches

None.

## 7. Pointers

- Sessions, as `https://claude.ai/code/<id>`:
  - #383 session_01DaohkEYsTZWjqmxZE9uaHA
  - #381 session_01DaohkEVHu1oka3iu774qYb
  - #389 session_01DaohkBbuBp79qXYfeuEahf
  - #398 session_01DaohkEdZyV5uQzAR3oAmR3
  - #392 session_01DaohkFQ8NcWssRqGy1Bpib
  - #399 session_01DaohkEZjJ3PbAfj2ijZPf3
  - #382, landed: session_01DaohkCLwZ1KMHBsWUdoViv
- `.claude/skills/finalize/merge.md` § "Step 8 — the gate" — what stands a merge down, conflicts and authored fixes included.
- `.claude/merge-gate/CLAUDE.md` — the hook that lands a bare `/merge` ahead of the session.
- `.claude/rules/rehearsals.md` — what the rehearsals are and when they play.
- This session's transcript: https://claude.ai/code/session_01DaohkDw1SV2PNSnq6nGoBw

## 8. Next step

Go on dispatching, by the operator's "I want you to be the merge queue dispatcher here for a while": read where each PR in § 6 stands on GitHub, then

1. once #383 has landed, give the slot to #381 by a message to its session, quoting the operator's words for it; then #389, then #398, each after the one before lands or stands down;
2. place any PR newly approved by its size;
3. keep asking the operator what is still open: a "merge" for #383 over its fixes; whether conflicts are covered for #381 and #389 too; whether they want the `/merge` hook taught about the queue.

A session taking this over from another one first tells every session in § 7 with an open PR its own id, since they report to this one's.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The [corner map session](https://claude.ai/code/session_01DaohkEdZyV5uQzAR3oAmR3) has your answer and the fix is in, so [#398](https://github.com/vzakharov/vovazakharov.com/pull/398) is ready and holding in fourth place. The [metro](https://claude.ai/code/session_01DaohkEYsTZWjqmxZE9uaHA) still has the slot.
```
