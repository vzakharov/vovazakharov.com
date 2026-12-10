Covers: 22e790f1-4735-5cf2-9056-a3d96f29727d through 2026-12-09T20:46:56.190Z

# Revive — cube payments (PR #291)

Written from the predecessor's dump in `revive/` beside this file (two parts,
2026-12-09T15-08-22e790f1-1.md and -2.md). That session ran on
`claude/cube-payments-gx5cag`, then `claude/cube-google-signin`, then
`claude/cube-google-verification`; this file lives on #291's branch because the
work continues there.

## Standing constraints

None stated verbatim. Operating facts:

- The ready-for-review API answers 404 from cloud sessions: the operator clicks
  "Ready for review" by hand.
- This cloud session cannot message the operator's Mac session ("the desk", on
  Remote Control); anything for it goes via the operator.

## The conversation

1. `/relay take claude/cube-payments-gx5cag — exact prices and the explainer are pushed; the Google sign-in question is open`
   - "(note it's a different acc, the artifact will need rebuilding)" → explainer
     republished as https://claude.ai/artifact/HA3YHLCKizdQUTiYkEGfMg; asked
     whether to switch to Google sign-in and keep the explainer past merge.
2. "yes to both; let's try and configure google sign using my Mac. … create a
   branch, I'll pull it locally and start an RC session" → branch
   `claude/cube-google-signin` with a Google Cloud setup brief; explainer moved
   to `docs/explainers/`.
3. "we'll also need a worker, right? where does this go? cloudflare? my railway
   won't do I'm guessing?" → Cloudflare Worker + one Durable Object per world
   (serialises purchases); not needed for browser sign-in. Session parked; desk
   pushed the client ID; Google app still in Testing until the Branding page has
   a privacy link.
4. "stay on for now, the desk's working" → built what the desk asked: merged
   main, Google sign-in replacing the key file, the /cube start menu, the policy
   section.
5. "I approve the Porkbun DNS edit" → Search Console TXT record added (record
   609992389). Asked whether /cube should drop noindex.
6. Copy notes on the menu (drop "on an island", About wording, sign-in padding,
   style the Google button, "Privacy policy", footer lower,
   "(c) Vova Zakharov, 2026[–<current year, if higher>]") → all applied; ID-only
   storage; Google's button can't be restyled beyond its presets.
7. "is it possible for about to open a modal instead of an accordeon?" → native
   `<dialog>`.
8. "yeah, fine to remove" (noindex) + "'each floor half the size of the one
   above' is a weird phrasing" → noindex removed, phrase cut.
9. "so there's no way to limit this via scopes? if not, then no need to claim
   this on the page either" → Google's button always asks name/email/picture;
   offered keep-button vs ID-only custom flow.
10. "nah, let's not overthink" → kept Google's button, cut the claim from About.
    Vet green on 75ba9c6fb.
11. "how do you mean? it's on RC" (desk messaging) — unanswered directly.
12. "in either case we need to merge this, and I wonder why this wasn't a /task
    on your part" → ran `/finalize and merge` on #291: two critical review
    findings fixed (policy described a server that doesn't exist; Google's
    script loads for signed-out visitors), squash title rewritten; stood down
    because PR was draft.
13. `/merge` → stood down again: draft, API 404.
14. "do I get it right that there's now no coherent path from sign-in to buying
    etc.?" → login is wired but cubes come only from `cube.giveCubes()` in the
    console and sign-in exists only on the start menu. Proposed a sign-in button
    and a "Get free cubes" button inside the room offer. **Asked: "Should I add
    both buttons to the offer before the merge, or merge as it stands and do them
    next?" — never answered.**
15. "let's separate out a PR that just does the google-related things and merge
    it, then sync the original one with main. we only need the stuff on main to
    be able to verify whatever google needs us to have to verify" → carve-out
    `claude/cube-google-verification`, PR #304: start menu (Play + About only),
    indexable /cube, policy kept to what the live cube stores. Promised: after it
    lands, bring main into #291 and switch About and the policy back to the
    sign-in versions. Offered (unanswered): a one-line game description in the
    start menu's foot.

## Intent

Get the Google OAuth app verified (needs a public home page that says what the
app does and links a privacy policy), then land #291 — кубики, Google sign-in,
start menu with Continue/sign-in — on top of it.

## Decisions

- Google Identity Services button, not a custom ID-only OAuth flow ("let's not
  overthink"); About makes no "not even your name or email" claim.
- The cube keeps only the Google account ID, in browser storage; the account
  window shows it so deletion requests can name it.
- Cloudflare Worker + Durable Object for the future server, not Railway.
- About is a native `<dialog>`; no click-outside close (a11y lint).
- /cube is indexable; not in the sitemap (question open).
- The explainer stays in `docs/explainers/` past merge.
- **кубики** — the in-game currency (cubes); `cube.giveCubes()` is the demo
  mint.

## Errors and dead ends

- Messages to the desk session never went through from the cloud.
- `ready_for_review` via `gh api …/ccr/ready_for_review` → 404 every time.
- The sign-in work went in without a `/task` route; the operator asked why it
  wasn't one. The #304 carve-out took the no-plan route and said so.

## State

- #304 merged as de76b3f1d on main (2026-12-09/10).
- #291 (`claude/cube-payments-gx5cag`, head 37bed3319) is open, no longer
  draft, `mergeable_state: dirty`. Merging main conflicts in
  `sites/vova/public/legal/privacy.md`,
  `src/cube/pages/cube/config/messages/en.json`, and add/add in
  `src/cube/pages/cube/ui/{cube-start.tsx,start-menu.tsx,start-menu.module.scss}`.
- Its attestation predates #304; any merge of main means re-running
  `/finalize`.
- Google console: Search Console TXT record in place (Verify was the operator's
  to press); Branding home page still to set to https://vovazakharov.com/cube,
  then "I have fixed the issues" (~24 h after domain verification).

## Pointers

- Predecessor transcript: session id 22e790f1-4735-5cf2-9056-a3d96f29727d,
  dumps in `revive/`; web session
  https://claude.ai/code/session_01WLCYzxoU8wRyeNfUxmnCBa.
- PRs: https://github.com/vzakharov/vovazakharov.com/pull/291,
  https://github.com/vzakharov/vovazakharov.com/pull/304.
- Explainer: `docs/explainers/` on #291's branch.

## Next step

The operator's latest: "#304 is on main, we can continue with #291. what are our
next steps?" — the sync of main into #291 (`/sync-branch`), resolving the five
conflicts toward #291's sign-in versions, was already asked for in turn 15.
Then the open questions: the two offer buttons (turn 14), the sitemap, the
review's optional finding (a URL with a position or a reload skips the start
menu), and the start-menu description line.
