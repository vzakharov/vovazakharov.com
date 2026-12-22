---
description: What a paper written in TeX is beyond any other document — its files, its commented frontmatter, the committed renders, and what the TeX-to-page converter accepts
paths:
  - sites/*/public/papers/**
  - sites/*/app/**/papers/**
  - src/blog/shared/content/tex/**
  - src/blog/scripts/render-tex.ts
  - docs/papers/**
  - scripts/publish-transcript.*
---

# Papers

Everything in `.claude/rules/content.md` holds for a paper, whose own files do
not load it: read it too. This file is what a paper adds.

**A collection is written in one markup, its registry entry's `authoredIn`**,
and that is also the extension its documents are served under: the page at
`/papers/spiking-swarm` is `papers/spiking-swarm.tex`, with `.pdf` beside it.

```
public/papers/
  <slug>.tex              # frontmatter, preamble, and an \input per section
  <slug>.pdf              # committed, produced by `pnpm content:tex <site>`
  tex-renders.json        # each render's source hash
  <slug>/
    sections/, refs.bib
    plots/<name>.tex      # what \plot{<name>} draws
    plot-style.tex        # the plots' packages and colours, both schemes
    code/                 # what produced the numbers, and its raw results
    generated/            # table rows and plot data, written by code/;
                          # the .bbl and <name>.{light,dark}.svg, by content:tex
```

- **Frontmatter is the file's opening comments**, a `% ---` line at either end,
  since LaTeX has no block for metadata. The title is `\title`.
- **Every path in a paper starts from `papers/`**, which is where it compiles:
  `\input{<slug>/sections/setup}`.
- **`pnpm content:tex <site>` runs by hand when a paper changes, and what it
  writes is committed**: neither `next build` nor a publishing lane has TeX. vet
  runs it with `--check`, which compares hashes. The script's header says what
  to install.
- **A paper's PDF is typeset, never printed from its page**, so `content:pdf`
  passes over it, and `.gitignore` and the deploy's PDF cache each carry an
  exception for `papers/`.
- **The converter fails the build on a macro or environment it does not know**
  (`src/blog/shared/content/tex/`), rather than showing a reader its source or
  dropping it. One new to a paper is taught to the converter, or replaced by one
  it has. What a macro defined in the preamble means on the page is stated there
  too: the page reads the preamble for its `\title` alone.
- **Text is written as TeX writes it** — `---`, ` ``…'' `, `~` — and the page
  sets the characters it stands for.
- **A plot needs `\alttext`**, which is the page's only description of it.
- **A number in a paper comes from a run whose result is committed under
  `code/`**, and a table's rows and a plot's data are generated from that, not
  typed. The generator takes `--check`, which `scripts/vet.sh` runs.
- **The conversation a paper came out of is kept in
  `docs/papers/<slug>/transcripts/`**, when its author asks for that:
  `python3 scripts/publish-transcript.py <slug>` writes it, and its header says
  how a session's introduction and omissions are recorded. It is run again last
  thing before the push, so the copy reaches the end.
