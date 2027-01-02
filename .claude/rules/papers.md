---
description: What a paper written in TeX is beyond any other document — its files, its commented frontmatter, the committed renders, and what the TeX-to-page converter and arXiv accept
paths:
  - research/**
  - sites/*/public/papers/**
  - sites/*/app/**/papers/**
  - src/blog/shared/content/tex/**
  - src/blog/scripts/render-tex.ts
  - src/blog/scripts/lib/paper-files.*
  - scripts/publish-transcript.*
---

# Papers

Everything in `.claude/rules/content.md` holds for a paper, whose own files do
not load it: read it too. This file is what a paper adds.

**A collection is written in one markup, its registry entry's `authoredIn`**,
and that is also the extension its documents are served under: the page at
`/papers/spiking-swarm` is `papers/spiking-swarm.tex`, with `.pdf` beside it.

```
research/<slug>/          # what a paper is made from, edited here
  paper.tex               # frontmatter, preamble, and an \input per section
  sections/               # <number>-<name>.tex, the number the PDF prints
  refs.bib
  plots/<name>.tex        # what \plot{<name>} draws
  shots/                  # screenshots a plot sets, <name>.{light,dark}.png
  code/                   # what produced the numbers, and its raw results
  generated/              # table rows and plot data, written by code/
  transcripts/            # the conversations it came out of
  arxiv.md                # what its arXiv listing says, once submitted
research/shared/          # what every paper is made with
  preamble.tex            # its packages and macros, input by each paper.tex
  plot-style.tex          # the plots' packages and colours, both schemes
  tables.py               # what each code/report.py is written with
public/papers/            # what the site serves, written by `pnpm content:tex`
  <slug>.tex              # the paper as one file, which its page is built from
  <slug>.pdf
  <slug>/<name>.{light,dark}.svg
```

- **Frontmatter is the file's opening comments**, a `% ---` line at either end,
  since LaTeX has no block for metadata. The title is `\title`.
- **Every path in a paper starts from its own folder**, which is where it
  compiles: `\input{sections/3-setup}`.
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
- **The conversation a paper came out of is kept in `transcripts/`**, when its
  author asks for that: `python3 scripts/publish-transcript.py <slug>` writes
  it, and its header says how a session's introduction and omissions are
  recorded. It is run again last thing before the push, so the copy reaches the
  end.

## Submitting to arXiv

- **arXiv takes the served `<slug>.tex`**, the one text with its references
  inside, packed with the paper's `plots/`, its `generated/*.dat` and its light
  `shots/` at the paths they have in `research/<slug>/`.
- **Its scanner reads a path without expanding macros**, so it reports a path
  built by one as missing and the file meant as unused. The packed copy writes
  `\plot{x}` as `\input{plots/x}` and `.\scheme.png` as `.light.png`, and leaves
  out the definitions of `\plot` and `\rows`, with their `#1` paths.
- **The submission form takes ASCII**, and an abstract of at most 1,920
  characters; a listing that departs from the paper says where in its
  `arxiv.md`.
- **The author's account is endorsed for cs.AI and not for cs.NE**, the closer
  fit, so cs.AI is the primary category and cs.NE a cross-listing.
- **An account submits at most two new papers a calendar month**, and an
  announced paper is never removed, only replaced by a new version.
- **The license chosen on the form is irrevocable, and `README.md` § "License"
  names each paper it opens**: a paper missing there is all rights reserved in
  the repository its listing links to.
