Covers: 0317960e-d484-4f47-9316-c14e04c33ef2 through 2026-12-09T18:09:42.123Z
Covers: c36c35e1-6bae-46a4-a1ff-ccafdb4cb62f through 2026-12-10T10:20:07.769Z

# Revive — the cube's Google sign-in, Mac side

Two local Mac sessions on `claude/cube-google-signin`: "Cube desk" (0317960e),
which worked the Google console through Ardia and parked as `relay-2.md`, and
the session that took that relay (c36c35e1) and went cold. The code on this
branch was written by the cloud session "Cube sign-in"; its own summary is
`relay-1.md`.

## Standing constraints

- Chat replies in English — «english pls».
- Carried from `relay-1.md` § "Standing constraints": no payment provider whose
  KYC may ask for proof of residential address; «не отнимай у меня право
  подумать пожалуйста 🙂»; the muthur sync offer is not made again.
- Local session: «local session for local stuff; use Ardia CLI» — the browser
  work goes through the operator's Ardia.

## The conversation

### Session 0317960e ("Cube desk"), 2026-12-09

`relay-2.md` § "The conversation" holds it turn by turn, 15 items. In short:
created the Google project, consent-screen branding and the Web client; drew
the side-view logo; shipped `/legal/privacy` as PR #303 (merged d90f25140);
published the app (In production); branding verification failed on five
issues; the operator chose a start menu at `/cube` as the fix and answered its
design item by item (quoted in `relay-2.md` item 15 and `start-menu.md`); the
agent briefed the cloud session, renamed the app "The Cube", added the Search
Console property, and parked.

### Session c36c35e1, 2026-12-10

1. **Operator:** `/relay take claude/cube-google-signin — Google app in production as The Cube; branding verification waits on the start menu's deploy`
2. **Operator:** «still failing (see Ardia)»

   **Agent:** Looked at the Ardia tab (the Branding page's issues).

3. **Operator:** «ah, damn, seems it was never merged», then «#304»

   **Agent:** Confirmed: live `/cube` was still the old intro, so four of six
   issues came from #304 (`claude/cube-google-verification`) being unmerged;
   the privacy page lacked the Google section, also in #304. The sixth,
   "not registered to you", was the unpressed Verify in Search Console: the
   agent pressed it in Ardia at about 09:14 UTC, and the domain showed
   _Ownership auto verified_. Said the Branding home page already points at
   `/cube`. Asked whether to merge #304.

4. **Operator:** «merged; do I have to wait 24 hours from _now_? :-(»

   **Agent:** No — from the verification, so until about 09:15 UTC Dec 11; the
   other five issues have no wait. Re-requesting earlier risks failing again
   and a multi-day review round. Said the deploy wasn't live yet (see Errors:
   that reading was wrong).

5. **Operator:** «can I use it in test mode at least?»

   **Agent:** The app is already in production, so any Google account can
   sign in now; verification only adds the name and logo to the consent
   screen, and basic scopes show no "unverified" warning. But the live site
   has no sign-in button: the Google sign-in code (cdb46ed2c) is only on this
   branch, not in #304. Offered `/preview live vova` to try it on
   `preview.vovazakharov.com`, or localhost.

6. **Operator:** «only from preview., not preview2.?»

   **Agent:** Both preview slots are among the client's five allowed origins;
   `/preview live vova 2` targets `preview2.`. The offer to publish to preview
   stayed unanswered; the session then went cold.

## Intent

Google sign-in for The Cube, on a consent screen showing its name and logo.
Sign-in itself already works for any Google account; what remains is Google's
branding verification, and getting the sign-in code (this branch) onto the
live site. The operator also wants to try sign-in before that lands.

## Decisions

- Everything Google-side is on vzakharov@gmail.com, project
  `vovazakharov-cube`; side-view logo; `legal` content collection for the
  policy; publish before verification; the start menu at `/cube` as the home
  page Google checks; "The Cube", English only. Alternatives and reasons:
  `relay-2.md` § "Decisions".
- **The start menu and the policy's Google section shipped apart from the
  sign-in code**, as #304 from `claude/cube-google-verification`, so
  verification did not wait on the rest of this branch.
- **Wait out the 24 hours** after domain verification rather than re-request
  early: an early request likely fails on "not registered to you" again and
  costs a review round of days.

## Errors and dead ends

- From `relay-2.md`: the `claude/privacy-policy` branch deploy was refused
  (`github-pages` allows only `main`); "Publish app" needs a privacy link;
  auto mode denied the agent's "Verify branding" click.
- **Trailing slash trap.** `https://vovazakharov.com/cube/` and
  `/legal/privacy/` (with the slash) serve a fallback page titled "Vova
  Zakharov", `noindex`, same 20,235 bytes for both — so a `curl` with the slash
  reads the old site even after a deploy. c36c35e1 said the deploy "isn't live
  yet" from exactly that. Check without the slash: `curl -s
https://vovazakharov.com/cube | grep -o '<title>[^<]*</title>'` gives
  "The Cube". Whether Google's checker hits the slashed URL is unchecked; the
  Branding home page is set to `https://vovazakharov.com/cube`.

## State

Checked 2026-12-11 ~10:50 UTC.

- Branch `claude/cube-google-signin`, head 977ad08fe before this file's commit,
  pushed. **No PR on it.** `origin/main` is not merged in (main has #303,
  #304 since); the diff against main is 59 files.
- #304 merged as de76b3f1d at 09:15 UTC Dec 10; its deploy succeeded
  (`deploy-vova` green). Live: `/cube` titled "The Cube", `/legal/privacy`
  carries the Google section and Limited Use.
- Search Console: `vovazakharov.com` verified ~09:14 UTC Dec 10; TXT record
  live. The 24 hours have passed.
- Google Auth Platform: In production, "The Cube", privacy link
  `/legal/privacy`, home page `/cube` (per c36c35e1, not re-checked).
  Branding verification failed earlier; **"I have fixed the issues" not yet
  pressed**.
- The Google sign-in button (cdb46ed2c) is not on `main`; it reaches the live
  site only when this branch merges.
- Plan files: only `docs/plans/cube-payments.paused.md` (an older thread on
  this branch).
- Nothing running besides this session's keepalive.
- Estimate: 0317960e as `relay-2.md` gave it (2.5 h middle developer, 1 h
  middle designer, 1 h middle copywriter); c36c35e1 set by this revive (see
  the cost ledger).

### Watches

(none)

## Pointers

- `relay-2.md` — the Mac session's full summary; `relay-1.md` — the cloud
  session's.
- `google-cloud-setup.md` — client ID, console state, the verification issues.
- `start-menu.md` — the menu brief with the operator's decisions.
- `sites/vova/public/legal/privacy.md` — the policy.
- Dumps: `revive/2026-12-09T15-15-0317960e-1.md` (0317960e turns 1–20, the
  console and logo work; `relay-2.md` stands in for it),
  `revive/2026-12-09T15-15-0317960e-2.md`, `revive/2026-12-10T09-13-c36c35e1.md`.
- Transcripts (local): session ids 0317960e-d484-4f47-9316-c14e04c33ef2 and
  c36c35e1-6bae-46a4-a1ff-ccafdb4cb62f under
  `~/.claude/projects/-Users-vova-Documents-GitHub-vovazakharov-com/`.

## Next step

Wait for the operator. Open from c36c35e1: the offer to put this branch on
preview (`/preview live vova`, or `2` for `preview2.`) to try sign-in. Now due:
press "I have fixed the issues" on the Branding page — through Ardia or by the
operator. Later: a PR for this branch, which needs `origin/main` merged in
(`/sync-branch`).
