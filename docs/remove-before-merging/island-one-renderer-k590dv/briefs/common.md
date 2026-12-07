# The third run: what every package's brief shares

You are one of four Opus sessions fixing what the island's `real` look still draws wrong. Read, in this order, before your own brief: `docs/plans/island.in-progress.md` § "For every team member" (the rules; they bind you as written) and § "The third run"; `docs/island/verdict.md`; `docs/island/second-run.md` (the defects, with what each one's tests already showed — do not repeat a test it records as done). Then your brief beside this file, and the `docs/island/reports/*.md` your brief names.

## Who is who

- **The lead**: `session_01MZoAKAGwx8MqiL1Mn5Fnxq`, branch `claude/island-one-renderer-k590dv`. It cut the packages, merges your branch, and owns everything that crosses packages. The plan file is the lead's: never edit it.
- **The board keeper**: `session_01MZoAKEjv2zhzUXV1EZrwA2`, branch `claude/island-board`. It lays your frames on the board the operator looks at.
- **Your siblings**: `claude/island-clouds-near`, `claude/island-clouds-far`, `claude/island-rivers-banks`, `claude/island-globe-light`. Each brief says which files are its own. A file another package owns is off limits; what you need changed there goes to that session by `send_message` (ask the lead for its id) or into your report.

## How a defect is worked

The order below held through the second run and is not optional:

1. **Reproduce first.** Shoot the defect's pose on your branch's first commit, unchanged, and look at the frame with `Read`. A defect you cannot see in your own frame is not fixed by reading code: find the pose that shows it (the operator's frames carry their pose in the URL or in `second-run.md`; a closing frame's pose is in the message of the commit that added it, `git log --format=%B -- <path>`).
2. **Ask the question with paint.** Before changing behaviour, build a diagnostic that paints the suspected cause (red where the branch fired, blue where a bound was hit) and shoot the pose. It tells you whether your brief's hypothesis is right. **A diagnostic build is never committed**; its frame may be, named `debug-<what>.jpg`.
3. **One cause, one change, one pair.** Shoot the same pose after the change. The pair (`<shot>-before.jpg`, `<shot>-after.jpg`, same pose, same size, same clock) is committed with the change, under `docs/remove-before-merging/frames/<your package>/`, and the commit's message gives the pose as the `--shot` argument that reproduces it.
4. **A change whose pair shows nothing is reverted**, not kept "in case". A hypothesis the paint disproved is written into your report as ruled out, with the frame, so nobody tests it a third time.
5. **Then the regression poses.** Each brief lists frames of `docs/island/frames/second-run/closing/` (shot at 0bba89c4, 1280x800, world 1) that your changes must leave as good as they are. Reshoot the ones your change could touch before you push it, and compare by eye.
6. **Fix the cause, not the pose.** A constant tuned until one frame looks right, with the mechanism untouched, comes back at the next pose. If the brief's hypothesis is wrong and you find the real cause, follow the real cause and say so in the report.

A frame a brief names without a directory in front (`closing/low-up.jpg`, `operator/…`, `debug-…`) is under `docs/island/frames/second-run/`.

`pnpm shoot:island` settles every tile before a frame, so what its frame shows is the look at rest; a defect only the operator sees while flying is a loading defect and needs a frame taken before the tiles settle (the rivers brief says how).

## Shooting

`pnpm shoot:island --world 1 --backend webgpu --look real --size 1280x800 --shot name:lat,lon,height[,headingDeg[,lookDeg[,hours]]]`; add `--no-build` once `sites/vova/out` holds your code, and rebuild after every change to a shader or to TypeScript. Frames come off a software rasterizer: minutes each, and two shoots at once starve each other, so queue them. Run `pnpm shaders:codegen` after touching a `.wgsl` and commit what it writes. The numbers the shoot prints per shot (the frame's cost on the GPU queue) are the only frame-time evidence a container gives: they compare one build with another on the same pose, and say nothing absolute about the operator's M2 Pro.

## Feeding the board, and reporting

- **Every pair worth seeing goes to the board keeper the turn it is pushed**, by one `send_message` to `session_01MZoAKEjv2zhzUXV1EZrwA2`: your branch, the commit, the two frame paths, the pose, a one-line caption in plain words (what the reader should look at), and a verdict: `fixed`, `failed` (an attempt that did not work, reverted), or `diagnostic`. Failed attempts go too: the operator asked for the board to show them.
- **Report to the lead once per defect closed** (fixed, or given up on with the reason), in one short `send_message` to `session_01MZoAKAGwx8MqiL1Mn5Fnxq`: the defect, the cause in one sentence, the commit, the pair's paths. The lead merges your branch at those points, so push first, with every gate of the plan's § "For every team member" green.
- **The final report**, when your list is done or you are blocked for good, is the plan's: branch, head, what is built, what is left (each with what its tests showed, in `second-run.md`'s manner), what you need changed outside your files. Also write it to `docs/remove-before-merging/island-one-renderer-k590dv/reports/<your package>.md` on your branch, so it outlives the session.
- **Write English**, in your session and in what you commit. Never open a pull request, never merge to `main`, never push to a branch other than your own.

## Budget and stopping

Your brief's list is in priority order: the operator's own complaints first. Take them in that order and push each fix as it passes; do not hold three fixes for one push. If a defect has taken three hypotheses, each tested with paint, and none holds, write down what the paint showed, report it to the lead, and move to the next item rather than tuning. Run `/dry` and `/tend-prose` over your own diff before the final report. When you are done, say so and stop: the lead archives your session.
