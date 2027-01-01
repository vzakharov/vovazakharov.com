---
description: What a barrel under src/ holds — re-exports alone — and the docstring it opens with, what it says, how long, and when to reread it
paths:
  - src/**/index.ts
  - src/**/index.*.ts
---

# A barrel only re-exports

**A barrel holds `export … from` and nothing it declares itself**, a segment of
one module included, which `vova/barrel-reexports-only` holds. Code in a barrel
is out of its own slice's reach: a sibling or a test needing it imports the
slice's entry from inside, a cycle as soon as the barrel re-exports that
sibling. So it goes in a module named for what it holds: in one of the slice's
segments, or beside the barrel where the folder is itself a segment, of `shared`
or `app`. A bare import may stay — `import 'server-only'`, a stylesheet — since
it binds nothing to re-export.

# A barrel says what its group is

A function's JSDoc describes that function. What the functions behind one barrel
are together, and where the group ends, is said by the barrel and nowhere else.
**A barrel re-exporting two functions or more — classes and shaders count —
opens with a docstring**, which `vova/barrel-docstring` holds. Below that it is
optional, and `index.test-only.ts` has none: what tests happened to need is no
group.

The reader holds a folder's name and is deciding whether what they want is
behind it. So the docstring gives, in this order, whichever have an answer:

1. **What the group is**, in one sentence that stands alone: the noun, in the
   product's words.
2. **Where it ends**: the neighbour it is most easily taken for, by name, and
   which of the two owns what.
3. **What holds across every export** and no single JSDoc can say: a shared unit
   or frame, purity, whose left is left, what a caller does first.

```ts
/**
 * The sea as it is drawn: the surface mesh, its foam, the light on and through
 * it. The shapes come from `sea` offshore, and from `swell` and `shore` toward
 * the beach.
 */

export { … } from './…';
```

- **One paragraph of at most three lines, 80 columns each**, and one sentence is
  a complete docstring. Where it runs over, what the group holds goes first; the
  neighbour and the shared unit stay. Never in it: a list of the exports, who
  imports it, or how the insides work — those go stale, and the last belongs to
  the module that does it.
- **First thing in the file**, a blank line after it, above any
  `import 'server-only'` and any `// masd-disable` marker.
- **A suffixed barrel never says what its suffix means**; `masd.md` does. It
  says which part of the slice it is, in the slice's own nouns, `index.ts`
  having said what the slice is. The test: put the docstring on another slice's
  barrel of the same suffix, and if it could still be true there, rewrite it.

**Whoever changes what a barrel re-exports rereads its docstring in the same
edit**: does the noun still cover the group, and does the neighbour it names
still own what it says?

This is the exception to `CLAUDE.md` § "Docstrings": the docstring is there even
where the name seems to say it all. `/tend-prose` trims one and never deletes
it.
