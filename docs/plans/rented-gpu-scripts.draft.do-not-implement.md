> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# GPU-heavy scripts on a rented card

The ask: "have this gpu-heavy stuff run on vast.ai when available/enough funds".

A cloud container has no graphics card, so Chromium draws the cube in software:
over a second a frame, and no word on what a real card would do. After this, one
command runs any of our drawing scripts with its browser on a rented card, and
falls back to the software renderer when no card can be had or paid for:

```
pnpm on:gpu rehearse:drawing
pnpm on:gpu time:cube --against main
```

**Nothing rents until Vova switches it on.** The monthly limit ships as $0, at
which every run falls back and says why.

## The idea: only the browser moves

Every script gets its browser from one function, `launch()` in
`src/scene/scripts/lib/cdp.ts`, and talks to it over a socket. So the script,
the site and the cube's Worker stay on the GitHub runner, and only Chrome runs
on the rental, joined by SSH. The scripts themselves do not change.

- Commands reach Chrome through a forwarded port.
- Chrome reaches the site through a reverse SOCKS proxy over the same SSH
  connection, so `http://localhost:3000` in the page is the runner's. The proxy
  is held to `localhost`, so the rented machine sees nothing else of the runner.

Tried in this container with a local `sshd` as the rental: the page loads,
`localhost` still counts as a secure context there, WebGPU is offered, and an
address other than `localhost` is refused. **Not tried**: a real rental, a real
card, and real distance, where each command takes a trip to Europe and back.

Rejected: running the whole script on the rental. It would need the repository,
Node and a site build there, which is minutes of paid time before the first
frame and a second environment to keep working.

## Which scripts are worth sending

A rental takes about two minutes to come up, after about three of GitHub setup.

- **Rehearsals (`rehearse:*`)** — yes. On free runners `tax` took 31 minutes,
  `drawing` 45, and a failing `score` 67. How much of that is drawing, and so
  how much a card saves, is unknown until the first paid run.
- **Timing the cube's frames** — yes, and only a real card can answer it. No
  such script exists on `main`; this adds `time:cube`.
- **`scenes:cube`** — yes. Here it saved a picture every 71 seconds and had
  three after five minutes. How much of that is drawing is not known either.
- **`play:mushrooms`** — likely. One of its five screens was still playing after
  five minutes here. It draws with WebGL, so the browser has to use the card for
  that too.
- **The other `*:cube` stills, `shoot:island`** — allowed, never the default,
  and not timed.
- **`check:shaders`** — no: 11 seconds here.

## What a run does

`pnpm on:gpu <script> [args]` dispatches a new workflow, `gpu-run.yml`, for the
pushed `HEAD`, waits, and puts what the script wrote under `tmp/gpu/<run>/`. It
refuses uncommitted or unpushed work, since the runner could not see it. In the
workflow:

1. **Build first**, where the script plays a built site: `vova` took four and a
   half minutes here, which no rental should sit through.
2. **Decide.** Rent only if the monthly limit allows it, the credit covers it,
   and a card under $0.50/h is on offer now. It does not queue for one: a
   missing card is a reason to fall back, not to wait half an hour.
3. **Arm the shutdown, then order once.** A small Worker of its own holds an
   alarm that destroys the machine 30 minutes on, even if GitHub vanishes. This
   is the Island's order of events, kept.
4. **Prove the card.** Install Chrome, check the driver, and put the browser
   through the WebGPU probe `launch()` already uses. A failure here destroys the
   rental and falls back.
5. **Run the script**, holding no secret in its environment.
6. **Destroy the machine and confirm it is gone**, in an `always()` step.
7. **Upload the files** as a workflow artifact, not as base64 in the public log.

**A run never changes renderer halfway.** If the rental dies during step 5, the
run fails and says so, rather than finishing in software.

**Every run says what drew it**, first and last, on the summary page and in
`renderer.json` beside its files: the name the browser itself reports, whether
it was rented, and the reason if it fell back. `launch()` prints that line for
local runs as well.

## Money

- **Per run**: one card, under $0.50/h, 30 minutes at most: $0.25 plus traffic.
  The one run so far cost about 2 cents. Offers whose traffic price would make
  that figure a fiction are refused; the field's name is checked against Vast's
  search answer when building.
- **Per month**: `MONTHLY_LIMIT_USD`, one constant, starting at 0. A run that
  ordered a machine leaves a marker artifact, and each marker this month counts
  as a full $0.25 however short the run was, so the count can only be too high.
- **Credit**: read from `/api/v0/users/current/`. Vast documents `balance`; its
  own command-line tool also reads `credit`, the prepaid money. The run needs
  enough for a full-length rental twice over. An answer without the field, or a
  key not allowed to read it (`user_read`), counts as not enough, and says so.

## Safety

- Only `vzakharov`, from `main`, first attempt, as for the Island. The keys stay
  in the `island-flight` GitHub environment.
- The renting code always comes from `main`, in a checkout of its own. The
  branch's code runs in the script step alone, without secrets. It does share a
  machine with the later cleanup step, so this guards against accidents, not
  against a hostile branch; the dispatch rule is what keeps those out.
- Each run makes its own SSH key and throws it away; `ISLAND_SSH_KEY` is unused.
- The Island and these runs share one concurrency group, so one rental at most.
- The script is picked from a list in the code. Its arguments travel as a JSON
  array in an environment variable, never pasted into a shell line.
- The log gets fixed sentences only, by the `FlightError` rule already there.

## The work, in order

1. **`src/rental/`**, a new app under `backend`, extended by `island-backend`:
   - `scripts/lib/`: `runtime.ts` and `vast.ts` moved from `island-backend`, the
     address and boot-waiting half of its `desktop.ts`, and the Worker deploy
     from `flight.ts`. Label prefix, host kinds and limits become parameters.
   - `entities/lease/`: `release()` moved from the Island's room, and a Durable
     Object that is only a lease and its alarm. `backends/rental/` serves it.
   - The Island's tests pass unchanged but for import paths.
2. **The 403 after a deploy**, fixed for both: a deploy counts as live after
   several good answers in a row, and `POST /lease` is retried on 403 alone,
   which means the request never reached the lease.
3. **Credit, monthly limit and the decision**, pure functions with tests for
   every reason to fall back.
4. **`browser.sh`** for the rental: installs Chrome, runs it with the flags it
   is given under a virtual screen, and stops it when its SSH session closes.
   Shares `install_browser` and `check_vulkan` with the Island's `container.sh`.
5. **`launch()`**: with `RENTED_BROWSER` set, starts Chrome through `ssh`
   instead of from disk, and swaps the software-renderer flags for the card's
   (`--use-angle=vulkan`, without which the page loses its device).
6. **`gpu-run.yml` and `pnpm on:gpu`**, with a `check` mode that reads credit
   and offers and rents nothing.
7. **`time:cube`**: the GPU's own timestamps for the scene's pass, at fixed
   poses, for one or two commits in alternating rounds. Written anew over
   `Tab.evaluate` from what the experiment learned: hold the page to two frames
   in flight, and skip `clocks.graphics`.
8. **Docs**: a `README.md` in `src/rental/`, a pointer in `/preview` and in
   `rehearsals.yml`.

One session, one PR: none of these parts is useful alone.

## How it is checked

- **Free, before the merge**: unit tests with stand-ins for Vast, Cloudflare and
  `ssh`; and a whole run here against a local `sshd` as the rental, comparing
  the files `scenes:cube` writes with and without the tunnel.
- **Free, after the merge**: `check` mode, which shows whether the key can read
  the credit. GitHub offers a new workflow only once it is on `main`.
- **Paid, after Vova's yes**: `time:cube`, then `rehearse:tax` against its 31
  minutes. The clocks of the two machines are compared first, since a rehearsal
  sets the page's clock from the runner's; more than 100 ms apart fails the run.

## Questions for Vova

Each has a recommendation already in force above, so none blocks the work except
the first, which blocks only renting.

1. **How much a month?** a) $5, about 20 runs at the worst price
   **(recommended)**; b) $10; c) another figure. $0 until answered.
2. **Who may start a paid run?** a) An agent, when a task needs it, within the
   monthly limit, saying so in its reply **(recommended)**; b) an agent, asking
   each time; c) only Vova. Under (a) the permission classifier may still ask,
   so `pnpm on:gpu` would need a line in `.claude/settings.json`.
3. **When software was used instead**, should a `time:cube` run a) finish and be
   labelled as software **(recommended)**, or b) fail?

## DRY notes

- **Shared by moving**: Vast search, order and cleanup, the SSH address checks,
  the deploy, `release()`. Two consumers now exist, which is what earns the new
  app. Copying them would leave two versions of the code that spends money.
- **Reused as is**: `launch()`, `openTab`, the WebGPU probe, `withPageServer`,
  `setup-toolchain`, `inTurn`, `median`.
- **Left apart**: the Island's room keeps its own alarm, which also closes
  guests' sockets; one Durable Object for both would tie a benchmark to a video
  room. So does its `desktop.sh`, whose second half is video. `rehearsals.yml`
  stays: it is free, plays all nine side by side, and is what a fallback amounts
  to.
- **Not carried over** from the experiment: `serve.py`, `build.sh` and the
  replaced `launch.ts`, whose jobs the existing helpers do.
