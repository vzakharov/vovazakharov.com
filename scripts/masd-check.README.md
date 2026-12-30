# Why `check:masd` and `masd:clusters` decide as they do

`.claude/rules/masd.md` states what the two checkers hold. This file is the why,
for whoever changes what either decides or disputes a verdict: each section is
an alternative that was tried or proposed and lost.

## Significance has a checker of its own

Steiger's `insignificant-slice`, run per app root, counts only that root's
references, which is wrong in both directions: a kernel slice used once in
kernel and twice in descendants looks insignificant, and one used by a single
descendant looks fine from the descendant. Run on the parent of several roots,
it finds no FSD root at all. The rule's whole input is one root's reference map
and the defect is that input, so `check:masd` reimplements the rule rather than
wrapping it, counting references across the slice's own app, every descendant
and the routers, tests left out. Its messages are Steiger's word for word, so a
reader of either recognises the other.

**Not extracted: a `masd` package or a Steiger plugin.** A plugin's rule sees
one root, which is the problem; a package earns nothing a script and one data
file do not already give.

## Modularity is the bar

Counting consumers alone would keep a one-page app a single slice, since every
lower slice it cuts out has one consumer. So one consumer is enough for a slice
whose term of Newman's modularity, `e − a²`, is positive: `e` the share of the
graph's file-import edges with both ends in the slice, `a` the share of edge
ends on it, so `a²` is what a rewiring keeping every file's degree would put
inside. **Nothing is tuned; the null model is the bar.** It replaced an
API-width threshold of one third (the operator: «а почему треть, а не
четверть»).

**The graph is the slice's own app alone**, tests and scripts out (the operator:
«если мы написали приложение, мы не можем чисто формально знать, кто им будет
пользоваться, и разбивать на модули исходя из того, кто и как им будет потом
пользоваться, странно»). Counting the app with its descendants agreed on every
real slice, but admitted a slice of ten random scene files, the descendants'
unrelated edges lowering every slice's bar.

**Boundary-versus-internal edges were tried first and rejected**: they cannot
tell a module from a grab bag, because a well-layered slice imports downward and
so its edges leave it.

A sub-slice and a cluster are held one level down by the same bar, on their
parent unit's own graph, the cut's gain computed as an integer
(`scripts/lib/slice-graph.ts`) so that no float residue reads as a gain. The
app's graph is the wrong one there: past a few hundred edges, modularity's
resolution limit lets no split inside a slice pay for its one door. A sub-slice
two siblings import passes without it: a dominator subtree takes things from the
rest of its unit, and cut off, those files have to sit below both the subtree
and what imports its root, a piece the graph rarely calls a module of its own.

## A cluster is a dominator subtree

`masd:clusters` first took a file with everything it reaches, which grabbed
files the rest of the slice shares, so a candidate could not be cut out as it
stood. A dominator subtree — what is reached only through its root — is exactly
what leaves behind one door. Its gain is symmetric across the cut, so the
construction alone decides which side is "the cluster"; the leftover is held to
the same bar, which is what stops a cut under a thin page (`blind-test` once had
a `quiz/` that left a wrapper and the router's `metadata` above it).
`scripts/masd-clusters.ts`'s header lists every condition.

**The leftover is read inside the piece the cluster is cut from**, a piece being
files joined by imports once the barrels are out. Two wider readings lost:

- **Everything that stays has to be one piece.** A file only the barrel imports,
  as a route's `metadata` often is, is a piece of its own whatever is cut, so
  one such file dropped every candidate in its unit, and a page slice of over a
  hundred files read as clean.
- **What stays may be in as many pieces as the unit began with, one of them two
  files or more.** A big piece elsewhere then vouches for a cut around a small
  one: `mushrooms/entities/landscape` was told to cut `paint-moon` from under
  `moon-view`, leaving `moon-view` a piece of one file.

## Loose files are one part, not a cut each

A cluster that is just whole parts of its unit is passed over, the tree having
already cut there. With each file loose at the unit's root counted as a part,
every cluster of loose files was whole parts, so a unit with no folders could
hold none: read by a slice's conditions, `cube-backend/app/live` came out clean
with fifteen files of the cube's rules loose beside its wiring. Loose files are
therefore one part between them.

## An app segment is read by rules of its own

An `app` segment is no slice, so nothing else looks at what is in one:
`boundaries` lets it import anything below, and no check counts its consumers.
What is found there moves down a layer, so two of a slice's conditions, which
assume a cluster stays beside the rest, would spare what they should not:

- **What it leaves must still be a unit.** One file of wiring is all an app
  segment has to keep, so the same rules under a single file would pass.
- **It is not whole parts of the unit.** A folder in an app segment is no slice,
  so the same rules moved into one would pass.

**The wiring itself is spared by a condition of its own**: with those two gone,
a segment whose barrel exports one file and all that file uses is a cluster, and
would be told to move down whole. So a cluster counts only where some file but a
barrel leads to its root, that file being the wiring.

**The limit is a segment that is rules from its barrel down.** With nothing
above them they read as the wiring, since the graph shows who imports a file and
not what it says. A size cap on app segments would catch it, and was left out:
it would be a tuned number, and long wiring is no fault.

## A test beside sub-slices is there for the whole unit

**Tests are not banned from there outright**, since one entering by the unit's
barrel sits beside what it covers. Letting any test stay was tried too, and a
cut then left at the root whatever no part owned: two dozen tests of lower
slices, on the mushrooms page.

**A kit has no such case**: however many parts' tests share it, it is about one
of them, and that part's `index.test-only.ts` is a barrel the others' tests may
enter.

## Promotion needs a layer to land on

A consumer taking one sub-slice alone is a reason to move it out only where it
can move. A sub-slice that a sibling imports has to land below its own layer,
and above whatever it imports: in an entity that leaves `shared`, which takes no
noun, and one with siblings on both sides has nothing left at all. So the check
asks for a move only where there is one.

**Not left to a marker**: one for each such sub-slice says this same thing every
time (the clip's `head` and `body`, the cube's `land`, `happenings/staging`).

**Not promoted together with what it imports**: the lower slice they would make
is again taken by its one part, with the same siblings around it.

## Where the promotion trace stops

The trace reads static imports and the barrels' `export { … } from` lines. A
name behind `export *` is untraced and never fires it, and an `import()` is not
seen at all, so a consumer taking the rest of a slice dynamically would be
flagged — none does today.
