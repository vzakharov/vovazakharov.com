# Relay 1 — island board keeper, parked for an account switch

**Read `docs/remove-before-merging/island-board/revive.md` first**: it holds the whole board history through 2026-12-05 10:58 under the same eight sections, standing constraints verbatim. This file adds only the parking session (cd4e561b).

## 1. Standing constraints

All of `revive.md` § 1, unchanged. The ones most likely to bite a new account: reply in the language of the operator's message; read the artifact DB for live moves before any republish and never stamp cards in the future; publish with images; before/after pairs with poses.

## 2. The conversation

- `/revive then park so we can take it from a different account` → revived the predecessor 3649a69d into `revive.md` (19 operator prompts folded in), split the estimates, stopped the board's artifact watch, wrote this file.

## 3. Intent

The operator is moving the keeper's work to a different claude.ai account and wants the next session there to carry on keeping the board.

## 4. Decisions

- One history file (`revive.md`), this file only a pointer plus the account-switch facts, so the two cannot drift.

## 5. Errors and dead ends

None in this session.

## 6. State

- Branch `claude/island-board`, pushed; no PR. Board at Version 19 (6ca50803).
- **The account switch is the open risk.** The live board `https://claude.ai/artifact/UNouoUqJVnpKeGgqNx3BrX` belongs to the old account. The new session tries `Artifact` `read` on it first: "writer" in the result → carry on publishing to it; 404 or not a writer → ask the operator to share it with edit access from the old account, or say a new artifact means their unsynced moves on the old one stay behind (a "sync" from the old account first would save them).
- The lead (`session_016Z4TKoDBfec1KkPu7fn97p`) may not be reachable from another account; if `send_message` to it is refused, tell the operator, who relays frames by hand.
- Estimates: 3649a69d and cd4e561b set as in `revive.md` § 6.

### Watches

- https://claude.ai/artifact/UNouoUqJVnpKeGgqNx3BrX — stopped at the park; the next keeper re-watches it once its account can open it.

## 7. Pointers

- `revive.md` beside this file, and its § 7.
- This session: https://claude.ai/code/session_016Z4TKpH7b4PQV7uzetP5Hc (transcript id cd4e561b-c750-49f7-b618-58a374492a9a).

## 8. Next step

Check access to the board from the new account (§ 6), then the open question from 3649a69d, still unanswered: "I haven't added the other 13 frames yet, because they'd put 13 single cards back into the area you just had halved. Should they get a zone of their own? I could also add only a few (globe, low-up, up5 and the river, say)."
