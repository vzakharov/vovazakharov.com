# PR #337: chore: end the hangs in the CV print, and print it only when it changed

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/337
- **Author:** @vzakharov (human)
- **Base ← Head:** main ← claude/cv-print-leftovers-tshfse
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-26T08:20:54Z
- **Updated:** 2026-12-26T19:09:15Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 2

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T01** `src/blog/scripts/lib/print-job.ts`:94 — unresolved — last: @vzakharov (human) 2026-12-26T19:05:36Z — "yeah that makes sense" → [↓](#t01)
- **T02** `docs/remove-before-merging/cv-print-leftovers-tshfse/squash-message.md`:1 — unresolved — last: @vzakharov (human) 2026-12-26T19:07:58Z — "in the session: > Your matrix idea: splitting the four CVs a…" → [↓](#t02)

---

## Body

## Summary

The three optional proposals left over from https://github.com/vzakharov/vovazakharov.com/pull/320, plus the real cause of the hang that PR was after.

- **The CV print no longer hangs.** #320 blamed the analytics tracker and blocked it, but 3 of the 28 vet runs since then still had a hung print. Nobody noticed, because the second try passed. The cause is Chromium's `--virtual-time-budget`: before printing, Chromium waits for that budget to run out, and with a cold disk cache the wait sometimes never ends. On GitHub's runners, 17 of 1440 prints hung with the flag and 0 of 1440 without it, so the flag is gone. All 41 pages that vova, bible and basilisk print come out the same without it, even with every image and font served 1.5 s late.
- **Vet now says when a print needed its second try.** `run-parallel.sh` passes on a `::warning` line from a check that passed, GitHub keeps it on the run, and a bare `vet.sh` prints it before the verdict. Deploys carry the same warning.
- **Vet prints the CV only if the last vova deploy didn't already print the same one.** Vet restores that deploy's PDFs and counts their pages. The code that runs the print now counts as a source of every PDF, so each site reprints its PDFs once on its next deploy.
- **An image from another host fails the build**, naming the document and the URL. Before, it printed as a broken icon in a PDF that shipped anyway.

**Until the next vova deploy, vet still prints the CV every time**, because this branch changes what the print is made from and a `chore:` merge deploys nothing. That takes a couple of seconds.

## QA Checklist

- [x] `hang-rate` — print the CV from a cold cache on 12 runners, half of them with the budget: 17 of 1440 hung with it, 0 of 1440 without
- [x] `same-pdfs` — print all 41 pages with and without the budget, then again with images and fonts served 1.5 s late: no page differs
- [x] `skip-on-github` — print and save the PDFs as a deploy does, then restore them on a second runner: 0 of 4 CVs printed, pages still counted
- [x] `page-ceiling` — put a 24-page PDF in place of a CV: the check fails, naming the page, without printing
- [x] `warning-heard` — raise a warning from a passing check on a runner and read it back with vet's own query: it comes through
- [x] `offsite-image` — add an image from another host to a Bible article and run `pnpm build bible`: the build fails, naming the file and the URL
- [ ] `full-vet` — run `/finalize`: vet is green, and its `built` job restores the last deploy's PDFs before the CV check

| Item | Automatable | Covered? | Notes |
| ---- | ----------- | -------- | ----- |
| `hang-rate` | manual-only | — | One print in a hundred, on GitHub's runners only: too rare for a test |
| `same-pdfs` | manual-only | — | Needs every site's export and two full print runs; done once here |
| `skip-on-github` | manual-only | — | Needs a deploy's cache; `render-manifest` decides the skip |
| `page-ceiling` | e2e | ✅ | The CV check itself, on every vet run |
| `warning-heard` | manual-only | — | Needs a finished run on GitHub to read back |
| `offsite-image` | unit | ✅ | `collections.test.ts` covers `namesHost`; the throw itself was checked by a build |
| `full-vet` | e2e | ✅ | `/finalize` runs it |

https://claude.ai/code/session_01DaohkE1ZYMkbftVnffLMXo

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-26T08:21:07Z — "Proposed squash body: ``` Vet's CV print still hung now and…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-26T08:21:07Z

[https://github.com/vzakharov/vovazakharov.com/pull/337#issuecomment-8088541444](https://github.com/vzakharov/vovazakharov.com/pull/337#issuecomment-8088541444)

Proposed squash body:

```
Vet's CV print still hung now and then after #320, which had blamed the
analytics tracker: 3 of the 28 vet runs since had a hung print, and none
said so, because the second try passed. The cause is Chromium's
`--virtual-time-budget`, whose wait before printing sometimes never
ends when the disk cache is cold. On GitHub's runners 17 of 1440 prints
hung with it and none of 1440 without it, so the PDFs now print without
it. Every page the three printing sites print comes out the same,
images that arrive late included.

A print that does need its second try is now heard: vet repeats, before
its verdict, any warning a passing check raises, and a deploy carries
the same warning on its run.

Vet also prints the CV only when the last vova deploy did not print the
same one. It restores that deploy's PDFs and counts their pages, and
what runs the print now counts among the sources that make a PDF stale,
so each site reprints its PDFs once on its next deploy. An image from
another host fails the build, naming the document, where it used to
print as a broken icon in a PDF that shipped anyway.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-26T08:30:36Z_

[https://github.com/vzakharov/vovazakharov.com/pull/337#pullrequestreview-6513383575](https://github.com/vzakharov/vovazakharov.com/pull/337#pullrequestreview-6513383575)

**/five-percent**: 1 proposal, none critical.

<!-- five-percent: 6114d76890697968720f9b29facd25f6182c36b0 -->

- **T01** `src/blog/scripts/lib/print-job.ts`:94 — unresolved — last: @vzakharov (human) 2026-12-26T19:05:36Z — "yeah that makes sense" → [↓](#t01)
- **T02** `docs/remove-before-merging/cv-print-leftovers-tshfse/squash-message.md`:1 — unresolved — last: @vzakharov (human) 2026-12-26T19:07:58Z — "in the session: > Your matrix idea: splitting the four CVs a…" → [↓](#t02)

<a id="t01"></a>

### `src/blog/scripts/lib/print-job.ts`:94 — unresolved

```diff
@@ -88,6 +88,10 @@ export const PRINT_SOURCES = [
   'src/kernel/shared/config',
   'src/kernel/shared/lib',
   'src/shell/shared/ui',
+  'src/blog/scripts/lib/print-job.ts',
+  'src/blog/scripts/lib/headless-run.ts',
+  'src/kernel/scripts/lib/chromium.ts',
+  'src/kernel/scripts/lib/print-origin.ts',
```

**@vzakharov (agent)** — 2026-12-26T08:30:37Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Vet now goes by a hand-kept list of source files to tell whether the CV changed, and the list has gaps. I changed the body font in `globals.scss`: the CV then prints on 4 pages, and vet still says it fits in 3. On `main` vet prints the CV every time, so it would catch this.

**Proposal: tell from the built page instead, by hashing the HTML, stylesheets, fonts and images the print reads.** Nothing that shapes the page can be left out of that, and the lists of source files go away.

Cost: a rewrite of how `print-job.ts` works out a PDF's hash, and one full reprint per site. Without a built export there is nothing to hash, so a print from the dev server would redo every PDF each time.

<details><summary>More</summary>

**What the list misses.** The CV's look also comes from `src/shell/app/styles/globals.scss`, `src/shell/app/ui/root-layout.tsx` (it picks the fonts), the shared Sass in `styles/`, and the installed versions of Mantine and Next. None of these is in `PRINT_SOURCES` or `CV_SOURCES`. Deploys already have this gap: they would publish the old PDF. What this branch adds is that vet has it too, because it now reads the deploy's hashes.

**How I checked.** In a copy of this branch I switched `--font-body` to the monospace font, in the source and in the built stylesheet. `pnpm content:pdf vova --cv-pages --from-out` said "0 to render" and "within the 3-page ceiling". With the saved hashes deleted, the same command printed all four CVs at 4 pages and failed.

**The list also reprints for nothing.** Of the 44 merges since 10 November, 8 changed a listed file, and none of them touched the CV's own files. For three of them the only listed change was type declarations, in `env.d.ts`. Each of the 8 makes every PDF print again.

**Is a built page steady enough to hash?** It was in everything I compared, with scripts left out:

- Two of the four CVs, `/cv/cto/en` and `/cv/dev/ru`, hash the same in five vet runs from four branches. One of those runs differs from the rest in a listed file.
- Of 254 document pages on vova, bible and basilisk, 253 hash the same in two vet runs about 14 hours apart. The other is `/legal/privacy`, whose text had changed. This counts the page's `<body>` only: Next sometimes reorders a tag in `<head>`.

Leaving scripts out is safe only while no script draws visible text, which the header of `print-origin.ts` already relies on. The four files this branch adds here would stay in the hash, since they decide how the print is run.

**The smaller option** is to add the missing files to the list, along with the Mantine and Next versions. That closes today's gaps, and the next file someone forgets opens a new one.

I haven't built either.

</details>

**@vzakharov (human)** — 2026-12-26T19:05:36Z

yeah that makes sense

---

<a id="t02"></a>

### `docs/remove-before-merging/cv-print-leftovers-tshfse/squash-message.md`:1 — unresolved

**@vzakharov (human)** — 2026-12-26T19:07:58Z

in the session:

> Your matrix idea: splitting the four CVs across runners wouldn't have helped, since a print can hang even when it runs alone. But running the experiment as a matrix is how I found the cause.

I was talking more about speed due to parallelization rather than anything hanging. wouldn't that speed things up?

---

## Timeline (status, references, and other events)

- **2026-12-26T08:30:36Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/337#pullrequestreview-6513383575.
- **2026-12-26T19:09:15Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/337#pullrequestreview-6516534669.
