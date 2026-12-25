## Summary

- **A player's map and settings now go with them.** Signed in, the cube keeps a copy in the player's own Google Drive, in the hidden folder that already holds their key, so the map is there on any device they sign in from. Two devices merge their walks rather than overwrite each other's.
- **One browser no longer mixes players' maps.** Everything is filed under the player it belongs to. What was walked signed out joins the next account to sign in there. Signing out clears the browser once Drive has the copy; if Drive cannot be reached, the map stays in that browser, filed under that player and shown to nobody else.
- **Maps players already have are taken in once**, along with whether the map is open and whether they walk or run.
- **Signing in now asks Google for a code.** The cube's server trades it for tokens through a new `POST /google`, because that takes a secret, and neither stores nor logs them. The refresh token stays in the player's browser. If Google stops honouring it, the player stays signed in and the account window offers to sign in again.
- **"Delete my data" now deletes both of the cube's files in Drive, ends the cube's access at Google and clears the browser**, after the server has forgotten the player. A failure halfway can be tried again.
- **The preview keeps its own files in the same Drive folder**, `preview-cube.json` and `preview-kept.json`, and so does a build on a developer's machine. Each world deletes only its own files, and only the live site ends the cube's access at Google, because that access is one for both. The live deploy now stops if `CUBE_BACKEND_URL` is not the live address written in the code.
- **The sign-in line** now reads “Sign in to change things in the world, and to have your map on every device.”
- **`/cube/signed-in` no longer counts visits**, since Google's code comes back in its address.

This is the second part of #323 and lands after #322. It has #322's branch merged in, so until that lands, the diff here shows its commits too.

Without the GitHub secret `GOOGLE_CLIENT_SECRET`, both the live and the preview deploy stop before the Worker is touched, naming it. The secret has not been tried against Google yet.

**On the preview, everyone who has played there starts over once.** Their old key is under the name the preview no longer reads, so its server turns the new key away and the window offers “Start over”, which gets them in with a new player ID. I checked this in a browser against a fake Google and a fake server.

## QA Checklist

- [ ] `old-map` — In a browser that has walked the cube before, open it on this build: the map still shows the rooms seen, and the map and run switches are as they were.
- [ ] `sign-in` — Sign in with a real Google account: Google asks for the cube's folder, the window closes by itself, and the menu shows the account.
- [ ] `other-device` — Walk a few rooms, wait a minute, then sign in on another device: its map shows those rooms.
- [ ] `later` — Come back a few hours after signing in and walk: the map reaches Drive with no Google window.
- [ ] `sign-out` — Sign out, then sign in as somebody else in the same browser: the first player's map is not there.
- [ ] `signed-out-walk` — Walk signed out, then sign in: those rooms are on the account's map.
- [ ] `drive-away` — Sign out while Drive cannot be reached, then sign in again: the map is still there.
- [ ] `withdrawn` — Take the cube's access away in the Google account's settings and open the cube: still signed in, and the account window offers to sign in again.
- [ ] `delete` — "Delete my data": signing in again starts with an empty map.
- [ ] `delete-access` — **Live site only**, since the preview leaves the access alone: after "Delete my data", the cube is gone from the Google account's connected apps.
- [ ] `preview-apart` — With an account that plays on the live site, delete the data on the preview: the live cube still signs in with the same player ID and map.
- [ ] `preview-start-over` — Sign in on the preview with an account that played there before: "Start over" is offered and works.
- [ ] `delete-retry` — Have the deletion fail at Drive: the window says so and offers to try again, and the second try finishes.
- [ ] `no-statistics` — After a sign-in, the visit statistics show nothing for `/cube/signed-in`.
- [ ] `copy` — Read the account window and the privacy policy: both match what happens.

| Item | Automatable | Covered? | Notes |
|------|-------------|----------|-------|
| `old-map` | unit | ✅ | `keeping.test` — the old map and switches are taken in once |
| `sign-in` | manual-only | — | Needs a real Google account; `api/google.test` and `google.test` cover both ends against a fake one |
| `other-device` | integration | ✅ | `drive-copy.test` — merges in what another device wrote |
| `later` | integration | ✅ | `drive-copy.test` — opens Drive by the refresh token alone |
| `sign-out` | unit | ✅ | `keeping.test` and `drive-copy.test` — filed by player, cleared once Drive has it |
| `signed-out-walk` | unit | ✅ | `keeping.test` — nobody's joins whoever signs in next |
| `drive-away` | integration | ✅ | `drive-copy.test` — a failed last write leaves the browser's copy |
| `withdrawn` | integration | ✅ | `drive-copy.test` — the state it tells; the window's words were looked at in a browser |
| `delete` | integration | ✅ | `erasing.test` — the files deleted, the browser cleared |
| `delete-access` | manual-only | — | Needs a real Google account; `drive.test` checks that the live deletion revokes and a preview's does not |
| `preview-apart` | integration | ✅ | `drive.test` — each world's deletion leaves the other's files, both ways |
| `preview-start-over` | e2e | ❌ | Seen in a browser against a fake Google and server |
| `delete-retry` | integration | ✅ | `erasing.test` — fails at Drive, then finishes |
| `no-statistics` | e2e | ❌ | Assert the built `signed-in.html` carries no statistics script; checked by hand on this build |
| `copy` | manual-only | — | Judgement of wording |

Closes #325

https://claude.ai/code/session_016Z4TKpCjuwPnNW21TMBtQo

---
_Generated by [Claude Code](https://claude.ai/code)_