# PR #336: docs: describe every barrel in a docstring, held by a lint rule

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/336
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← claude/barrel-docstrings-mkll8e
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-26T00:45:49Z
- **Updated:** 2026-12-26T06:12:24Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 5

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T01** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:52 — unresolved — last: @vzakharov (human) 2026-12-26T06:04:23Z — "Let's make it max. 320 (4 lines)" → [↓](#t01)
- **T02** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:121 — unresolved — last: @vzakharov (human) 2026-12-26T06:05:50Z — ""a script can load" is something that applies to *any* .node…" → [↓](#t02)
- **T03** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:202 — unresolved — last: @vzakharov (human) 2026-12-26T06:09:40Z — "can also put a `.rule` on barrels so that whenever one's tou…" → [↓](#t03)
- **T04** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:222 — unresolved — last: @vzakharov (human) 2026-12-26T06:10:06Z — "only apply the lint to src/" → [↓](#t04)
- **T05** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:228 — unresolved — last: @vzakharov (human) 2026-12-26T06:11:28Z — "let's omit them in round 1; I'll have a look at them later t…" → [↓](#t05)

---

## Body

## Summary

**Plan only so far**: `docs/plans/barrel-docstrings.draft.do-not-implement.md` is what there is to review, and its worked examples are the part that decides how the other 480-odd will read.

- **Every barrel opens with a docstring saying what the group is and where it ends.** A function's JSDoc describes that function; nothing today says what `sea`, `seaface`, `swell`, `shore` and `water` each own, or which one to open. 491 barrels get one and 7 existing ones are rewritten.
- **They are short: one paragraph, at most 240 characters**, with no list of exports, importers or mechanics, since those are what goes stale.
- **A lint rule, `vova/barrel-docstring`, holds both**: a barrel with no docstring, or with one over the limit, fails lint, so the next slice arrives described.
- **The convention lives in `.claude/rules/masd.md`**, including that `/tend-prose` may trim a barrel's docstring but not delete it, which its usual test would otherwise do.
- The 16 barrels under `.claude/artifacts/` stay as they are, that tree being vendored from muthur.

## QA Checklist

- [ ] `reads-alone` — open any folder with several slices (`src/nature/shared/`, `src/cube/entities/theme/edge/`) and read only the barrels' docstrings: you can tell which slice to open without looking at the code
- [ ] `true` — pick five barrels in an app you know well: each docstring says what the slice is in the words you would use, and nothing false
- [ ] `missing` — delete a barrel's docstring and lint that file: it fails, and the message says what to write
- [ ] `too-long` — grow a docstring past 240 characters, or split it into two paragraphs: lint fails for that reason
- [ ] `no-code-change` — with comments stripped, every barrel under `src/` and `backends/` equals `main`'s

| Item | Automatable | Covered? | Notes |
| ---- | ----------- | -------- | ----- |
| `reads-alone` | manual-only | — | Whether two slices can be told apart is a reader's judgement |
| `true` | manual-only | — | No checker knows what a slice is meant to be |
| `missing` | unit | — | The rule's test: no comment, a `//` comment, a tags-only block |
| `too-long` | unit | — | The rule's test: 240 passes, 241 fails, rewrapping changes nothing |
| `no-code-change` | integration | — | One-off script, run once before the PR is ready |

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-26T00:45:55Z — "Proposed squash body: ``` A slice's JSDocs describe its part…" → [↓](#c01)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-26T00:45:55Z

[https://github.com/vzakharov/vovazakharov.com/pull/336#issuecomment-8080478144](https://github.com/vzakharov/vovazakharov.com/pull/336#issuecomment-8080478144)

Proposed squash body:

```
A slice's JSDocs describe its parts, and nothing said what the group was
or where it ended: five segments of nature/shared draw the sea, and only
their code told them apart. MASD had already cut src/ into groups worth
naming, so each now says its name at the door.

Every barrel, suffixed ones included, opens with a docstring: what the
group is, then whichever a reader would otherwise get wrong — the
neighbour it is taken for, or a unit, frame or rule all its exports
share. A suffixed barrel describes the part of the slice it selects. It
lists no exports, importers or mechanics, which is what would go stale.

The ESLint rule vova/barrel-docstring requires one on every file named
by the public API's closed list, in one paragraph of at most 240
characters. The convention is in .claude/rules/masd.md, which also keeps
/tend-prose from deleting them. .claude/artifacts/ is untouched, being
vendored from vzakharov/muthur.

Co-authored-by: Claude <noreply@anthropic.com>
```

---

## Review threads

- **T01** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:52 — unresolved — last: @vzakharov (human) 2026-12-26T06:04:23Z — "Let's make it max. 320 (4 lines)" → [↓](#t01)
- **T02** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:121 — unresolved — last: @vzakharov (human) 2026-12-26T06:05:50Z — ""a script can load" is something that applies to *any* .node…" → [↓](#t02)
- **T03** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:202 — unresolved — last: @vzakharov (human) 2026-12-26T06:09:40Z — "can also put a `.rule` on barrels so that whenever one's tou…" → [↓](#t03)
- **T04** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:222 — unresolved — last: @vzakharov (human) 2026-12-26T06:10:06Z — "only apply the lint to src/" → [↓](#t04)
- **T05** `docs/plans/barrel-docstrings.draft.do-not-implement.md`:228 — unresolved — last: @vzakharov (human) 2026-12-26T06:11:28Z — "let's omit them in round 1; I'll have a look at them later t…" → [↓](#t05)

<a id="t01"></a>

### `docs/plans/barrel-docstrings.draft.do-not-implement.md`:52 — unresolved

```diff
@@ -0,0 +1,228 @@
… 48 lines elided …
+3. **What holds across every export** and no single JSDoc can say: a shared unit
+   or frame, purity, whose left is left, what a caller must do first.
+
+**One paragraph, at most 240 characters** — about three lines — and one sentence
```

**@vzakharov (human)** — 2026-12-26T06:04:23Z

Let's make it max. 320 (4 lines)

---

<a id="t02"></a>

### `docs/plans/barrel-docstrings.draft.do-not-implement.md`:121 — unresolved

```diff
@@ -0,0 +1,228 @@
… 117 lines elided …
+```ts
+// index.node-safe.ts
+/**
+ * The config a script can load: which site it runs for, that site's settings
```

**@vzakharov (human)** — 2026-12-26T06:05:50Z

"a script can load" is something that applies to *any* .node-safe. barrel. The specifics/purpose of every barrel suffix must not be repeated within the docstrings, we already define that elsewhere. We must not end up degenerating every special barrel's docstring to a rephrasings of what the suffix is about

---

<a id="t03"></a>

### `docs/plans/barrel-docstrings.draft.do-not-implement.md`:202 — unresolved

```diff
@@ -0,0 +1,228 @@
… 197 lines elided …
+  describe it. Eight touch barrels today: #334, #331, #306, #278, #249, #188,
+  #156, #132. One that also edits a barrel's first lines gets a small conflict
+  there.
+- **A docstring can go stale**, and no checker sees it. Keeping out inventories,
+  importers and mechanics is what limits that to a change of the noun itself.
```

**@vzakharov (human)** — 2026-12-26T06:09:40Z

can also put a `.rule` on barrels so that whenever one's touched (say an import is changed) it reminds to keep the docstring in sync

---

<a id="t04"></a>

### `docs/plans/barrel-docstrings.draft.do-not-implement.md`:222 — unresolved

```diff
@@ -0,0 +1,228 @@
… 218 lines elided …
+
+## Questions, each with the recommendation already in force
+
+1. **The 16 barrels under `.claude/artifacts/`**: (a, recommended) leave them
```

**@vzakharov (human)** — 2026-12-26T06:10:06Z

only apply the lint to src/

---

<a id="t05"></a>

### `docs/plans/barrel-docstrings.draft.do-not-implement.md`:228 — unresolved

```diff
@@ -0,0 +1,228 @@
… 221 lines elided …
+1. **The 16 barrels under `.claude/artifacts/`**: (a, recommended) leave them
+   and offer the convention and the rule to muthur, which owns that tree; or (b)
+   describe them here too, and carry the difference through every sync.
+2. **The 259 barrels over a single module**: (a, recommended) one sentence in
+   the barrel, the leaf's docstring left where it is; or (b) move the leaf's
+   docstring up, so the description exists once and whoever opens the leaf goes
+   to the barrel for it.
```

**@vzakharov (human)** — 2026-12-26T06:11:28Z

let's omit them in round 1; I'll have a look at them later to see if we need to docstring those at all. Actually let's histogram the number of reexports per barrel and handle the "obvious cohort" first (I imagine something pareto-esque here), then see about the others.

---

## Timeline (status, references, and other events)

- **2026-12-26T06:12:24Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/336#pullrequestreview-6512743190.
