Covers: d1b3a729-a38d-53e4-bceb-0f8c27f85400 through 2026-12-03T07:59:52Z

# Revive: the sea on the planet

## Standing constraints

From the lead's brief (the predecessor's only message), verbatim:

- "**the cube does not change by a pixel**. `pnpm outside:cube --eyes wake-sea,wake-cube,ladder-foot,doorway-out` before your first edit there and after your last, differing pixels counted; the outdoors move before you held 0.000 % across six eyes, and that is your bar."
- "**Not yours**: `stage.ts`, `layer.ts`, `tile-tenants.ts`, `real-painter.ts`, the land shaders, the other slots. What you need changed there you ask the renderer session for by `send_message`, and name in your report to the lead; the one exception is an import line a move forces."
- "A frame takes minutes on the software rasterizer; never two shoots at once."
- `docs/plans/island-one-renderer.in-progress.md` § "For every team member" and § "The operator's standing rules" bind this session: English, this branch alone, gates, no PR, look at what you draw, a board frame is a before/after pair, report by `send_message` to the lead; the target is an M2 Pro at 60 fps.

## The conversation

1. The lead session (`session_01WLCYzx9AHgVwSKJhKGdUch`), 2026-12-03T00:29Z, as the session's opening prompt: the brief for the package **the sea on the planet**. Condensed: draw the cube's sea on the island's sphere in the look `real`, from a swimmer's eye at the inlet to orbit; first merge `origin/claude/island-one-renderer-k590dv` into `claude/island-sea` (one conflict, `src/island/scripts/shoot-island.ts`, keep both sides); then four steps, each a pushed commit and a `fine`/`real` pair — open water near the eye, the shore, from height, cost. The full text is recoverable only from the lead session's transcript or the web session's history; the container's transcript holds it while the container lasts (`session-qa.py` prints nothing for it, since the reply was synthetic).
   - Reply: none. The turn died on "You've hit your 5-hour limit · resets 3:50am (UTC)" before any tool call.
2. The operator, 07:59Z: `/clear`, then `/revive`, bare.

## Intent

The package as briefed. Nothing ruled out beyond the constraints above.

## Decisions

None taken.

## Errors and dead ends

None; no work was done.

## State

- Branch `claude/island-sea`, head 1afd0a5f at the revive, identical to `origin/claude/island-real-renderer`; not on the remote before the revive's own push. No PR, by the plan's rule.
- The lead branch's head was e9300fe0 (00:22Z) and the renderer's 1afd0a5f at 08:05Z: neither had moved since the brief, so the whole team likely stopped on the same limit.
- Plan: `docs/plans/island-one-renderer.in-progress.md`, held by the lead; the copy on this checkout predates the lead-branch merge.
- Estimate: the predecessor did no work, so the whole task is the reviving session's.

## Pointers

- Predecessor transcript: session id `d1b3a729-a38d-53e4-bceb-0f8c27f85400` (same web session as the reviver).
- Lead: `https://claude.ai/code/session_01WLCYzx9AHgVwSKJhKGdUch`. Renderer: `https://claude.ai/code/session_01WLCYzyBC6X23XW5L3Ne5hb`.
- Frames go under `docs/remove-before-merging/frames/sea/` as JPEGs.

## Next step

The brief's first act — the lead-branch merge — then its step 1, reporting to the lead after it.
