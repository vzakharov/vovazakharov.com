Covers: 7c6419ce-bd72-519f-aaae-971b50d732d7 through 2026-12-03T00:23:46.032Z
Covers: 9e942928-1bbc-49bf-a6b4-edcc70197c30 through 2026-12-02T23:17:46.751Z
Covers: 3649a69d-735e-51c3-957b-860335dc65c3 through 2026-12-05T10:58:03.918Z

# Revive — island board (branch `claude/island-board`)

## 1. Standing constraints

- The lead's brief: do not commit `pnpm board refile` rewrites. Keep the committed zone-file layout (the board docs name no preferred layout; refile is only a rename by zone title).
- The operator's standing ask, passed on to the lead and put in the plan: every picture that goes on the board gets a "before" and an "after" shot, "before" on the left. Every frame carries its pose and the `pnpm shoot:island` command that reproduces it; a missing pose is written "pose not recorded" / "pose to follow" and asked of the lead.
- The lead feeds the keeper: baseline cards, and frames from the members' branches (`claude/island-rivers`, `-trees`, `-climate`, `-nature-outdoors`). Take a frame from the branch the lead names; do not put climate maps on the board until the lead says so.
- Publish the page **with its images**: a publish that sends only `index.html` leaves new `.webp` files out of the artifact.
- A zone or card the operator moves by hand lives in the artifact's database and **wins over the file's `box`** while its timestamp is newer. Before every republish, read the DB for live moves so the publish cannot clobber them. On "sync": fold the DB rows into the YAML files, then delete the rows (each delete pinned to the version read). Never stamp baked cards with a future time (see § 5).
- When the operator moves a zone, its cards move with it only if they sit entirely inside it; move strays by the same offset.
- Language — the operator, 3649a69d turn 12: "you're supposed to reply in the same language I asked". Reply in the language of the operator's message; no extra entry in their voice file (one was added and then deleted). Replies to the lead and in artifact threads follow the language they came in.
- Arrows on the board stay where they are: "what I meant by "move boxes around" is just move them further from the arrow they overlap. the arrow itself is to stay in place", and "it doesn't need a resolver, just use your eye".
- Edit files with Read/Edit/Write.

## 2. The conversation

Chain of transcripts, one board keeper: 7c6419ce (12-02 20:02–20:39) → 9e942928 (22:54–23:17, a reviver that kept working) → 7c6419ce resumed (23:19–00:23) → a second reviver (Versions 15–16 of the old artifact) → 3649a69d (12-05 05:55–10:58, the new artifact's Versions 1–19) → cd4e561b, this reviver, which parked.

### Old artifact (`QFpMrJiGMFhjx8PQUHy834`), 12-02

- Start: learned the board format, found no Artifact, reported to the lead and waited.
- "его надо пересобрать" → rebuilt the page; "rebuild the artifact too" → published the Artifact (db, user profiles, image upload, comments capabilities on).
- "condense the last run's beautifications by at least 50%" → four beauty zones cut from 124 cards to 54; 125 unused frames deleted.
- Operator comments from the board: three.js twin of the first tile (pose: the inlet's beach from 10 km facing north, lat 19.968265, lon 4.750977); "combine those in 2x2 rather than 1x4" (the four beauty zones themselves laid 2×2, after two misreadings); "I moved the box, the cards stayed" → cards moved with the zone; "where's the before beside it?" → the images-left-out publish bug; "rivers need their own box" → "Rivers — 2026-12-02" zone.
- Lead's requests, all done through Version 16: frame-kit pair, rivers pairs (547 reaches / 190 to sea / 37,893 m³/s), climate zone with captions saying what is still wrong, the operator's crude first rivers frame pinned ("lol that's something worth pinning on the board"), trees pair, the nature-move pair (0.000 % pixels differ).

### New artifact (`UNouoUqJVnpKeGgqNx3BrX`), 12-05, session 3649a69d

- (unprompted, from the lead's feed) Four zones east of the sea zones: since-rivers, black noon and ripples, clouds (956db0c5 → 7e7dd5e7), fails and open items. Pushed 480d800a / 063fad8d. The old artifact returned **404 to this account**, so it was not republished. Replied in Russian.
- "english pls" → restated in English.
- "you rebuild it" → built a **new** artifact from the page (241 images), published without `url`.
- "also move stuff around" (with a screenshot) → since-\* zones moved below the beauty zones (top y=5000), north star to (14560, 9300). Version 2, 8cf78fb5.
- "ask if there's anything for you to put on the board, and ask to keep sending you new stuff" → asked the lead (Russian reply).
- "move boxes around so they don't overlap the main arrow" → moved the north star to (5000, 500) instead (16ce3a4c, Version 3); filed the lead's clouds/haze zone, two wins two fails (040d0649, Version 4).
- "english from now on pls" → wrongly added a language paragraph to the operator's voice entry (5602076a).
- "wtf did you do with the boxes, bring everything back as it was" → reverted the north-star move (a690551d, Version 5).
- Reply to the entry line: "no -- I wrote to you in English and you replied in Russian" → entry reworded (d557d46c).
- "what I meant by "move boxes around" is just move them further from the arrow they overlap. the arrow itself is to stay in place" → started a nudge solver.
- "switch to Opus because smh" → told them to type `/model opus`. "I did already, pls proceed".
- Reply to the reworded entry: "that's still wrong. no new entry is needed; you're supposed to reply in the same language I asked, and you (well your Sonnet predecessor) didn't." Then "case in point", then "it doesn't need a resolver, just use your eye" → the language paragraph deleted; solver dropped.
- "why does stuff keep disappearing as i move boxes? revert my edits if this messed up something" → a board bug: a redraw mid-drag saved the dragged zone at (0, 0). Fixed (drop position = drag start + pointer delta; 1bab7e78, Version 7). The operator's good moves folded into the YAML; Climate restored; since-clouds and since-noon (lost mid-move) placed by hand; DB rows cleared. Arrow still crosses bite3 and the river zones — left alone since the operator moves boxes.
- (lead's feed) "Cloud colour and confluences, 12-05" zone, six pairs (e5148744, Version 8); the river-head pair's tall cloud explained as the box cloud, not the river fix (836494b3, Version 9).
- "let's support multiple box selection (by some standard modifier + click) in the board, so I can move several at once" → Shift/Cmd/Ctrl-click toggles, drag moves all selected, Delete and colour apply to all (637aec8b, Version 10).
- (lead's feed) Box cloud shoulder fail zone, then the veil-a curtain fail (b2bdc2eb, d2d36856, Versions 11–12); Globe weave reproduced headless — rules out the operator's GPU (a191edb6, Version 13).
- "moved the boxes around a bit, pls sync" → 184 moves synced into the files, two bite2 strays moved with their zone, DB cleared (cdf233ef, Version 14).
- (lead's feed) the weave fix failed — zone turned pink, five pairs; new "Debug finds, 12-05 — shelved" zone (f87d87a6, Version 15); the four missing poses (47758e99, Version 16).
- "cut the new run's cards in around half (by quantity)" → 83 → 42 cards: no-change pairs, repeats and singles cut, seven fail stickies merged into two, 34 orphan images deleted (fbb1d5b5, Version 17).
- "trying to move but it just reverts. condense the area for new ones, there's a lot of air between the new boxes now" → cause: the cut cards were stamped 09:45 at ~09:35, so baked cards beat every drag; stamps fixed. The nine new zones packed into four columns, 80 px apart: (1) rivers, fails; (2) clouds, later; (3) tint, noon; (4) weave, shoulder, debug (dd82af24, Version 18).
- (lead's feed) clean torn-banks frame swapped in (6ca50803, Version 19). It came from the lead's closing set: 14 reference frames at code 0bba89c4, one per pose. The keeper asked, unanswered: **"I haven't added the other 13 frames yet, because they'd put 13 single cards back into the area you just had halved. Should they get a zone of their own? I could also add only a few (globe, low-up, up5 and the river, say)."**

## 3. Intent

Keep the island board a current, compact visual record of the island run's frames for the operator, fed by the lead and the members, always as honest before/after pairs. The operator arranges the board by hand and wants the keeper's publishes never to undo that.

## 4. Decisions

- Condense rule: each row keeps its first frame, turning points and latest state; dropped frames' verdicts fold into survivor captions; a cut pair stays recoverable from git history.
- Committed `beauty` zone layout kept over `refile`'s split.
- Captions state what is still wrong rather than flatter a frame; a "win" the keeper cannot see in its headless pair says so (the 33 km rings).
- A new artifact replaced the old one because the old one was unreachable from 3649a69d's account; the operator's old-board layout did not carry over.
- The keeper renders the board in headless Chromium and checks that cards sit inside their zones; DB-dependent behaviour is tested with a stand-in database, since the real one only works on claude.ai.

## 5. Errors and dead ends

- Publishing `index.html` without new images (old Versions 4–9).
- Replied in Russian to English messages, then "fixed" it with a voice-file entry the operator rejected twice.
- Moved the arrow's endpoint (north star) when the operator wanted the boxes nudged off the arrow; reverted.
- A greedy solver for nudging zones scattered them; the operator: "just use your eye".
- Baked card timestamps in the future made the operator's drags revert (Version 17 → fixed in 18).
- The drag-to-(0,0) bug (fixed in 1bab7e78).

## 6. State

- Branch `claude/island-board`, head 6ca50803 (Version 19), pushed. No PR for the branch.
- Plan: `docs/plans/island-one-renderer.in-progress.md` (the lead's, not the keeper's).
- **The live board is `https://claude.ai/artifact/UNouoUqJVnpKeGgqNx3BrX`, owned by 3649a69d's account.** A session on another account will likely get 404 on read and refusal on publish, as 3649a69d did on the old one, unless the operator shares it with edit access ("writer"). Otherwise the keeper builds yet another artifact, and the operator's unsynced DB moves on this one stay behind.
- Estimates: 3649a69d — 3 h senior technical-artist (curating ~60 frames into pairs, then halving), 2 h middle developer (drag bug and multi-select), 1.5 h senior producer (reconciling feeds with the live layout); cd4e561b — 0.5 h senior producer (this revive and park).
- Unverified: the live page in a real browser by the keeper.

### Watches

- https://claude.ai/artifact/UNouoUqJVnpKeGgqNx3BrX — watched by the web session from 12-05 06:06 until the park on 12-07, then stopped; the next keeper re-watches it if its account can open it.

## 7. Pointers

- Web session (3649a69d and cd4e561b both ran in it): https://claude.ai/code/session_016Z4TKpH7b4PQV7uzetP5Hc. The lead is its parent session, `session_016Z4TKoDBfec1KkPu7fn97p`; the keeper reports to the lead with `send_message`, and a keeper on another account may not reach it.

- Board config: `src/island-board/app/config/island.yaml`; build `pnpm board build src/island-board/app/config/island.yaml` → `tmp/board/island/index.html` plus images; zone YAML files hold cards as `box: [x, y, w, color]`.
- Board code (drag, selection): commits 1bab7e78 and 637aec8b show the files.
- Transcript dumps: `docs/remove-before-merging/island-board/revive/` — `2026-12-02T20-03-7c6419ce.md`, `2026-12-02T22-54-9e942928.md`, `2026-12-05T05-55-3649a69d-1.md`, `-2.md`.
- Frames: the lead's `docs/remove-before-merging/frames/baseline/`; members' branches named above.

## 8. Next step

The operator's answer to the open question on the lead's 13 remaining reference frames (own zone, a few, or none). Otherwise wait for the operator's board comments, "sync", or the lead's next frames.
