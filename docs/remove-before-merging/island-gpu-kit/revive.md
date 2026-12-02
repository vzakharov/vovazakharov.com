Covers: dbf4172b-6d9f-567e-8bed-0682e9a5a224 through 2026-12-02T20:38:25.797Z

# Revive — `claude/island-gpu-kit`

## Standing constraints

This branch is one team member's package in the lead's `/carte-blanche` run;
the lead is `session_01WLCYzx9AHgVwSKJhKGdUch`.
`docs/plans/island-one-renderer.in-progress.md` § "For every team member" binds
it: never open a PR, never merge into `main`, never push to another branch; stay
inside the brief's files; no lint suppression, no `interface`, no `as any`; the
listed gates all green before reporting; report once to the lead with
`send_message`.

The operator paused the session directly ("can you pause?"). A resume relayed
only through the lead was not acted on: resuming waits for the operator.

## The conversation

The brief came from the lead as a peer message, not in the transcript: move the
cube's frame kit (shader compile, view maths, HDR target and depth, mips, bloom,
lens, pass timer, temporal resolve) from `src/cube/pages/cube` into `src/gpu` as
a pure move, the cube's frames unchanged, judged on before/after frames.

1. **"can you pause?"** — paused after steps 1–5 were pushed, step 6 (temporal
   resolve) uncommitted in the worktree. The lead then asked for a typechecking
   WIP checkpoint pushed first; the permission classifier refused it on the
   pause, and the agent handed the operator a message to send.
2. **"Finish the pause checkpoint: in /home/user/kit, point
   src/cube/pages/cube/ui/renderer.ts at createTemporalResolve from
   @/gpu/shared/temporal, run pnpm shaders:codegen and pnpm typecheck, commit as
   WIP, push to claude/island-gpu-kit, and send the lead the head and the next
   step."** — done: WIP `55e5aa07` pushed, the lead told. Then the lead said
   `main` has the sync (`fd5a1233`) and asked to resume; the agent declined to
   take a resume from the lead alone and asked: _"Say "go on" and I'll merge
   `origin/main` into `claude/island-gpu-kit` (a merge, not a rebase) and push.
   Then I'll make the resolve's history weight a parameter, run the gates,
   re-shoot the frames and diff them against the reference set, pushing each
   step that passes."_ — unanswered.

## Intent

The island moves onto the cube's raw-WebGPU stack; this package is wave 1's
first piece, so both apps share the frame pipeline from `gpu`. The island wants
the temporal resolve with drowsiness at 0 ("60 fps with no drowsy").

## Decisions

- **Edits in a worktree** (`/home/user/kit`, branch `kit-work`) so the reference
  shoot in the main tree ran undisturbed.
- **All of `vec.ts` moved** to `src/gpu/shared/view/vec3.ts`, importers
  repointed by path, since re-exports outside barrels are forbidden.
- **Positional `near`/`far` signature** on the projection, because
  `type-overlap` paired a `{near, far}` type with unrelated mushroom types.
- **Pass timer generic over a list of stage names**, times a `ReadonlyMap` keyed
  by stage (the lint forbids the narrowing cast); the cube passes its own list.
- **`cover()` takes a list of bind groups**; the lens pass draws over it, and
  `COVER` joins the floor's module where `floorSource` assembles it (codegen
  refuses an unused import).
- **The resolve** takes the cube's room scale, sky distance and console name as
  parameters; the sky depth rides in the uniform's free `jitter.w` slot.
- **Drowsy eye** — the cube's temporal resolve; **drowsiness / history weight**
  — its setting the lead wants exposed as a public parameter.

## Errors and dead ends

- The auto-mode classifier refused work after the pause until the operator sent
  the checkpoint message themselves.
- Codegen needs a barrel's generated file to exist before it can rewrite it:
  seed it from the old copy, then run `pnpm shaders:codegen` (exit 1 means it
  rewrote stale files, not failure).

## State

- **Branch** `claude/island-gpu-kit`, head `647c1080` — a merge of `main`
  (`fd5a1233`) on top of the WIP `55e5aa07`, pushed by someone other than the
  predecessor (most likely the lead). So the merge the predecessor offered is
  already done. No PR, by the team rules.
- **Worktree** `/home/user/kit` on `kit-work` at `55e5aa07`, behind the branch
  by that merge; clean.
- **Reference frames** (before the move) in `tmp/kit-before/` (`outside`,
  `outside2`, `scenes`) — gitignored, this container only.
- **Plan** `docs/plans/island-one-renderer.in-progress.md` — the lead's, never
  edited here.

## Pointers

- Predecessor transcript: session `dbf4172b-6d9f-567e-8bed-0682e9a5a224`; its
  dump under `revive/`.
- Shooting and the Chromium-151 workaround: the plan § "For every team member".

## Next step

The operator's answer to the quoted question. On "go on": bring `kit-work` up to
`647c1080`, make the resolve's history weight a public parameter (cube passes
its own value), run the gates, re-shoot with `pnpm outside:cube` and the scenes
script, diff against `tmp/kit-before/`, `/dry` and `/tend-prose`, push, report
to the lead.
