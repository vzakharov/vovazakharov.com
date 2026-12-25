## Summary

- **Somebody who leaves the cube stays standing where they left**, until they come back and walk. Only signed-in players leave such a figure. The dead leave no figure, nor does anybody out on the island or above floor 7, where players do not see each other.
- **A signed-in player wears a badge with their short name on the chest**, live or left standing, so a player can be told from a mannequin at a look. The name reads from a few metres and blurs into a plain plate farther off. Signed-out players and mannequins wear none. Seeing a player therefore now tells their name, and with it their public entries; the privacy policy says so.
- **"Delete my data" now takes the player out of the world too.** Their rooms go back on sale, what they took lies where it lay, and the mannequins they lit walk home, a burning one by way of its shower. The public ledger says of each thing only that it is as it was before.
- **The public ledger now says who paid for each change of the world, how much and when**, so that any of it can be undone: a room bought, matches taken (and how many), a mannequin lit. No screen of the game shows it. A deletion takes the player off all of these; a mannequin still out loses its receipt at once and settles back home naming nobody.
- **Picking the wrong Google account while deleting no longer deletes that account's key.** Nothing is deleted, and the window says why. A deletion that fails halfway can be tried again.
- **The privacy policy and the account window say all of this.**
- **The cube board has this PR's cards**, in a zone under the revenants', with pictures of a badge close up, a figure among mannequins, and a mannequin losing its soot on the way home. They are in the repo only; the board's page is not republished yet.

Keeping the map and settings in Drive is the second slice, #325, built on a branch of its own.

**Pages open during the deploy need a reload.** This adds a kind of ledger entry (`undone`), and a page opened before the deploy stops hearing the world until it is reloaded.

**Right before merging, look at the live `/ledger` again.** It was empty when last looked at, so the policy says nothing of changes made before receipts. If by then it holds a find, or a mannequin back on its stand, no deletion can undo that one, because nothing says whose it was, and the policy needs a paragraph saying so.

There is no database migration in this PR. The preview's database keeps an unused, nullable `account` column from an earlier version of this branch; the server opens and writes it as it is.

## QA Checklist

**Try the deletions on #327's preview, never on one of this branch.** This branch's page uses the same `cube.json` in Drive as the live cube, so deleting here would take away the key you play with on the live site. #327 holds everything in this PR.

- [ ] `figure-left` — On floor 7 or lower, stand near a second signed-in player and have them close the page: their body stays where it was, with the same badge.
- [ ] `figure-back` — Have them come back: the figure stays until they walk, then only their own body is there.
- [ ] `badge` — Look at that player from up close, then walk away from them: the badge says the name their account window shows, and turns into a plain plate with nothing jumping.
- [ ] `badge-off` — Have them sign out while you look: the badge goes. When they sign in again it is back.
- [ ] `figure-dead` — Have a player die and close the page before rising: no figure stands anywhere.
- [ ] `figure-ledger` — Open the server's `/ledger`: nothing in it tells where the figure stands.
- [ ] `receipts` — Buy a room, take matches and light a mannequin, then open `/ledger`: each of the three says your player ID, what you paid and when, and the matches how many. Teleporting adds no entry of its own.
- [ ] `delete-world` — Buy a room, take a find, then "Delete my data": another player sees the room for sale and can take the find, and `/ledger` has your old ID only in the one line that says your pocket is undone.
- [ ] `delete-hunted` — Delete while a revenant hunts you: it stops, then walks back to its stand.
- [ ] `delete-burning` — Delete while a mannequin you lit still burns: it reaches a shower, then walks home and never hunts.
- [ ] `delete-other-google` — Press "Delete my data" and pick a different Google account: nothing is deleted and the window says why.
- [ ] `copy` — Read the account window's deletion text and the privacy policy: both match what happens.

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `figure-left` | integration | ✅ | `figures.test` — a watcher sees the body where they left, under an ID that is nothing of theirs |
| `figure-back` | integration | ✅ | `figures.test` — stays through a hello, goes at a move |
| `badge` | manual-only | — | Judgement of the look; the name and its place on the chest are in `player.test` and `badges.test` |
| `badge-off` | integration | ✅ | `live/badges.test` — on and off as they sign in and out where they stand |
| `figure-dead` | integration | ✅ | `figures.test` — none of the dead's |
| `figure-ledger` | integration | ✅ | `live/forgetting.test` — the entries are the purchases and the pocket, none of a figure |
| `receipts` | integration | ✅ | `live/receipts.test` — who, how much, when; kept by a mannequin that comes home; none for a trip |
| `delete-world` | integration | ✅ | `live/forgetting.test` — the room is for sale, the find where it lay, the ID on nothing but the pocket |
| `delete-hunted` | integration | ✅ | `released.test` — home from the hunt, from a lunge and from wandering |
| `delete-burning` | integration | ✅ | `released.test` — to its water while it burns, then home |
| `delete-other-google` | integration | ✅ | `api/forgetting.test` and `erasing.test` — nothing is deleted, on the server or in Drive |
| `copy` | manual-only | — | Judgement of wording |

Closes #324

https://claude.ai/code/session_016Z4TKoMVjmstELojDfKbHu

---
_Generated by [Claude Code](https://claude.ai/code)_