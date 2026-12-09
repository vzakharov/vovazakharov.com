# Relay 1 — Google sign-in approved, a setup branch for the Mac

## Standing constraints

Carried from `docs/remove-before-merging/cube-payments-gx5cag/relay-5.md`:

- No payment provider whose KYC may ask for proof of residential address.
- «не отнимай у меня право подумать пожалуйста 🙂» — design decisions the
  operator says he will think about are not pushed or decided for him.
- The muthur sync offer was made; do not make it again.
- Chat replies in English.

## The conversation

1. **Operator:** `/relay take claude/cube-payments-gx5cag — exact prices and the explainer are pushed; the Google sign-in question is open`,
   then mid-turn: «note it's a different acc, the artifact will need
   rebuilding».

   **Agent:** Attached to `claude/cube-payments-gx5cag` (the auto-branch never
   reached origin). Published the committed explainer as a new artifact under
   this account, adding only a `claude:search` meta in a `tmp/` copy:
   https://claude.ai/artifact/HA3YHLCKizdQUTiYkEGfMg. Reported PR 291
   CONFLICTING with `main` (left for `/finalize`), the preview still on the old
   rounded prices, and asked the two pending questions: replace the key-file
   login with Google sign-in, and keep the explainer past the merge.

2. **Operator:** «yes to both; let's try and configure google sign using my
   Mac. create a branch, I'll pull it locally and start an RC session», then
   mid-turn: «we'll also need a worker, right? where does this go? cloudflare?
   my railway won't do I'm guessing?»

   **Agent:** Moved the explainer to `docs/explainers/` on cube-payments
   (ada95780). Branched `claude/cube-google-signin` off it and pushed
   `google-cloud-setup.md`, a brief for the Console steps. Answered the Worker
   question: Cloudflare, per relay 2's design. Said it would attach this
   session to the Mac folder once Remote Control serves it, and that the
   sign-in code is not started yet. (verbatim in Last agent turn)

## Intent

Replace the cube's key-file identity (twelve words, key file, login link) with
Google Identity Services sign-in, the ID-token flow keyed by `sub`. The
operator does the Google Cloud Console part on his Mac, and this session
expected to drive it there through Remote Control.

## Decisions

- **Google sign-in replaces the key-file login.** It is built on
  `claude/cube-google-signin`, so the operator's local checkout can test it on
  localhost once the client ID lands. The code is not started.
- **The explainer survives the merge** at
  `docs/explainers/2026-11-18-cube-payments.artifact.html`.
- **The Worker runs on Cloudflare**: one Worker plus one Durable Object per
  world, as relay 2 settled. Railway was weighed and rejected in the answer: an
  always-on container billed by the hour, plus its own database and locking
  against racing purchases, where a Durable Object runs one request at a time.
  The Worker is not needed for sign-in itself, only to verify the token later.
- **Client settings** (in the brief): External audience published to
  production, scopes `openid email profile` only, no logo, no privacy link yet,
  a Web client with five JavaScript origins (vovazakharov.com, both preview
  hosts, `http://localhost`, `http://localhost:3000`) and no redirect URIs. The
  client secret is never recorded.

## Errors and dead ends

- The old explainer artifact (2SWQ9U6AsDDXN73CdjTgW9) belongs to another
  account, so it can be neither republished nor watched from here.
- The brief said Google publishes a basic-scope app without a privacy-policy
  link. It does not: the console keeps "Publish app" disabled until Branding
  has one.

## State

- Branch `claude/cube-google-signin`, off `claude/cube-payments-gx5cag` at
  ada95780, pushed, no PR. The brief is
  `docs/remove-before-merging/cube-google-signin/google-cloud-setup.md`.
- **The Console part is done**, by the operator's local session (9402aa3a,
  merged in during this park): project `vovazakharov-cube`, client ID
  `18246550828-o6nqegsrcase97uu6v1hmcb24ogim57n.apps.googleusercontent.com`,
  five origins, no redirect URIs. The app is **still in Testing**: only test
  users listed under Audience can sign in until a privacy-policy page exists
  and its link is on the Branding page. Cloudflare: not recorded as done.
- `claude/cube-payments-gx5cag` carries draft PR
  https://github.com/vzakharov/vovazakharov.com/pull/291, CONFLICTING with
  `main` (left for `/finalize`). Its PR body, squash proposal and QA checklist
  still describe the key-file UI.
- Preview slot 1 still shows the old rounded prices.
- No CI, PR subscription or scheduled check-in. The keepalive's last wake ran
  this park.
- Estimate, this session: 0.25 h junior developer for the republish and the
  explainer move; 0.5 h senior architect for the client settings and the Worker
  host. Handed on, unbooked: the Console setup and the sign-in code.

### Watches

https://claude.ai/artifact/HA3YHLCKizdQUTiYkEGfMg

## Pointers

- The brief: `docs/remove-before-merging/cube-google-signin/google-cloud-setup.md`
  — its Result section is where the client ID comes back.
- The identity code the switch replaces: `src/cube/features/account/model/`
  (`identity.ts`, `login-link.ts`, `account.ts`, `stored.ts`, `wallet.ts`),
  `src/cube/pages/cube/ui/account-dialog.tsx`, `key-file.ts`, `use-account.ts`;
  deps `@noble/curves`, `@scure/bip39`.
- What goes and what stays under Google sign-in:
  `docs/remove-before-merging/cube-payments-gx5cag/relay-5.md` § "Last agent
  turn". The Worker design: relay 2 there.
- The explainer's generator and rerun recipe: relay 5 there, § "Pointers"; its
  source now lives in `docs/explainers/`.
- Transcript: https://claude.ai/code/session_01WLCYzxoU8wRyeNfUxmnCBa

## Next step

Wait for the operator. The client ID is in, so what is left is the Google
sign-in code on this branch, replacing the key-file login, then folding the
branch back into `claude/cube-payments-gx5cag` for PR 291. Raise with him, without
deciding it for him: publishing the Google app needs a privacy-policy page on
the site, since collecting the email is what that page is for.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

````text
Explainer moved to `docs/explainers/` and pushed; now writing the Google setup brief on the new branch `claude/cube-google-signin`.

The branch is ready: `claude/cube-google-signin`, which starts from the cube-payments head. Pull it on your Mac:

```bash
git fetch origin claude/cube-google-signin
```

```bash
git checkout claude/cube-google-signin
```

It holds `docs/remove-before-merging/cube-google-signin/google-cloud-setup.md`, a step-by-step for the Google Cloud Console part:
- the project
- the consent screen, with no logo and no privacy link for now
- publishing it to production
- the scopes, basic ones only
- the Web client with its five allowed origins, the two localhost forms included

The only thing that comes back is the client ID. It's public, so it gets committed into that file. The client secret is never written down, because this sign-in never uses it.

**On the Worker:** yes, it goes on Cloudflare, as we settled in relay 2: one Worker plus one Durable Object per world. Railway could run it, but it would be a server that's always on and billed by the hour. It would also need its own database and some way to stop two purchases from racing each other. A Durable Object does that last part for free, because it handles one request at a time. You won't need the Worker for sign-in to work in the browser, only to check the token later on. The brief has an optional last step: make a Cloudflare account and run `wrangler login` on the Mac while you're there. No Worker code exists yet.

**Your other "yes" is done:** the explainer now lives in `docs/explainers/` on the cube-payments branch, so it survives the merge.

Once Remote Control is serving that folder, tell me. I'll attach this session to it and go through the Console steps on your Mac, unless your local session is doing them itself. I haven't started the sign-in code yet, so the two of us don't end up writing it at the same time.
````
