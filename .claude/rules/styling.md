---
description: How styling is layered here — where a rule has to live to win, and which Mantine props are unreachable from a stylesheet
paths:
  - src/shell/app/styles/**
  - src/shell/app/ui/theme-provider.tsx
  - styles/**
  - src/shell/shared/ui/css-color.ts
  - src/*/app/styles/site.scss
  - '**/*.module.scss'
---

# Styling

Mantine is imported as the `.layer.css` half of each stylesheet, so everything
it ships lives in `@layer mantine`. **Any unlayered rule beats it, whatever the
specificity** — `globals.scss`, `print.scss` and every `.module.scss` are
unlayered, so none of them needs `!important` — stylelint's
`declaration-no-important` holds that line.

**Which sheets those are is a list, not the aggregate.** `theme-provider.tsx`
names Mantine's three core files and one file per component in use; the
aggregate `styles.layer.css` carries all ~200, some 25 kB gzipped more than this
site renders. **A component used for the first time needs its sheet added there,
and the omission is invisible in a build** — it compiles, type-checks and
renders, unstyled. `pnpm check:mantine-styles` is what catches it, and prints
the exact import line to add or drop.

**That list is in Mantine's order, not alphabetical, and the difference is
visible.** A composite renders its base's class alongside its own — `Button`
carries `UnstyledButton`'s, `Anchor` carries `Text`'s — so two rules of one
class each, both inside `@layer mantine`, collide and the later sheet wins.
`UnstyledButton` after `Button` is `padding: 0` and `border: 0` over what the
button asked for; `Text` after `Anchor` is `text-decoration: none` over the
underline. The order to keep is the one `@mantine/core/styles.layer.css`
composes, which the same check holds the built pages to and prints in full when
they drift. `simple-import-sort` leaves side-effect imports where they are, so
the hand-kept order survives a lint fix.

## What a stylesheet cannot reach

Mantine renders three things as **inline `style`**, which no class can override:

- **Style props** — `p`, `fz`, `lh`, `ml`, `opacity`, and friends.
- **`vars` from a component's varsResolver** — `--button-bg`, `--ai-size`,
  `--stack-gap`, `--list-spacing`, …
- **Anything a visual value in `theme.components[…].defaultProps` produces.**

So a value that a stylesheet has to override later — anything print re-keys —
belongs in a CSS module, not on the call site. Variant colours belong in
`theme.variantColorResolver`; `defaultProps` is for props that render as data
attributes (`underline`), never for sizes or colours.

## Colours

Never write a colour literal in a component. The tokens are declared in
`src/shell/app/styles/globals.scss` as `--color-*` — a site's own palette in its
app's `app/styles/site.scss`, under `[data-site]` — and reached from TSX through
`cssColor()`. Which tokens exist is settled by the `CSS_COLORS` array in
`src/shell/shared/ui/css-color.ts` — it types `cssColor()` and generates the
mixin that declares them, so adding one is a single edit there. They are
colour-scheme aware, so nothing branches on the scheme itself.

One exception is a game's colour table: a canvas is out of the tokens' reach, so
every colour it paints is a literal there and nowhere else — the `palette*.ts`
modules in `src/mushrooms/shared/ui/`, and
`src/tsim-demo/entities/race/picture/config/palettes.ts`. That demo's page has
no shell above it to declare a token, so its own colours are the variables in
its `_palette.scss`. The other is `.tileArtless` in
`src/music/widgets/catalogue-grid/ui/catalogue-grid.module.scss`, whose gradient
takes a hue per release that no fixed token can carry, so its lightness and
chroma are literals beside it.

Mantine's own variables are bound to those tokens by the `cssVariablesResolver`
in `src/shell/app/ui/theme-provider.tsx`, not by a `:root` block. Mantine
renders its variable block as a `<style data-mantine-styles>` at the top of
`<body>` — after every stylesheet in `<head>`, on the same `:root` selector — so
a `--mantine-*` override written in a stylesheet loses on document order at
equal specificity. The `--color-*` tokens are safe there because Mantine never
declares those names.

## Print

`src/shell/app/styles/print.scss` carries page-level rules: `@page`, the forced
light scheme, and the element defaults (`h1`–`h4`, `p`, `ul`, `li`). Everything
a single component owns goes in that component's `.module.scss`, in an
`@media print` block beside the screen rule it overrides — a class outranks the
sheet's element rules, so splitting the two apart silently breaks one of them.

Sizes have to be **stated** in the print rules rather than inherited: Mantine's
`Text` and `Title` always set an explicit `font-size`, so a print `body` size
alone reaches nothing.

## `white` and `black` are bound to the tokens, and Mantine does not know it

`theme.white` is the **background** token and `theme.black` the **foreground**
one, so a filled control paints background-coloured text on a
foreground-coloured fill in either scheme. Mantine's own stylesheet was written
against a literal palette, though, and a handful of its rules reach for
`--mantine-color-white` as "the readable colour in the dark scheme" — which here
is the colour of the surface behind the text. Its inline-`code` rule is one,
which is why `prose.scss` states that colour itself. Suspect this first when
something is invisible in exactly one scheme.

## Rendered markdown

`src/shell/app/styles/prose.scss` owns the whole rhythm of the content
pipeline's HTML — sizes, leading, vertical spacing, rules and the pipeline's own
emissions (Shiki token colours, scrollable tables, heading anchors), with
drawings, equations and a reference list in `prose-figures.scss` — scoped under
`.prose-content`, which sits on the element holding the markup so that `> h1`
still keys the part dividers. The markup is wrapped in nothing.

**Long-form copy is not on the site's UI scale, and Mantine's `Typography` is
not a substitute for this sheet.** `--mantine-line-height` and
`--mantine-font-size-*` are sized for controls: 1.55 is right on a button label
and cramped on a paragraph of an essay, and `Typography`'s own element rules
reach for `--mantine-color-gray-0` behind `code`, `pre` and `blockquote` — a
literal light grey that survives into the dark scheme. Every base rule here is
`:where()`, so its specificity is the class alone and `print.scss`, a component
sheet or an element-specific rule below overrides it without out-specifying it.

**A `:where()` selector cannot be split across a Sass nesting level.** Nesting
`&:last-child` under `:where(tbody tr)` compiles to
`:where(tbody tr):last-child` — the pseudo-class now sits outside the wrapper
and weighs, which is the one thing the wrapper exists to prevent. Anything that
belongs inside the parentheses is written out in full, however much it repeats.

## SCSS

Every stylesheet here is Sass — a co-located `.module.scss` per component, plain
`.scss` for the global sheets. Root partials carry what they share:
`styles/_mantine.scss` for the `light` / `dark` / `hover` / `smaller-than` /
`larger-than` mixins and the forwarded breakpoint scale, `styles/_tokens.scss`
for the colour-token mixin each palette calls, `styles/_dimmed.scss` for text
quietened by its colour where a `NotedSpan` may open inside it,
`styles/_unseen.scss` for a screen-reader-only label and
`styles/_inline-icon.scss` for an icon at its line's text size. Pull any in per
file with a relative `@use '…/_mantine' as mantine`, which keeps a module's
dependencies visible in the module; relative because Sass resolves its own
imports and knows nothing about the `@/` alias.

**A selector that reaches into another component's markup goes in `:where()`** —
a page's `* { min-width: 0 }`, its `p { margin: 0 }`. At the weight of one class
it ties with the component's own, and which wins is then the order the modules
are imported in, which moving a file changes. Stylelint refuses a descendant `*`
in a module unless all that precedes it is `:where()`; a tag such as `p` reads
like ordinary styling to it, so there only a picture shows the mistake.

**Mantine documents those mixins as a PostCSS preset, and that route cannot work
here.** Next runs Sass before PostCSS, so `@include smaller-than(…)` reads as an
undefined _Sass_ mixin and fails the build before PostCSS sees the file. Reach
for `_mantine.scss`, not the preset.

Both of the shared scales are written once in TypeScript, and their Sass halves
are **generated** by `pnpm styles:codegen` — TypeScript is the source because it
is the side a type can constrain, and Sass cannot import it:

- **`src/shell/app/styles/breakpoints.ts`** generates
  `styles/_breakpoints.scss`: a media-query condition cannot read a custom
  property, so the numbers have to be literals.
- **`src/shell/shared/ui/css-color.ts`** generates `styles/_tokens.scss`: Sass
  is what declares the `--color-*` properties; TypeScript only types the names
  `cssColor()` reads.

`_mantine.scss` forwards the breakpoint partial, so a call site still reaches
`mantine.$breakpoint-sm`; the token mixin is `@use`d directly by the sheets that
declare a palette. Change either scale in its TypeScript and re-run the
generator — and forgetting to is caught either way, since the vet run runs the
generator itself and fails when it had to rewrite something, hand-edits of the
partial included.

Adding a colour token therefore cannot half-land: the generated mixin gains a
required parameter, and every `@include tokens.colors(…)` that does not pass it
fails the Sass build outright rather than defaulting.
