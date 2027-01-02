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
   - **Agent**: passed it on, and suggested the metro have a fresh subagent check the resolution. Asked whether the same goes for #381 and #389, which conflict too.
10. _(#398 reported ready, its proposal answered; told it is fourth. The metro then stopped to ask about fixes its vet run had needed; reported to the operator. First park.)_
11. **Operator**: "Metro: approved"
    - **Agent**: passed on that it covers conflicts and fixes; asked again about conflicts for #381 and #389.
12. _(The metro answered that it takes a go-ahead to merge only from the operator in its own session.)_
    - **Agent**: asked the operator to say "merge" there, and offered one line to paste into #381 and #389: "merge once the dispatcher gives you the slot, resolved conflicts included".
13. _(#383 landed, the operator having given the word in its session. The slot went to #381.)_ Agent's reply: the metro is on `main` and deploying; #381 has the slot and will probably want the operator's "merge" in its own session.
14. _(Last keepalive wake: #381's waking rehearsal found red and reported to its session; second park, reported to the operator with the queue and the word #389 still needs.)_
15. _(#381's session: the rehearsal script was at fault, not the feature.)_ Agent's reply: that, and that it needs nothing from the operator.
16. _(#381 landed. The slot went to #389.)_ Agent's reply: each of #389 and #398 has one conflict and will stop for the operator's yes once it is resolved; offered a line to paste into both, "if everything passes, merge when the dispatcher gives you the slot, resolved conflicts included".
17. **Operator**: "you know it doesn't have to be them the ones merging, you can do it yourself"
    - **Agent**: from now on the sessions prepare a PR up to its attestation and the dispatcher merges it. Read the message as covering the resolved conflicts of #389 and #398 when everything passes, and said so; told #389's session.
18. _(#389's session reported it attested with vet green. GitHub had that vet run as failed, so the dispatcher did not merge, sent the two causes back, and told the operator.)_
19. _(#389's session withdrew the attestation, and said it had taken vet.sh's "vet OK" for its local part as the whole verdict.)_ Agent's reply: that, and a separate task suggested to reword the message.
20. _(#389 attested again, checked on GitHub, and merged by the dispatcher. The slot went to #398.)_ Agent's reply: floor 9 merged, its frame rate unmeasured; #392, #399 and the new #401 wait for the operator's word, #401 with a question about floor 27's graffiti and floor 19's rust.
21. _(The deploy of #389 passed.)_ Agent's reply: floor 9 is live; #398 is in vet and rehearsals. (verbatim in Last agent turn)
22. _(#398 attested, checked on GitHub, and merged by the dispatcher. No other PR has a merge word, so the slot is free.)_

## 3. Intent

Sessions near their merge stop racing: one at a time merges main in and pays for the rehearsals. Bigger and more valuable PRs go first. The operator does not want to review conflict resolutions, nor to go round the sessions saying "merge".

## 4. Decisions

- **The slot** — the right to merge main in, play the pre-merge rehearsals and land. One PR holds it at a time. Everything that survives main moving (quality passes, vet on one's own head) is done while waiting.
- **Order by size and value, not arrival** — the operator's rule (message 6). Lines added at 14:48 UTC: #392 2,724; #399 1,535; #401 336, at 17:41.
- **The dispatcher merges** — message 17. A session does everything up to the attestation and reports the attested head, how it resolved a conflict, and what it had to change or decide; the dispatcher walks `.claude/skills/finalize/merge.md` § "Step 8 — the gate" over that and GitHub's state, merges by § "Merging" (through `gh api -X PUT repos/…/pulls/<n>/merge`, since `gh pr` is refused here), or takes to the operator what their word does not cover.
- **Merge words given**:
  - None is unspent: #392, #399 and #401 have none.
- **A session may refuse a relayed go-ahead to merge**, since a merge is a deploy; the metro did. The dispatcher merging removes the case.
- **"Relay take creatures" was not messaged**: its PR #390 had landed.

## 5. Errors and dead ends

- `list_events` pages run to hundreds of thousands of characters. `kinds: ["result"]` with a limit of 15 to 30 gives a session's last report cheaply; `kinds: ["user"]` is saved to a file when large, and the operator's messages in it are the `user` events whose content is text rather than a tool result. `get_session` and GitHub answer most of the rest.
- `ListAgents` and `SendMessage` do not reach cloud sessions; `send_message` of the Claude Code Remote server does.
- Telling the operator they need not say "merge" in #381's session was wrong, corrected in message 12's reply.
- **An attestation can be wrong**: #389's said vet was green over a run GitHub had as failed. Before merging, every run an attestation links is read on GitHub.

## 6. State

Checked 2027-01-02 17:41 UTC.

- Branch `claude/merge-queue-dispatcher-1sl67j`, no PR, holding this file and the session's cost row alone. No source change was asked for.
- `main` at 95b3207a5 (#398, merged by the dispatcher at 17:41): deploy 53333571040, suite 53333570977 and after-merge rehearsals 53333571039 running; the dispatcher watches the first two. #389 is live.
- **The slot is free.** Everything with a merge word has landed.
- **#401, the seams between rooms**: head dcc5895e8, draft, clean, vet green on it (run 53329479275), rehearsals not played for the slot. Its session waits for the operator on whether floor 27's graffiti and floor 19's rust should change colour every few metres.
- The metro's session is building a follow-up on riding the trains; no PR of it in the queue.
- A separate task, suggested to the operator as a card that shows once this session is opened in the desktop app: `scripts/vet.sh`'s local phase should not print a bare "vet OK". No session works on it.
- **#392 arcade**: conflicts with `main` in four files; its session waits for the operator on whether cabinets come on floor by floor.
- **#399 lit match**: conflicts with `main` in two files; its session waits for the operator on whether a second light goes into this PR.
- The other sessions address this one as session_01DaohkDw1SV2PNSnq6nGoBw, and a message from any of them wakes it even while parked.
- Estimate: this session 1 h senior producer; 1 h senior producer is left for the rest of the queue.

### Watches

None.

## 7. Pointers

- Sessions, as `https://claude.ai/code/<id>`:
  - #401 session_01DaohkBbuBp79qXYfeuEahf, which also landed #389
  - #392 session_01DaohkFQ8NcWssRqGy1Bpib
  - #399 session_01DaohkEZjJ3PbAfj2ijZPf3
  - #398, landed: session_01DaohkEdZyV5uQzAR3oAmR3
  - #381, landed: session_01DaohkEVHu1oka3iu774qYb
  - #383, landed: session_01DaohkEYsTZWjqmxZE9uaHA
  - #382, landed: session_01DaohkCLwZ1KMHBsWUdoViv
- `.claude/skills/finalize/merge.md` § "Step 8 — the gate" — what stands a merge down, conflicts and authored fixes included.
- `.claude/merge-gate/CLAUDE.md` — the hook that lands a bare `/merge` ahead of the session.
- `.claude/rules/rehearsals.md` — what the rehearsals are and when they play.
- This session's transcript: https://claude.ai/code/session_01DaohkDw1SV2PNSnq6nGoBw

## 8. Next step

Go on dispatching, by the operator's "I want you to be the merge queue dispatcher here for a while": read where each PR in § 6 stands on GitHub, then

1. wait for the operator's word on #392, #399 or #401. The first to get it takes the free slot; with several, the bigger goes first;
2. give the slot by a message to the PR's session, naming its conflicts, asking it to stop at the attestation and report; then read the runs' own conclusions on GitHub, walk the gate, merge, and confirm the commit on `main` and its deploy;
3. still unanswered by the operator: whether they want the `/merge` hook taught about the queue.

A session taking this over from another one first tells every session in § 7 with an open PR its own id, since they report to this one's.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Floor 9 is live: the [deploy](https://github.com/vzakharov/vovazakharov.com/actions/runs/53326545564) and the test suite both passed, and [the cube](https://vovazakharov.com/cube) is serving the 16:51 UTC build. Its after-merge rehearsals haven't started yet.

The corner map ([#398](https://github.com/vzakharov/vovazakharov.com/pull/398), [session](https://claude.ai/code/session_01DaohkEdZyV5uQzAR3oAmR3)) is still going through vet and rehearsals. I'll merge it if they all pass.
```
