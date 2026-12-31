# Relay 1 — per-PR previews on Cloudflare, and Terraform

## Standing constraints

None were stated in this session.

## The conversation

1. **Vova**, verbatim:

   > 2 devops questions:
   >
   > can we do smth on cloudflare like railway has with pr deployments? any pr
   > can get its own url we can test on. we can start with its launched manually
   > by agents; at some point later, depending on how it goes (and how much it
   > costs), we might want to turn it auto-on.
   >
   > second one is: given that we have now quite a bit of infra over github and
   > cloudflare ("quite a bit" compared to my usual setup, which is "static
   > pages on github"), does it make sense to terraform it?

   **Agent**: yes to per-PR previews, through Cloudflare's Worker Previews,
   dispatched by agents first; no to Terraform for now, shrinking the infra
   being the better move. Named what previews will not do, the likely cost, and
   one stale doc. Put no question to Vova. (verbatim in
   The first answer)

   The keepalive's last wake then parked the session.

2. **Vova**, verbatim:

   > Ok let’s just fix the docs for now

   **Agent**: took it as the stale DNS docs and nothing else, fixed them without
   a plan, and opened a draft PR. Said that `/preview` is stale as well (it
   claims "no database and no external calls", and its description lists two
   slots of the three) and was left alone, being outside the ask. A second
   reply, once the last review pass reported, relayed its two optional
   suggestions as Vova's to answer (verbatim in Last agent turn).

No message from Vova has followed. The keepalive's last wake parked the session
again.

## Intent

A URL per PR to test on, launched by hand by agents at first and automatic later
if the experience and the cost allow; and an opinion on whether the GitHub and
Cloudflare setup now deserves Terraform. Both were asked as questions, and the
one change ordered from the answer is the docs fix: "for now" leaves the
previews open, neither ordered nor turned down.

## Decisions

The last is built; the rest are recommendations Vova has not taken up.

- **Worker Previews (`wrangler preview`) over the alternatives.** Aliased
  Version URLs are not generated for a Worker that implements a Durable Object,
  which the cube's does, and they run on production resources. Cloudflare Pages
  would serve the static files per branch, but the cube would still need a
  Worker per PR beside it. A Preview gives each PR its own Durable Object
  namespaces, deleted with it.
- **One Worker serving a vova preview's files and its API together**, so the
  page and the API share an address. `ORIGINS` in
  `src/cube-backend/app/api/answer.ts` lists five fixed origins and is checked
  for POSTs and, through `socketRefusal`, for the socket, so a Worker has to
  accept its own origin too. The backend address baked into the page
  (`NEXT_PUBLIC_CUBE_BACKEND`) is known before the build, being made from the PR
  number. The other five sites need files only.
- **`preview.yml` takes a PR number where it takes a slot now**, and a workflow
  on the PR's closing deletes the preview.
- **`workers.dev` addresses to start with, over a custom domain**: Cloudflare
  adds `X-Robots-Tag: noindex` there by itself.
- **One slot stays for testing Google sign-in**, since Google accepts only exact
  registered redirect addresses; the alternative, one registered page that
  passes the answer on to the PR's address, can come later.
- **Automatic previews, when they come, only for PRs that change a site**: 38
  PRs were open, and each push would cost a 5-minute build beside vet's runners.
- **No Terraform.** All six Workers come from three `wrangler.jsonc` files (the
  first answer below counted five in two, before `backends/rental/`), and
  Terraform would be a second owner of them. What is outside code (DNS, nine
  receiving repositories with their deploy keys) rarely changes, and the state
  file would hold secrets while this repository is public. Revisit when a second
  person manages the infra, or with several databases, buckets or access rules
  on Cloudflare.
- **The docs send an agent to the nameservers, not to a list of which domain is
  where**: a list is what went stale. The registrar and the DNS host differ for
  `vovazakharov.com` alone today, Porkbun and Cloudflare.

**Slot** means one of the three shared preview hosts `preview.yml` publishes to;
**receiver**, a repository that holds nothing but one built site.

## Errors and dead ends

- The Cloudflare token cannot read DNS records or the account's subscription, so
  which plan the account is on, and what the zone holds, are unknown.
- The six branches seen in `preview.yml`'s last 30 runs were counted without
  reading which site or slot each one used.
- Whether a Preview's Durable Object classes count toward the account's limit
  (100 on Free, 500 on Paid) is not in the docs. The account holds nine, and a
  vova preview would add two.

## State

- Branch `claude/pr-previews-terraform-eu35bb`, renamed from
  `claude/inspiring-ptolemy-eu35bb` before its first commit, on top of `main` at
  bffda8cde. No plan file.
- https://github.com/vzakharov/vovazakharov.com/pull/372, a draft holding the
  docs fix, polished, its squash proposal posted. Not vetted: that is
  `/finalize`'s.
- Two `/five-percent` suggestions on it, both optional, unanswered, and Vova's
  to answer: give the session's Cloudflare token DNS edit rights on
  `vovazakharov.com` (`#discussion_r5103954089`), and open an issue for the
  per-PR previews before the merge, since `/finalize` sweeps this file, the one
  place their research is written down (`#discussion_r5103954099`).
- No PR subscription, no scheduled check-in, no artifact published or watched.
- The session's estimate is 3 h senior architect for the answer and 1 h middle
  developer for the docs; none of building the previews is in it.

## Pointers

- `.github/workflows/preview.yml`, `.github/workflows/maya-preview.yml` — the
  slots as they work today.
- `backends/cube/wrangler.jsonc` — an environment per slot; a `previews` block
  would have to repeat the Durable Object bindings, which are not inherited.
- `src/cube-backend/app/api/answer.ts`,
  `src/backend/shared/http/socket-refusal.ts` — the origin checks.
- `src/cube/features/account/model/google.ts` — sign-in, its redirect address
  built from the page's own origin.
- `.claude/skills/stand-up-site/SKILL.md` § "Step 2" — where DNS records go,
  and how to tell; `.claude/rules/deployment.md` points at it.
- Cloudflare's docs, as Markdown:
  `curl -sL https://developers.cloudflare.com/workers/previews/index.md`, and
  `configuration/`, `resources/`, `custom-domains/`, `examples/` beside it. The
  last holds a GitHub Actions workflow with the cleanup job.
- Facts from those docs that shape the work: `wrangler preview` is in open beta
  and needs Wrangler 4.135.0, the repository having 4.173.1; `assets` is a
  top-level setting only; Free allows 100 previews per Worker, the oldest
  deleted past that; static files are free, capped at 25 MiB each
  (`sites/vova/public/music/assets/horowo.mp4` is 24.0), and ignore `Range`
  requests, which Safari may need to play video.
- What is live on Cloudflare: Workers `cube-backend`, its three previews,
  `island-flights` and `gpu-runs`, one zone, no Pages project, no R2. Re-read with
  `curl -s https://api.cloudflare.com/client/v4/accounts/<id>/workers/scripts`,
  `<id>` being what `…/client/v4/accounts` answers; the session's proxy
  authenticates both. The id is a GitHub secret here, so it stays out of files.
- This session's transcript:
  https://claude.ai/code/session_01WLCYzzDbVVowyLXVvm6gjk

## Next step

Wait for the operator: the draft PR and its two suggestions are theirs to
answer. Answers on the PR are worked by `/handle`, and `/finalize` lands it, the
previews' research going with this file unless an issue holds it by then. If Vova asks for the previews to be built, that is a change of its own and
goes to `/task`, with "launched manually by agents" as its scope.

## The first answer

The agent's turn answering message 1, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Rung 2: two questions and no change asked for, so I'll read what infra we have and answer.

The account is Vova's own: its ID prefix matches the `vzakharov-c7b` subdomain in the repo. Next, what's live there, and the current docs.

Cloudflare shipped this in September: Worker Previews, with a separate Durable Object world for each preview. I'll read the details, since what it doesn't do matters most here.

Hi Vova! Yes to previews, no to Terraform (for now).

## 1. A URL per PR

Cloudflare shipped this in September as [Worker Previews](https://developers.cloudflare.com/changelog/post/2026-09-22-worker-previews/). It's still marked open beta, but the Wrangler we have pinned already includes it.

Each PR would get a fixed address like `pr-357-vova.vzakharov-c7b.workers.dev`. It would also get **its own cube world**, created with the preview and deleted with it. Today three slots share the work: in the last three days, six branches took turns in them, each inheriting whatever world the last one left.

**How it would work:** an agent runs the same `preview.yml`, giving it a PR number instead of a slot. One Worker serves both the site and the cube's API, and closing the PR deletes the preview. The API needs a small change to accept its own address, because it only trusts five fixed ones now.

**Cost:** probably $0.
- **Free parts:** static files are [free and unlimited](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), and so are GitHub runners, since the repo is public.
- **The catch:** on Cloudflare's free plan, previews share 100,000 Worker requests a day with the live cube. The paid plan is $5 a month and removes that cap. Our token can't see which plan you're on.

**What it won't do:**
- **Google sign-in fails on PR addresses.** Google only accepts exact, pre-registered ones. I'd keep one slot for testing sign-in and purchases; a small redirect page could fix it later.
- **Safari may not play the music videos**, because Cloudflare's static hosting ignores partial-file requests. A few lines in the Worker fix that.
- **Files are capped at 25 MiB**, and `horowo.mp4` is already 24.
- **It won't be faster.** A preview takes about 5 minutes, and 3.5 of those are our own build.

**Before making it automatic:** you have 38 open PRs, and every push would start a 5-minute build that competes with vet for runners. I'd limit it to PRs that change a site.

## 2. Terraform

The part Terraform is best at is already in code: all five Workers are deployed from two `wrangler.jsonc` files. Terraform would become a second owner of the same things, and two owners of one Worker is how wizards' duels start.

| Not in code | Would Terraform help? |
|---|---|
| DNS: `vovazakharov.com` on Cloudflare, the other five on Porkbun | Yes, but it rarely changes |
| 9 repos that only receive built sites, each with a deploy key | Yes, but each is set up once, and `/stand-up-site` covers new sites |
| Google sign-in client | No, as far as I know there's no API for it |

Terraform also keeps a state file, which by default holds secrets in plain text. This repo is public, so we'd need private storage for it: more infra to look after our infra.

**Having less infra is the better move.** PR previews could retire three of those nine repos and their keys: slots 2 and 3, and Майя's preview. For DNS, a committed export of the records would cover the "what was in there?" disaster.

I'd reconsider if a second person starts managing this, or once we have several databases, buckets or access rules on Cloudflare.

**One stale doc:** `deployment.md` and `/stand-up-site` send agents to Porkbun for DNS, but `vovazakharov.com` now runs on Cloudflare's nameservers. An agent following them for that domain would edit records nobody reads.
```

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The review pass left two optional suggestions on the PR, both yours to answer:

1. [Give our Cloudflare token permission to edit DNS](https://github.com/vzakharov/vovazakharov.com/pull/372#discussion_r5103954089), so agents can write those records themselves.
2. [Open an issue for the PR previews before merging](https://github.com/vzakharov/vovazakharov.com/pull/372#discussion_r5103954099), because `/finalize` deletes the only file holding that research.
```
