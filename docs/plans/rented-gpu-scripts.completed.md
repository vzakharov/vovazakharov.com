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

## The idea: only the browser moves

Every script gets its browser from one function, `launch()` in
`src/scene/scripts/lib/cdp.ts`, and talks to it over a socket. So the script,
the site and the cube's Worker stay on the GitHub runner, and only Chrome runs
on the rental, joined by SSH. The scripts themselves do not change.

- Commands reach Chrome through a forwarded port.
- Chrome reaches `localhost` alone through a reverse SOCKS proxy over the same
  SSH connection, so `http://localhost:3000` in the page is the runner's. What
  else a page loads comes to the rental directly, and the proxy refuses it.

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
2. **Decide.** Rent only if the credit covers it and a card under $0.50/h is on
   offer now. It does not queue for one: a missing card is a reason to fall
   back, not to wait half an hour.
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
- **Per month**: no limit of ours. The credit on the Vast account is the limit,
  and Vova keeps no more than $5 there.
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
- These runs have a concurrency group of their own: GitHub drops a waiting job
  when another joins its group, so a shared one could drop Vova's flight. Either
  one declines to rent while the other has a machine.
- The script is picked from a list in the code. Its arguments travel as a JSON
  array in an environment variable, never pasted into a shell line.
- The log gets fixed sentences only, by the `PublicError` rule, the Island's.

## The work, in order

1. **`src/rental/`**, a new app under `backend`, extended by `island-backend`:
   - `scripts/lib/`: `runtime.ts` and `vast.ts` moved from `island-backend`, the
     address and boot-waiting half of its `desktop.ts`, and the Worker deploy
     from `flight.ts`. Label prefix, host kinds and limits become parameters.
   - `shared/lease/`: `release()` moved from the Island's room; `app/live/`: a
     Durable Object that is only a lease and its alarm. `backends/rental/`
     serves it.
   - The Island's tests pass unchanged but for import paths.
2. **The 403 after a deploy**, fixed for both: any request to the lease is
   retried on 403 alone, which means it never reached the lease.
3. **Credit and the decision**, pure functions with tests for every reason to
   fall back.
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
- **Paid**: `time:cube`, then `rehearse:tax` against its 31 minutes. The clocks
  of the two machines are compared first, since a rehearsal sets the page's
  clock from the runner's; more than 100 ms apart falls back to software.

## Vova's answers

1. **How much?** "whatever limit is available on vast.ai is good to spend, I
   don't hold more than $5 there and if at any point I realize that it runs out
   too fast, I'll just reconsider. But ofc the agents should apply common
   sense".
2. **Who may start a paid run?** An agent, when a task needs it, "without my
   approval", so `pnpm on:gpu` gets its line in `.claude/settings.json`.
3. **When software was used instead**, `time:cube` finishes and is labelled.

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

## Built differently, late

- A commit that has no `rented-browser.ts` is refused before a card is ordered,
  since it would draw in software beside a card being paid for.
- The check for a request that has gone stale while queued was not built: a run
  waits only behind another run of the same workflow, which ends within 75
  minutes.
