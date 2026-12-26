# PR #320: chore: report, retry and prevent a hung Chromium in the PDF print

- **State:** closed
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/320
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/print-job-hang-1pm8ho
- **Draft:** no
- **Merged:** 2026-12-25T10:54:23Z
- **Created:** 2026-12-24T06:34:54Z
- **Updated:** 2026-12-25T10:54:23Z
- **Closed:** 2026-12-25T10:54:23Z
- **Labels:** _none_

---

## Awaiting an answer: none

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

---

## Body

## Summary

- **Why prints hung.** A print waits for every request its page makes, and every page loads the analytics tracker from `stats.vovazakharov.com`. When that host accepts the connection and never answers, Chromium waits until it is stopped. Pointing the tracker at a silent socket reproduces the failure of [run 51386139574](https://github.com/vzakharov/vovazakharov.com/actions/runs/51386139574) and [run 51039072072](https://github.com/vzakharov/vovazakharov.com/actions/runs/51039072072): `error: null`, `killed: true`, no PDF. Their logs don't record which request was pending, so the tracker is the likely cause of those two runs, not a proven one. The static server in `print-origin.ts` answers every request it gets.
- **Prevention.** The print's Chromium resolves no host but the one it prints from. All 42 printed pages of vova, bible and basilisk come out the same with and without this, so no page or PDF changes.
- **Reporting.** `runHeadless()`, in a module of its own, tells a hang by `child.killed` and rejects with `Printing /cv/dev/ru timed out: Chromium was still running after 60 s.`, with Chromium's stderr as the cause.
- **One retry.** A first hang is logged and tried again; a second one fails the run. Any other failure is not retried. A try gets 60 s instead of 180 s: the slowest of four prints at once off a cold dev server took 7.4 s.

The title is a `chore:`, so the merge publishes nothing.

## QA Checklist

- [ ] `cv-check` — After `pnpm build vova`, run `pnpm content:pdf vova --cv-pages --from-out`: four CVs print within seconds and the page ceiling holds.
- [ ] `silent-tracker` — Run the same command with `stats.vovazakharov.com` pointed at a socket that accepts and never answers: it still passes within seconds.
- [ ] `one-hang` — Run it with `PUPPETEER_EXECUTABLE_PATH` set to a wrapper that hangs on its first print: the log names the route and the 60 s limit, says "Trying once more.", and the run passes.
- [ ] `two-hangs` — The same with a wrapper that always hangs: the run fails with the timeout message, not "wrote no file".
- [ ] `same-pdf` — Compare a case-study PDF from `pnpm content:pdf vova --from-out` with the one the site serves: images, fonts and footer are unchanged.

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `cv-check` | e2e | ✅ | The `cv-pages` check in vet's `built` job |
| `silent-tracker` | e2e | ❌ | Needs a real browser and a fake host; done by hand in this branch |
| `one-hang` | unit | ✅ | `headless-run.test.ts` — one hang is retried and reported |
| `two-hangs` | unit | ✅ | `headless-run.test.ts` — a second hang rejects as a timeout |
| `same-pdf` | manual-only | — | All 42 pages compared by hand with `sameRender` in this branch |

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-24T06:35:00Z — "Proposed squash body: ``` Two vet runs failed on a CV print…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-25T10:54:14Z — "<!-- finalize-attestation 5af2c038c8d382e7f9992048c6a940a507…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-24T06:35:00Z

[https://github.com/vzakharov/vovazakharov.com/pull/320#issuecomment-8023669269](https://github.com/vzakharov/vovazakharov.com/pull/320#issuecomment-8023669269)

Proposed squash body:

```
Two vet runs failed on a CV print that "wrote no file" after 180 s, on
branches that never touched the CV. A print waits for every request its
page makes, and every page loads the analytics tracker from a host of
its own: when that host takes the connection and never answers, the
print hangs. Headless Chromium exits 0 on the timeout's SIGTERM, so the
hang then read as a finished print. A silent tracker reproduces both
runs' symptom exactly; nothing in their logs says which request it was.

The print's Chromium now resolves no host but the one it prints from, so
no other server can hang it. Nothing that prints comes from off-site:
all 42 printed pages of vova, bible and basilisk come out the same.

A Chromium stopped at the limit is now reported as a timeout naming the
route and the limit, with its stderr as the cause. One hang is logged
and tried again, a second one fails the run, and any other failure is
not retried. A try gets 60 s instead of 180 s, against 7.4 s for the
slowest print off a cold dev server.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-25T10:54:14Z

[https://github.com/vzakharov/vovazakharov.com/pull/320#issuecomment-8064020222](https://github.com/vzakharov/vovazakharov.com/pull/320#issuecomment-8064020222)

<!-- finalize-attestation 5af2c038c8d382e7f9992048c6a940a50731f009 -->

### Attestation

Verified 183a3e90e (`claude/print-job-hang-1pm8ho`) against `main` @ b1ae5f4d8 "chore: keep a resumed session's earlier cost in the ledger (#321)".

- `./scripts/vet.sh` — **green**
- CI on this PR — **nothing runs on a PR in this repo**
- CI-only buckets — **not dispatched: the diff doesn't reach them**

Vet passed on its first attempt both before and after `main` was merged in: [51771439469](https://github.com/vzakharov/vovazakharov.com/actions/runs/51771439469) on 2266e9198, [51772425867](https://github.com/vzakharov/vovazakharov.com/actions/runs/51772425867) on 183a3e90e. The head, 5af2c038c, is past the verified commit by one commit that only deletes the squash proposal's working file and two display cost rows.

Not repeated in this run: the `silent-tracker` and `same-pdf` rows of the QA checklist, which the PR body reports as done by hand earlier on this branch.

No workflow runs on a PR; this comment is the verification record.

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-24T06:41:43Z_

[https://github.com/vzakharov/vovazakharov.com/pull/320#pullrequestreview-6492288850](https://github.com/vzakharov/vovazakharov.com/pull/320#pullrequestreview-6492288850)

**/five-percent**: 3 proposals, none critical.

<!-- five-percent: 00b61c5da9f901d4bb3530f284a545abf500eb5a -->

- **T01** `src/blog/scripts/lib/print-job.ts`:1 — unresolved — last: @vzakharov (agent) 2026-12-24T06:41:40Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t01)
- **T02** `src/blog/scripts/lib/print-job.ts`:293 — unresolved — last: @vzakharov (agent) 2026-12-24T06:41:41Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t02)
- **T03** `.claude/rules/content.md`:296 — unresolved — last: @vzakharov (agent) 2026-12-24T06:41:42Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t03)

<a id="t01"></a>

### `src/blog/scripts/lib/print-job.ts`:1 — unresolved

**@vzakharov (agent)** — 2026-12-24T06:41:40Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Vet prints the CV on every run, even for branches that never touch it. So the next problem with Chromium, whatever it is, can again fail a branch that has nothing to do with the CV.

**Proposal: skip the print when the last deploy already printed the same CV.** The deploy keeps a hash of what each CV PDF was made from, and vet can compare against it before starting a browser.

Cost: a cache-restore step in `vet.yml` and a few lines in the CV check. The print script would also have to count as part of the CV, or a branch like this one would skip the very thing it changes.

<details><summary>More</summary>

**The skip exists, but it can't work on GitHub.** `checkCvPages()` in `src/vova/scripts/render-pdf.ts` remembers its last pass in `tmp/cv-pages-pass.txt`. Every runner starts with an empty `tmp/`, and nothing restores that file. `.claude/rules/stack.md` still says the check runs a browser "only when the CV changed".

**What the runs show:**

- I read the CV check's log in four green runs (51389037143, 51366977528, 51358955870, 51281275519). Each one printed all four PDFs.
- The last 40 vet runs covered 38 different commits. None of them changed the CV's own files, and 25 changed nothing it prints from, shared styles and config included.
- Of the two runs that hung, the skip would have spared one, [51386139574](https://github.com/vzakharov/vovazakharov.com/actions/runs/51386139574). The other had changed `src/kernel/shared/config`, which counts as a source of the CV, so it would still have printed.

**Where the hash is.** `.github/actions/render-pdfs` caches `pdf-renders.json` under `pdf-vova-<sha>`, and every branch can read what `main` cached. It is the same `sourceHash` the check computes. A CV past its page limit fails the deploy before the cache is saved, so a hash found there has passed.

**What it doesn't cover.** A `chore:` merge doesn't deploy. If one changes a shared source, branches print the CV again until the next vova deploy.

I haven't built this.

</details>

---

<a id="t02"></a>

### `src/blog/scripts/lib/print-job.ts`:293 — unresolved

```diff
@@ -299,17 +269,29 @@ async function printRoute(
… 30 lines elided …
+    ],
+    task: `Printing ${route}`,
+    limitMs: PRINT_TIMEOUT_MS,
+    onRetry: (timeout) => {
+      console.warn(`  ${timeout} Trying once more.`);
+    },
```

**@vzakharov (agent)** — 2026-12-24T06:41:41Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

When a print hangs once and the second try works, nobody finds out: the message goes to a log, and vet shows only the logs of failed checks. The tracker is the likely cause of the two failed runs, not a proven one. If something else is hanging the prints, green runs will now hide it.

**Proposal: have vet say so at the end of a green run when a print needed its second try.**

Cost: `run-parallel.sh` and `vet.sh` need a way to pass on a warning from a check that passed. Today they print only what failed.

<details><summary>More</summary>

**Where the message goes now.** `console.warn` here lands in `tmp/run-parallel/<n>.log`. `run-parallel.sh` replays a log only when its check failed. The file is uploaded with the run as `vet-logs-built` and kept for 14 days. A bare `scripts/vet.sh` sends `gh run watch` to `/dev/null` and ends on "vet OK".

`onRetry`'s comment in `headless-run.ts` gives its purpose as "so a run that recovers still says so". CLAUDE.md § "Key principles" calls a logged-and-continued error "a silent fail with paperwork".

**One way to do it.** Print the line as `::warning::…` when running on GitHub, and let `run-parallel.sh` replay such lines from passing checks too. GitHub then attaches the warning to the run, where `vet.sh` can read it back. A deploy runs the print directly, so there the warning would show up with no other change.

**The simpler option** is no retry: the first hang fails the run, now with a message that names the page. That deletes code, but a single hang would then stop a deploy too.

</details>

---

<a id="t03"></a>

### `.claude/rules/content.md`:296 — unresolved

```diff
@@ -291,8 +291,8 @@ collections' documents; the rest is held by reading.
… 2 lines elided …
   `github.com/user-attachments/…` URL is what a drag-and-drop into an issue
-  leaves behind, and it holds up in a browser — but the PDF run prints through a
-  headless Chromium that may have no route to that host, and a fetch it loses
+  leaves behind, and it holds up in a browser — but the PDF run's Chromium
+  resolves no host but the one it prints from, so an image from anywhere else
   becomes a broken-image icon in a PDF the run still exits 0 on. Self-hosting
```

**@vzakharov (agent)** — 2026-12-24T06:41:42Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

After this change, an image hosted on another site always prints as a broken icon, and the PDF ships anyway. The only thing standing in the way is this paragraph, if whoever adds the image has read it.

**Proposal: fail the build on an off-site image, the way it already fails on a missing local one.**

Cost: one check and its test. Documents on the sites that print no PDFs would lose off-site images too.

<details><summary>More</summary>

- `rehypeImageDimensions` (`src/blog/shared/content/plugins/rehype-image-dimensions.ts`) already visits every `<img>` in a document. For a local file it calls `intrinsicDimensions()`, which throws when the file is missing. It skips any `src` that doesn't start with `/`, and that is where an off-site one would throw.
- I found no off-site image in any document under `sites/*/public/` today, so nothing would break.
- Videos stay as they are: on paper a video is replaced by a "See video at …" line.
- This paragraph could then shrink to the rule itself, since the build's error would explain the rest.

</details>

---

## Timeline (status, references, and other events)

- **2026-12-24T06:41:43Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/320#pullrequestreview-6492288850.
- **2026-12-24T14:40:41Z** @vzakharov cross-referenced this pull request from [#317 feat(vova): TSIM demo as an app, and a paper on racing a spiking model](https://github.com/vzakharov/vovazakharov.com/pull/317).
- **2026-12-25T06:02:08Z** @vzakharov cross-referenced this pull request from [#321 chore: keep a resumed session's earlier cost in the ledger](https://github.com/vzakharov/vovazakharov.com/pull/321).
- **2026-12-25T10:53:51Z** @vzakharov marked this pull request ready for review.
- **2026-12-25T10:54:23Z** @vzakharov merged this pull request.
- **2026-12-25T10:54:23Z** @vzakharov closed this pull request.
- **2026-12-25T11:18:25Z** @vzakharov cross-referenced this pull request from [#330 chore: find the ANGLE backend that shows a WebGPU canvas](https://github.com/vzakharov/vovazakharov.com/pull/330).
