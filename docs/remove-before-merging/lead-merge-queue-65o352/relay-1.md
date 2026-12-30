# Relay 1 — lead session: the order PRs merge to `main`

State checked at 16:45 UTC on 2026-12-30.

## 1. Standing constraints

- Vova, verbatim: "I want you as the lead on all current work for the repo;
  present yourself to the following sessions. It's mostly slowed down by a
  "queue" of mergees to main, so I want you to dispatch the merging order. I can
  be talking via you, or directly to the sessions".
- Vova, verbatim: "in your tables, I need names & links to sessions on them, not
  just pr links". Recorded in `.claude/voice/operators/vzakharov.md` on this
  branch.
- **A merge needs Vova's own word for that PR**, said to its session or quoted
  by the lead. A message from another session or a notification is never that
  word. Given so far: #334 (merged), #364 and #365. None for anything else.
- No PR without Vova asking for one; this branch has none. No force-push or
  history rewriting on another session's branch. GitHub scope is this repo only.

## 2. The conversation

1. **Vova, 10:11** (with a sidebar screenshot naming nine sessions: 🔄 muthur →
   vovazakharov.com; Arcade oversize boards; Creatures cost and pricing
   strategy; Creatures preview feedback; Cube creatures page review; Cube
   follow-ups: the drawing rehearsal…; Cube one contract; Diagonal pathways;
   Voice resynthesis pipeline): the first quote in § 1, whole.
   - Agent: introduced itself to all nine and set the order #365, #364, #361,
     #362, #334, then #358 → #357 → #363. Only the front branch catches up with
     `main`; the rest keep building. Asked for the "merge" on each, for a look
     at #361, whether to fix the buried-comments gap of `/five-percent` in
     muthur first (agent: yes), and what to do with the ready PRs nobody has
     touched since 18–23 December (#318, #293, #230, #185, #155).
2. **Vova, 10:16**: the second quote in § 1, whole.
   - Agent: reissued the table with session names and links, and saved the
     preference (`11719b387`).

   The agent's next replies answered notifications, in order:
   - 10:23–11:06: #365 and #364 finalized, #366 opened; asked for "merge" on 365
     and then 364.
   - 12:00: the slanted walls (#349, live) look much slower to draw; asked Vova
     to try the live cube, on a phone too.
   - 12:16, 13:10, 13:48: Diagonal pathways' measurements and its draft fix;
     asked whether it may open a branch and a draft PR. (Vova has since been
     talking to that session directly.)
   - 14:07: #358 is in `creatures`; proposed moving #334 up to third.
   - 14:28: `creatures` was rebased onto `main`; sent #363 a way to catch up.
   - 14:52: #363 caught up; #365 and #364 still wait for "merge".
   - 15:55: parked; recommended #334, #364, #365, saying that #365 would have to
     catch up with #334 before it publishes.
3. **Vova**: "thinking about the name for the game, which one do you like more:
   "into the cube" or "down the cube"?"
   - Agent: "Down the Cube", because the floors halve going down, and for its
     echo of "down the rabbit hole"; neither name checked for being taken
     (verbatim in Last agent turn).
4. **Vova**: "can you merge the schemas one from here, the other account's one is
   idle"
   - Agent: merged #334 as `a57cd7c6d` at 16:33; told #364's and #365's sessions
     to catch up.
5. **Vova**, while that was going on: "okay now let's do 364+365"
   - Agent: told both sessions, and that the merges are done from here once each
     is attested on its new head.

## 3. Intent

Get finished work onto `main` without every landing sending every other branch
back to sync and vet. Vova decides what lands; the lead decides the order, tells
each session when its turn comes, and spots collisions early.

## 4. Decisions

- **Only the front branch syncs with `main`.** Before, each landing made all of
  them re-sync and re-vet; #334 had been through that 13 times.
- **`creatures` stays linear on top of `main`**, at Vova's word as the creatures
  session reports it: rebased, never merged into. The lead asked for one more
  rebase only, after #334, because each one makes #363 join histories again.
- **The join, for #363 after a rebase of `creatures`**: a commit with the new
  `creatures` tree and two parents, the old `creatures` head that #363 already
  contains and the new one, merged into #363. It gave 15 conflicts instead of
  76, with no force-push. The old head to use next time is `6ff8796d2`.
- **#334 went first**, since its session was out of reach and catching up again
  would have cost it more than it costs #365.
- **The lead does the merges Vova asked it for**, rather than passing the word on
  to a session as an order. #364 and #365 share no file, so whichever is attested
  first goes first.
- **Vova's word on #365 was given knowing it had to take in the renames.** A
  conflict about names alone is inside it; one that made the session choose what
  the code does goes back to Vova before the merge.
- #349's slowdown is not #365's fault: its `score` rehearsal failed the same way
  on `main`, and passed once on #365.

## 5. Errors and dead ends

- Tables without session links: corrected by Vova.
- `CUBE_SLANTS=off` was named by #349 as the way out. It straightens the walls
  but the page stays about twice as slow, since the same shader runs.
- The author of #334, `session_01MZoAKAFoyxZ7MdHzp3emye`, is not visible from
  this account, so it cannot be messaged from here.

## 6. State

This branch: `claude/lead-merge-queue-65o352`, no PR. It holds the preference
line in `.claude/voice/operators/vzakharov.md`, this file and the session's cost
row. `main` is at `a57cd7c6d` (#334), its Suite green; it published nothing.

Vova has said to merge both of these:

- **#364** rehearsals stop the clock while reading the tax — `bfa51819a`, which
  holds today's `main`; vet green. Its session is waiting for the `drawing` and
  `tax` rehearsals it started at 16:35 (they took 46 minutes last time) and
  attests after them. `test:`, publishes nothing. Cube follow-ups,
  `session_01WLCYzxKfonDWahpCEk1tg5`.
- **#365** offers to keep an arcade score only if the cube can — `302d20525`,
  12 files in conflict with `main`; its session is running the rename script and
  finalizing again. `fix(vova):`, publishes vovazakharov.com. Cube one contract,
  `session_01WLCYzyoHFSTqybXYXsW1JF`. It was asked to report its attested head,
  whether any conflict needed a choice about behaviour, and whether vet passed
  the first time.

Conflicts with today's `main`: `creatures` 11 files, #363 19, #361 3, #362 3,
#366 none.

The rest:

- **#361** sign-in says what you do is public — draft, conflicts with `main`,
  needs Vova's look. Cube creatures page review,
  `session_01WLCYzvx3mz8FqEtArmR5Vy`.
- **#362** arcade hunters, move to `/cube/arcade` — draft, conflicts with
  `main`. Arcade oversize boards, `session_01WLCYzw6ndPKv5izxmtQbrX`. Both this
  and #361 change the privacy page.
- **#366** one place for a lit mannequin's start — draft, clean, not vetted or
  finalized. Fits any gap. Diagonal pathways,
  `session_01WLCYzz3M6YUTYYxhYVMTGs`.
- **#357** `creatures` → `main` — draft, `6ff8796d2`, vet green, #358 inside.
  Creatures preview feedback, `session_01WLCYzzW4wBfgL8BoQXNNg8`.
- **#363** cubons → `creatures` — ready for review, `06187494c`, vet green,
  clean. Cubons build and questions, `session_01WLCYzxB7ce1YsBX97xnppS`, which
  took over from the archived Creatures cost and pricing strategy. Holds
  migration 0015.
- **The lighting fix for #349's slowdown** — Diagonal pathways. Time per frame
  without a graphics card, floor 3 / floor 20: 1729 / 1366 ms before #349, 3892
  / 3537 on `main`, 2748 / 2099 with the draft. No PR. It is blocked on Vova
  sending it a go-ahead for one paid run on a rented graphics card (under $0.50
  an hour, 30 minutes at most); its last reply there holds the exact message to
  send back.

Outside the queue: 🔄 muthur → vovazakharov.com,
`session_01WLCYzzMUFhBtGViRV1Hvv9`, waits on the `/five-percent` question; Mic
through cube voice synthesis, `session_01WLCYzvskZYqNxgn4UEZTSv`, is an
experiment with nothing to merge.

Estimate: this session 3 h, senior, producer — reading each session's state,
ordering the landings, briefing every owner, tracing the failing rehearsal to
#349. The remainder for the successor: 1 h, senior, producer — passing on
Vova's words, calling each branch at its turn, starting the follow-up sessions.

Nothing of this session's is running: no PR subscription, no scheduled task, no
artifact watch.

## 7. Pointers

- This session's transcript:
  https://claude.ai/code/session_01WLCYzzCfftRqx9qqeiPViu
- #334's rename script, to run on a branch before merging a `main` that contains
  it:
  https://github.com/vzakharov/vovazakharov.com/pull/334#issuecomment-8079554988
- Sessions open as `https://claude.ai/code/<session id>`, and are messaged with
  `send_message` from the Claude Code Remote tools.
- Which subjects publish: the `publishing` variable in
  `.github/workflows/deploy.yml` (`feat`, `fix`, `perf`, `ci`).
- A PR's state: `gh api repos/vzakharov/vovazakharov.com/pulls/<n>`; two
  branches' conflicts:
  `git merge-tree --write-tree --name-only --no-messages origin/<a> origin/<b>`.

## 8. Next step

"okay now let's do 364+365": merge each with `/merge #<n>` as its session reports
it attested on its current head. Then, as things land:

- **Both in** → tell Creatures preview feedback to run #334's rename script on
  `creatures` and rebase it once; when that is pushed, tell Cubons build and
  questions to join again. Tell Arcade oversize boards and Cube creatures page
  review that the script applies to them at their turn.
- **#365** → start a session for Vova's three answers on its threads: remove the
  gift limit (the constant to null, in code and texts), 300 messages in ten
  seconds instead of 30 in one, keep the score of an hour-long play.
- **#364** → start a session for its two optional moves (`tends`, which waits
  for the creatures to reach `main`, and the account rules).
- **The lighting fix**, once it has a finalized PR → to the front of the queue.
- **#361 or #362**, whichever Vova has looked at, then the other.
- **#357**, then **#363**, unless Vova wants #363 inside `creatures` first: that
  is Vova's to settle, and has not been asked in a reply yet.

Asked and unanswered, none of it blocking: does the live cube stutter on Vova's
machines; fix the `/five-percent` gap in muthur first (agent: yes); what to do
with #318, #293, #230, #185 and #155.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
**"Down the Cube"**, and it isn't close.

- **It's what the game is.** Each floor is half the size of the one above, so down is both the direction and the problem. "Into the cube" is over once you've climbed the ladder, with 66 floors still to go.
- **It's slightly wrong, in a good way.** You go down a hole, a well or a drain; nobody goes down a cube. An English ear hears "down the rabbit hole" and trips on the last word, which is where the curiosity starts. Shrinking on the way is very Alice, too.
- **It brings friends.** "Down the tubes" means going to ruin, and it nearly rhymes. "To down" something also means to swallow it in one go, which suits a game that hands out pills of uncertain provenance.
- **"Into the ..." is a crowded shelf:** Into the Breach, Into the Woods, Into the Wild. It sounds like a title, but it could belong to anybody.

The case against: "Into the Cube" is instantly clear, while "Down the Cube" may look like a non-native slip to someone who sees it cold. Any picture or tagline that shows the descent fixes that. The game already has a good one in its own description: "a maze of floors, each half the size of the one above".

There's also a small joke in the opening: the first thing you do in "Down the Cube" is climb *up* a ladder. I'd leave that exactly as it is.

I'm going by ear here and haven't checked whether another game already uses either name.
```
