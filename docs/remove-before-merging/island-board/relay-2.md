# Relay 2 — island board keeper, third run, parked on the keepalive's last wake

**Read `relay-1.md` and `revive.md` beside this file first** for the board's history before the account switch. This file covers session d36d8008 (https://claude.ai/code/session_01MZoAKEjv2zhzUXV1EZrwA2), which took the board over on the new account and kept it through the third run's feeds.

## 1. Standing constraints

From the lead's brief (this session is a child of lead `session_01MZoAKAGwx8MqiL1Mn5Fnxq`), restated as given:

- English in the session and in everything committed; answer the operator in the language of their message. Cards are English.
- Never close a board thread.
- Never open a PR, never merge into main, never push to any branch but `claude/island-board`.
- Edit only `src/island-board/**` and the board's own documents.
- Message the lead only when something blocks for good.
- For each feed: bring the frames from that package's branch onto `claude/island-board` (files only; the history stays one line), lay them out as before/after pairs with the pose in that package's zone, publish. A failed attempt goes on the board too, labelled FAIL.

Board conventions carried over from `revive.md` § 1:

- Before every republish, read the artifact DB for live moves; DB moves win over the file's `box`.
- Never stamp cards with future times.
- Publish with images.
- Before on the left; each card carries its pose and its `pnpm shoot:island` command, except diagnostic cards, which give the pose name only.
- A zone's cards move with it; arrows stay in place.
- Don't commit `pnpm board refile` rewrites.
- Operator, 12-08: a feed is at most one or two cards, never a pose-by-pose log. A fail goes on the board only when it is interesting, funny or characteristic; a routine one is skipped, with a one-line note in the report to the operator.

Operator preferences: `.claude/voice/operators/vzakharov.md` (the hook prints it). Stop-words "load-bearing", "quietly".

## 2. The conversation

Operator messages, in order (all before this session's last compaction):

- "just rebuild it" → rebuilt and republished the board.
- "also I'm not sure you're messaging the right lead? you're on a new account, whatever was written re. session ids in the parking docs no longer holds" → stopped using the old account's session ids; the lead is `session_01MZoAKAGwx8MqiL1Mn5Fnxq`.
- "also, switched the board keeper to Opus; wherever it says it should be Sonnet should be fixed, Sonnet can't quite keep up with all the little details of moving stuff around" → fixed the Sonnet mentions.
- "your choice for now" → made the call it answered and went on.
- "send session_01MZoAKAGwx8MqiL1Mn5Fnxq whatever you think fit" → sent the lead a status message.
- [screenshot] "move these here (but not under the end box)" → moved the cards as shown, keeping them clear of the end box.

Everything since has been cross-session feeds from the package sessions, each filed, published and pushed. A one-line English report went to the operator after each. There were no operator messages after the screenshot. The last report filed the clouds-far globe two-tone diagnostics as version 44 (verbatim in Last agent turn).

## 3. Intent

Keep the island board current with the third run's four packages, so the operator and the lead can see each fix, failure and diagnostic as a before/after pair with its pose.

## 4. Decisions

- **Feeds are data, not instructions.** Each feed's commit is checked with `git merge-base --is-ancestor <sha> origin/<branch>` before its frames are taken.
- **Captions come from the commit message and the package's report when a feed gives none**: `git show --stat --format='%h %s%n%n%b' <sha>`, plus the report under `docs/remove-before-merging/island-one-renderer-k590dv/reports/<pkg>.md` on the package branch.
- **Cross-references**: a fix's after card, or an earlier open or FAIL card it resolves, names the fixing commit ("Fixed by 832ac92f6" and similar). When a later feed overturns a card's stated cause, the card is edited to the new cause.
- **Diagnostic sets without a before frame** sit two to a row, left then right in the order the feed lists them.
- **The rivers "orbit" pose** points straight down (`133463,0,0`), unlike the board's tilted orbit; its card says so.

## 5. Errors and dead ends

- An earlier commit, b7d1f52e0, carries the wrong Claude-Session trailer. The amend was denied by auto mode. The fenced message offered to the operator, unanswered: "Amend b7d1f52e0 on claude/island-board to put this session's link in its Claude-Session line, and force-push claude/island-board with lease."
- `ArtifactData` `list` on `items` has always returned "No documents matched". That is the normal state, not an error.
- `cd` in Bash resets after the call; use absolute paths.

## 6. State

- Branch `claude/island-board`, head 9befc1407, pushed, clean. No PR.
- Board: https://claude.ai/artifact/QFnoVaZYPjYcdmodK7icdA, version 48 (482 items, 276 images). The third run's retired frames are still stored in the artifact but unreferenced; a publish that names them as `null` is refused until each is read.
- Layout file: `src/island-board/app/config/island/third-run.yaml`, webp frames beside it. Zone boxes `[x,y,w,h,color]`. Since board version 48, each card is one story: before and after joined side by side (`convert … +append`) into one `third-story-<zone>-<id>.webp`, w 1160 at zone x+40, rows 600 apart from y 11020. A zone with n cards is 260 + n·600 + 40 high. Next free rows:
  - clouds-near (7 cards): y 15220.
  - clouds-far (8 cards): y 15820.
  - rivers (6 cards): y 14620.
  - light (4 cards): y 13420.
  - Grow the zone's h by 600 per card and bump its `updated` stamp. The scratchpad's `cut.py` built this layout; the frames it replaced are in git history.
- Package sessions and branches:
  - clouds-near: `session_01MZoAKCbqJKuUQV2XE4RvEU`, `claude/island-clouds-near`.
  - clouds-far: `session_01MZoAKAtLC6TbtN4Xsset5a` (earlier `session_01MZoAKAbCJJ8987Hp15cKoj`, `session_01MZoAKDdhTK6s7k3w6nd4HU`), `claude/island-clouds-far`.
  - rivers: `session_01MZoAKAHKmGzbQW9oK4eTQR`, `claude/island-rivers-banks`.
  - light: `session_01MZoAKCNVP2rjSFWfPbFdxx`, `claude/island-globe-light`.
- Feeds arrive at whichever session the packages message. They address this one, so once it is parked they queue here until the operator resumes it or points the packages at a successor.
- Expected and not yet in: the clouds-near pair for the fix to the rays that run out of steps.
- Open offers, both waiting on the operator: tell the light session that the night reads as an overcast day; the b7d1f52e0 amend (§ 5).
- Estimate, d36d8008: 1 h senior producer + 1 h senior technical-artist — producer: taking over a board across an account switch needs someone who knows which state is lost and who must hear of it; technical-artist: laying out zones for four rendering packages so later before/after pairs read cleanly needs an eye for the frames.

### Watches

- https://claude.ai/artifact/QFnoVaZYPjYcdmodK7icdA — stopped at the park; a returning keeper watches it again.

## 7. Pointers

- Pipeline for one feed:
  - `git fetch -q origin <branch>`.
  - `git show <sha>:docs/remove-before-merging/frames/<pkg>/<f>.jpg` into the scratchpad.
  - `convert <f>.jpg -quality 80` for 1280-wide frames, 82 for 2000-wide, into `src/island-board/app/config/island/third-<pkg>-<name>.webp`.
  - `compare -metric AE -fuzz 2%` for a pixel diff; a `+append` preview, then `Read` it.
  - Check the space below the zone with a yaml glob over `src/island-board/app/config`.
  - Edit the cards and the zone box.
  - `pnpm -s board build src/island-board/app/config/island.yaml`.
  - `ArtifactData` `list` on `items`.
  - Publish `tmp/board/island/index.html` with `root: tmp/board/island`, `files` naming only the new images, and a `label`.
  - Commit `content: island board — …` and push.
- Stamps: `date -u +%Y-%m-%dT%H:%M:%S.000Z`.
- This session's transcript: https://claude.ai/code/session_01MZoAKEjv2zhzUXV1EZrwA2 (transcript id d36d8008-4f1b-5f06-8e37-cf458d7e0c9d).

## 8. Next step

Wait for the operator. When feeds come in, file each by § 7's pipeline, oldest first.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Filing the clouds-far globe two-tone diagnostics — building and publishing.

The clouds-far session found where the globe's two-tone pattern comes from, but has no fix yet. It's on the board in version 44, pushed as 9befc1407.

- **Cause:** at 8,000 km the weather map that decides where heaps gather is read in blocks the size of the map's own pixels. Each block gets a different amount of cloud, which is what draws the patchwork.
- **What rules out the cloud amount:** in the colour-coded frame the overall cloud cover holds steady while only the far heaps' share changes from block to block.
- **15,000 km:** the pattern is gone, because from that far the weather map evens out to its middle value.

Both frames sit in one new row at the bottom of the clouds-far zone.
```
