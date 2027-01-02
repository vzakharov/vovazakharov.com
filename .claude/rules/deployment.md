---
description: How a merge to main publishes each site — the two doors the sites leave by, the preview door beside them, the subject gate, the hand-run, the PDF print and DNS
paths:
  - .github/workflows/**
  - .github/actions/**
  - scripts/publish-site.sh
  - sites/*/public/CNAME
---

# Deployment

**The sites leave by two different doors, because a repository gets one Pages
site.** `vovazakharov.com` holds this repository's own, deployed from
`sites/vova/out` by `actions/deploy-pages`. Every other site is built here and
force-pushed by `scripts/publish-site.sh <site>` to the `gh-pages` branch of a
receiving repository — `vzakharov/latestageagentic.com`,
`vzakharov/agentic.bible`, `vzakharov/basilisk.fyi`,
`vzakharov/mayawonders.com`, `vzakharov/unsquatted.com` — which holds no source
and runs no workflow: its Pages is set to deploy from a branch, so the push _is_
the deploy. That push needs a credential `GITHUB_TOKEN` cannot give — a deploy
key per receiver, whose contract the script's own header carries. The workflow
maps each receiver's secret into the one fixed variable the script reads, so a
new site is a `case` arm and a matrix entry, never a change to how the key is
handled.

**The workflow's `gate` job enforces the subject rule CLAUDE.md § "Deployment"
states.** Its `publishing` variable is the one place the set of publishing types
is stated, beside the reason each type is in it. The gate reads the pushed
commits' subject lines and skips the build for every other type in CLAUDE.md §
"Git conventions", so a merge of one lands on `main` without spending a deploy.
Four things follow:

- **A merge carrying no publishing type that does change the built site is
  deployed by hand** — run the workflow from the Actions tab
  (`workflow_dispatch` bypasses the gate). A `chore:` dependency bump that
  alters output is the usual case. A manual run has no subject to read a scope
  off, so it takes a **site** field instead — `all`, or a list of site ids,
  defaulting to `all`; naming one is what lets an unmerged branch publish that
  site alone, and an id the field does not know fails the run rather than
  falling through to every site.
- **A push that changes `src/board` or a `src/*-board` app publishes vova
  whatever its subject**, since `vovazakharov.com/cube/board` and
  `/island/board` serve the boards as `main` has them.
- **Otherwise the gate matches subjects only**, in either scoped or breaking
  form (`feat(cv):`, `fix!:`), and deploys when _any_ commit in the push
  qualifies — so a `feat:` never gets stranded behind a `docs:` commit pushed
  alongside it.
- **A scope that names no site publishes every site**, as an unscoped subject
  does: a change to the shared `src/` may reach every site, so that is the safe
  default, and naming a site is the narrowing —
  `.claude/skills/squash-message/SKILL.md` says when a shared change may take
  one.

**A third door, `.github/workflows/preview.yml`, never reaches production.**
Dispatched by hand for one site from any ref, it publishes through
`scripts/publish-site.sh <site> --preview` to one of three slots —
`vzakharov/preview.vovazakharov.com` (slot 1, the default),
`vzakharov/preview2.vovazakharov.com` (slot 2) or
`vzakharov/preview3.vovazakharov.com` (slot 3), each serving whichever site came
to it last — in a concurrency group per slot, apart from `pages`. A vova preview
deploys the slot's own cube Worker too, an environment in
`backends/cube/wrangler.jsonc`, whose world no other slot touches.
`.claude/skills/preview/SKILL.md` § "Published, for someone else to look at"
carries how it is used. Майя has a slot of her own,
`vzakharov/preview.mayawonders.com`, which `.github/workflows/maya-preview.yml`
republishes from a `claude/maya-*` branch when `.claude/hooks/maya-preview.sh`
dispatches it, at the end of a turn that pushed a change the site serves.

**On an unmerged branch, an operator's "deploy" — «задеплой», «давай задеплоим»
— means this door.** A branch dispatch of `deploy.yml` reaches production, so it
takes an ask that names production or a live domain, or a `/stand-up-site` run,
whose Step 3 publish to the new domain is what "deploy" means there. A deploy
misread as a preview costs a rerun, one misread as production ships unmerged
work.

**Each lane prints that site's page PDFs into its export before publishing**,
through the `.github/actions/render-pdfs` composite action they all call. A
page's `.pdf` link is derived from its route and emitted whether or not the file
exists, so the file has to be there by the time the export is served — and
nothing in the repository carries it, the PDFs being build artifacts
(`.claude/rules/content.md` carries the contract). A failed print fails its
lane, which leaves the previous deploy served rather than a link that 404s.

**vova's production lane goes on serving the `_next/static/` files of its
earlier builds for a while**, since a page left open asks for some of its
scripts late. `scripts/keep-scripts.ts` carries them from one deploy to the next
in the Actions cache; losing the cache loses only those.

**vova's production lane builds /cube from the repository's copy of its world's
ledger**, the branch `ledger`, which `.github/actions/bake-cube-ledger` fetches
before the build. A copy that is gone or does not read fails the lane rather
than showing every sold room for sale. `.github/workflows/cube-ledger.yml`
writes the copy at night and publishes nothing, so a purchase reaches the pages
themselves at the next deploy; `scripts/cube-ledger.sh` carries the contract.

**Each custom domain's DNS lives outside the repository**, and without it the
site is dark whatever CI reports. Its records are at the host its nameservers
name, which is not always Porkbun, where the domains are registered;
`.claude/skills/stand-up-site/SKILL.md` § "Step 2" says how to tell, and what
writing them from here takes at each host. `scripts/publish-site.sh` and each
site's own `CNAME` stay the whole of what this repository can say about where it
is served.
