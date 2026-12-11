Covers: 22e790f1-4735-5cf2-9056-a3d96f29727d through 2026-12-11T02:00:29.457Z
Covers: 0001d074-c487-4552-971c-a25ff115cdca through 2026-12-10T10:58:45.791Z

# Revive — cube payments (PR #291)

Written from the predecessor's dump in `revive/` beside this file (two parts,
2026-12-09T15-08-22e790f1-1.md and -2.md). That session ran on
`claude/cube-payments-gx5cag`, then `claude/cube-google-signin`, then
`claude/cube-google-verification`; this file lives on #291's branch because the
work continues there.

## Standing constraints

- "can I please be the one to decide on that? :)" — the operator, not the
  agent, decides what the agent may click through on their accounts (sign-ups,
  captchas); account setup goes through the desk session, as Google Cloud did.
- "nah, nah, no 'as its own PR'. cue elephant" — the server work stays inside
  #291.

Operating facts:

- The ready-for-review API route answers 404 from cloud sessions;
  `gh pr ready` / `gh pr ready --undo` work.
- The operator approved the card letting this session message sessions on
  their computer ("the desk", Remote Control); earlier attempts never got
  through.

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
16. (revive 0001d074) "let's merge main; then let's figure out how and where
    we'll keep the roster of buyings" → main merged (resolution 09b5b7ff4,
    duplicate URL check removed a03729db9; dump splitter fixed to cut by lines
    too, 80ed77b40; vet green). Purchases: one Durable Object as the live
    record, nightly snapshot to a public data branch; asked whether the public
    copy shows random player IDs or Google IDs.
17. Parts 3–7 of 22e790f1's dump (2026-12-09 → 12-10, not re-read here) hold
    the long design talk that turned into the plan's account design — read them
    only for a question the plan doesn't answer.
18. Turns 51–54: no "characters" and no quota → signing dropped; alts stopped
    by one record per Google account,
    `A = HMAC(S, "acct" ‖ Google ID) → { SHA-256(P), banned? }`; a different P
    is refused; "Delete my data" retires the hash; a ban survives deletion
    (GDPR Art. 17(1)(c)/21, Recital 47); the HMAC'd key keeps raw Google IDs out
    of storage.
19. "let's plan this" → plan as draft PR #305 → "nah, no 'as its own PR'. cue
    elephant" → plan moved into #291 as an elephant (bites: accounts on a
    Worker → wallets in the world → public ledger → Polar); #305 closed;
    workers.dev address; one Durable Object per account (operator deferred to
    the agent). #291 un-finalized: attestation revoked, back to draft
    (`gh pr ready --undo` works where the API 404s).
20. Cloudflare sign-up: the operator decides what the agent may click through
    ("can I please be the one to decide on that? :)") — it goes through the
    desk session, which wasn't started yet; not needed until the Worker must
    actually run.
21. "yep let's go" → first bite built (a54b9cfc1 Worker core, e7c9c7124 deploy
    wiring, 342883f70 browser sign-in via Worker + Drive), polished
    (aeccfb0ae, bcc18833e, `/five-percent` review 6291128269), plan paused
    (fe0eb8689). Reported setup list for the operator and four review items
    (one-click sign-in popup — keep two clicks; deploy Worker only when its
    files change — recommended; issuer list duplicated — leave; Worker deploy
    steps duplicated across workflows — leave). Next bite: wallets in the world.

## Intent

Land #291 as an elephant: кубики, Google sign-in, start menu, then the cube's
server in bites — accounts on a Cloudflare Worker (done), wallets in the world,
the public ledger, paying with Polar.

## Decisions

- Google Identity Services button, not a custom ID-only OAuth flow ("let's not
  overthink"); About makes no "not even your name or email" claim.
- Identity: the browser makes a random key P, kept in a hidden Drive appdata
  folder; the Worker's public ID is HMAC(S, "id" ‖ Google ID ‖ P), so deleting
  P from Drive crypto-shreds the link. Two clicks (Google button, then "Connect
  Google Drive") because GIS's callback isn't a user gesture for the popup.
- Cloudflare Worker at a workers.dev address, one Durable Object per account,
  not Railway. Secrets `CUBE_SECRET` (keep offline copy) and
  `CUBE_PREVIEW_SECRET`; vars `CUBE_SERVER_URL`, `CUBE_SERVER_PREVIEW_URL`.
- `workers/*/` counts as a router for the MASD checkers, like a site's `app/`.
- One PR (#291), eaten a bite per session with a review pause after each.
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

- #304 merged on main; main merged into #291 (vet green on 80ed77b40).
- #291 head 7d5b13dc7, draft, `mergeable_state: clean`, attestation revoked.
  Plan `docs/plans/cube-payments.paused.md`, first bite (accounts) eaten.
- The operator posted a review on #291 at 2026-12-11T10:14 (id 6296346388, on
  7d5b13dc7), after the predecessor went cold — unhandled.
- Operator setup still owed before merge (every vova deploy stops at the Worker
  step until then): Cloudflare account + `CLOUDFLARE_API_TOKEN`/
  `CLOUDFLARE_ACCOUNT_ID`, the cube secrets and vars above, Drive API +
  `drive.appdata` on the consent screen. Via the desk session.
- Google console: Branding home page → https://vovazakharov.com/cube, then "I
  have fixed the issues".

## Pointers

- Predecessor transcript: session id 22e790f1-4735-5cf2-9056-a3d96f29727d,
  dumps in `revive/`; web session
  https://claude.ai/code/session_01WLCYzxoU8wRyeNfUxmnCBa.
- PRs: https://github.com/vzakharov/vovazakharov.com/pull/291,
  https://github.com/vzakharov/vovazakharov.com/pull/304.
- Explainer: `docs/explainers/` on #291's branch.

## Next step

Handle the operator's review 6296346388 on #291 (`/handle code review`). Then
the next bite, wallets in the world. Still unanswered from earlier: the two
offer buttons (turn 14), the sitemap, a URL with a position skipping the start
menu, the start-menu description line, and the four review items in turn 21.
