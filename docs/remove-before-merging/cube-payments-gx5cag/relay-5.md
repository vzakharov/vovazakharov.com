# Relay 5 — exact prices, the explainer on the branch, Google sign-in weighed

## Standing constraints

- On payment providers whose KYC may ask for proof of residential address:
  «нет и туда где что-то такое могут попросить не идём» (from relay 3).
- «не отнимай у меня право подумать пожалуйста 🙂» — design decisions the
  operator says he will think about are not pushed or decided for him (from
  relay 3).
- The muthur sync offer was made; do not make it again.
- Chat replies in English: «english pls».

## The conversation

1. **Operator:** `/relay take claude/cube-payments-gx5cag`

   **Agent:** Already on the branch. Re-watched the explainer artifact. Reported,
   in Russian, that PR 291 is now CONFLICTING with `main` (left for
   `/finalize`), and listed four pending questions: price rounding, landing the
   explainer, «давай» for polish/PR, archiving session_01DaohkCUK4ggZKuuBSNYj6a.

2. **Operator:** «english pls / 1- latter / 2- yes; exclude / 3 too early / 4
   nvm / what I actually wanted to discuss is login with google. how hard would
   that be to implement (if implemented, we'd ditch the login shenanigans
   concocted in this branch)»

   **Agent:** Did 1 and 2: exact prices (5190c680) and the explainer committed
   beside the relay files with `*.artifact.html` in `.prettierignore` (1c58fd23),
   re-rendered and republished to the same URL. Answered the Google question:
   about a day of client code plus the operator's 20–30 min in Google Cloud
   Console. The ID-token flow needs no server or client secret, but nothing
   verifies the token until the Worker exists. Listed what goes (phrase, key
   file, login link, crypto deps, most of the dialog), what stays (кубики, mark,
   wallet, Buy, badge, mint) and the trade-offs. Asked whether to replace the
   key-file login with Google sign-in on this branch. (verbatim in Last agent
   turn)

## Intent

The browser-only phase of the cube's payments. The operator is now weighing
Google sign-in as a replacement for the branch's whole key-pair identity («we'd
ditch the login shenanigans concocted in this branch»). Polish and the PR
refresh are «too early» while that is open.

## Decisions

- **Prices are exact whole кубики** (`priceOf` = `Math.round(FLOOR_TWO_PRICE /
8 ** (n - 2))`, floored at 5): 156,250 / 19,531 / 2,441. `PRICE_DIGITS` is
  gone.
- **The explainer lives at
  `docs/remove-before-merging/cube-payments-gx5cag/2026-11-18-cube-payments.artifact.html`**,
  so `/finalize`'s sweep removes it at merge; the operator was asked whether it
  should survive the merge, unanswered. `.prettierignore` carries
  `*.artifact.html` with the generator's reason.
- **Google sign-in, as the agent framed it**: Google Identity Services' ID-token
  flow (no client secret) keyed by `sub`; the Worker later verifies the token
  against Google's JWKS and issues its own session. Google is the one provider
  that works with no server; GitHub and most others need a secret held
  server-side, Apple costs $99/yr. Collecting email means a privacy-policy page,
  which the site lacks. Not decided — the operator's call.

## Errors and dead ends

- The last reply cites the price commit garbled, as "1ff… → `caeaae0b` plus a
  new commit on top"; the commit is 5190c680.
- The explainer's first republish was refused for not having viewed the live
  version; the diff it returned was exactly this session's edits, so it was
  republished unchanged.
- The generator renders from commits (`--rev origin/main...HEAD`), so a change
  must be committed before a rerun; the sign-size marker moved from
  `sale.ts:110` to `sale.ts:102` with the price change.

## State

- Branch `claude/cube-payments-gx5cag`, head 1c58fd23 before this park's
  commit, pushed. Draft PR https://github.com/vzakharov/vovazakharov.com/pull/291,
  open, CONFLICTING with `main` at the pickup (not fixed — `/finalize` stages
  it).
- Plan: `docs/plans/cube-payments.paused.md` (describes the key-file identity).
- PR body, squash proposal and QA checklist still describe the four-ways UI.
- Preview slot 1 holds caeaae0b — the old rounded prices.
- No CI, PR subscription or scheduled check-in; keepalive ended by this park.
- Estimate, this session: 0.5 h middle developer — rounding is a one-line rule
  change with its test, and landing a generated page needs only an ignore entry
  and a rerun of its generator; 1 h senior architect — weighing Google sign-in
  against a key-pair identity needs judgement of what a static site can verify
  now and what the coming Worker must trust. Handed on: a Google sign-in
  replacement if approved, and the polish / PR refresh, unbooked.

### Watches

https://claude.ai/artifact/2SWQ9U6AsDDXN73CdjTgW9

## Pointers

- The explainer, source and rerun: the file above; pl-hub's generator is
  fetched with
  `gh api repos/vzakharov/pl-hub/contents/scripts/explainer-diffs.py -H "Accept: application/vnd.github.raw"`
  into `tmp/`, run as
  `python3 -I <script> <page> --rev origin/main...HEAD --pr https://github.com/vzakharov/vovazakharov.com/pull/291/files`.
  Republish to https://claude.ai/artifact/2SWQ9U6AsDDXN73CdjTgW9.
- The identity code a Google switch would replace: `src/cube/features/account/`
  (`identity.ts`, `login-link.ts`, `account.ts`, `stored.ts`),
  `src/cube/pages/cube/ui/account-dialog.tsx`, `key-file.ts`, `use-account.ts`;
  deps `@noble/curves`, `@scure/bip39`.
- `relay-4.md` beside this file for the session before; relay 2 for the Worker
  design.
- Transcript: https://claude.ai/code/session_01DaohkEczG22X9RzMqMdaD8

## Next step

Wait for the operator. Pending from him: whether to replace the key-file login
with Google sign-in on this branch (if yes, he creates the Google Cloud client
ID and the agent sends the authorized origins — vovazakharov.com, both preview
hosts, localhost); whether the explainer should survive the merge. Polish / PR
refresh is «too early». Republish preview slot 1 with the next visible change
(it still shows the rounded prices); rerun the generator and republish the
explainer after any code change.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Doing your answers 1 and 2 first (exact prices, explainer into the repo), then the Google question.

Putting the explainer into the branch now. Reading the rest of the page so I can fix its prices section.

Re-rendering the explainer's code hunks after the price change; one marker moved and needs its line number updated.

Easy to build: about a day of work on the page, plus 20–30 minutes of your own setup in Google Cloud Console. Google is the one big sign-in provider that needs no server, because its sign-in hands the browser a signed token and needs no client secret. On a static site, though, nobody checks that token until the Worker exists. So until then it's a nicer front door to the same browser-only demo, and it pays off once the Worker can verify the token.

**What it takes**
- **You, in Google Cloud Console:** a project, a consent screen and a web client ID. The allowed origins would be vovazakharov.com and both preview hosts, plus localhost. With only basic scopes (name, email, picture) no Google review is needed. Expect Google to ask for a privacy-policy link on the consent screen, and we don't have that page yet.
- **Me, in the code:** load Google's sign-in script and show its button. Google returns a token, and the page reads the account's stable id (`sub`) and name from it. The wallet is then stored under that id instead of the key-derived one, and the badge shows the Google name and picture.
- **Later, in the Worker:** about 30 lines that check the token against Google's published keys and start the Worker's own session.

**What goes and what stays**
- **Goes:** the twelve words, the key file, the login link and its `#login=` handling, and the two crypto dependencies. Most of the account dialog goes too, leaving "Sign in with Google" and "Log out". Part of what you're dropping is also the one decision the explainer flags as irreversible: how the id is derived from the words.
- **Stays:** кубики, the mark, prices, the wallet and its schema check, Buy, the badge and `cube.giveCubes`.

**What you'd be choosing**
- **Gained:** no secret for players to keep. "Lost words = lost rooms" goes away, because Google handles recovery. Players get a login everyone recognises, and the Worker has a simpler job: trust Google's signature instead of checking each player's own.
- **Lost:** nobody plays without a Google account. Rooms are tied to Google, which could lock someone out. Every visit loads one of Google's scripts. And for the first time we'd hold people's emails, which is what the privacy policy is for.
- **Adding more providers later costs more.** GitHub and most others need a server-side step, because they require a client secret. Apple costs $99 a year. So Google would be the only option until the Worker exists.

**Your other answers are done and pushed:**
- **Prices:** exact whole кубики now, so 156,250 / 19,531 / 2,441 (1ff… → `caeaae0b` plus a new commit on top).
- **Explainer:** it's on the branch as `docs/remove-before-merging/cube-payments-gx5cag/2026-11-18-cube-payments.artifact.html`, and prettier now skips `*.artifact.html`. I re-rendered it with the new prices and republished it at the same link. Its folder is cleared out before merge; tell me if it should stay in the repo after the merge.
- **Preview** still shows the old rounded prices. I'll refresh it along with whatever comes next.
- **PR [vzakharov/vovazakharov.com#291](https://github.com/vzakharov/vovazakharov.com/pull/291) conflicts with `main`.** `/finalize` will deal with that, so I've left it.

Should I replace the key-file login with Google sign-in on this branch? If yes, start by creating the client ID in Google Cloud Console; I'll send you the list of allowed origins to paste in.
```
