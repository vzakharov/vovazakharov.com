# Relay 1 — GPU-heavy scripts on a rented vast.ai card

## Standing constraints

Vova has not written in this session. These came in the opening brief, written
by the agent of the session that started this one:

- "It sets no spending limit and does not approve any particular rental, and the
  approval given in the other session covered one run that is already spent. So
  ask Vova what may be spent and who or what may start a paid run, keep working
  on everything that does not depend on the answer, and rent nothing until Vova
  has answered."
- "The auto-mode classifier refused the paid dispatch until Vova approved it in
  an explicit message. Expect the same, and ask rather than look for a way around
  it."
- "print no key, no URL holding a key, and no raw provider answer. No provider
  key goes to the rented machine. Every rental needs a hard time limit and a
  confirmed removal, including when the job fails."
- "A run must say plainly which renderer it used, and why it fell back when it
  did, so a software timing is never read as a real card's."
- Branch `claude/wizardly-hypatia-0wvm4u` is reference only, "never to be merged
  as is"; its commit 16376bfae1 "waits for Vova's answer in the other session:
  leave it alone".

## The conversation

1. **Opening brief, from another session, not typed by Vova here.** It asks to
   let the GPU-heavy scripts run on a rented vast.ai card when one is available
   and there is enough credit, else in software, taken through `/task`. It quotes
   Vova, from that other session: "let's start a side session to have this
   gpu-heavy stuff run on vast.ai when available/enough funds".
   - **Agent:** wrote the plan, opened draft PR #370, and stopped at the approval
     gate. Asked three questions, each with (a) recommended: how much a month ($5
     / $10 / other), who may start a paid run (an agent within the limit / an
     agent asking each time / only Vova), and what a timing run does without a
     card (finish, labelled as software / fail).
2. **Background timings finished** (no operator message).
   - **Agent:** corrected the plan with them and repeated the questions
     (verbatim in Last agent turn).

## Intent

One command that runs a drawing script on a real card as an ordinary thing, with
spending bounded, and today's software renderer when no card can be had.

## Decisions

- **Stopped for Vova rather than building on**, since the work costs far more
  than the plan and moving the whole script to the rental instead of the browser
  would be a rewrite. The recommendations are in the plan, awaiting him.
- **Only the browser moves to the rental**, over SSH, by the one `launch()` in
  `src/scene/scripts/lib/cdp.ts`. The plan argues it against the alternative.
- **The monthly limit ships as $0**, so merging cannot start any spending.

## Errors and dead ends

- A script killed by `timeout` leaves its `next dev` server running, and the
  next one then fails in seconds. That spoiled the timings of `beings:cube` and
  `rehearse:rooms`; `shoot:island` failed for want of `--set` or `--shot`. None
  of the three has been timed.
- In this container `no_proxy` covers 169.254.0.0/16, so a `curl` test of the
  SOCKS restriction goes around the proxy unless given `--noproxy ''`.
- `gh pr create` is refused here; the PR was opened with `gh api …/pulls`.

## State

- Branch `claude/rented-gpu-scripts`, clean and pushed; draft PR #370 on `main`,
  its only comment the squash proposal. No source file is changed.
- Plan: `docs/plans/rented-gpu-scripts.draft.do-not-implement.md`, not approved.
- Nothing is running, rented, scheduled or subscribed to.
- The parent session has been told that the work waits for Vova.
- Estimate for this session, planning alone: 3 h senior architect, 2 h senior
  graphics-programmer. The build is for the session that does it to estimate.

## Pointers

- The plan has the design, the order of work and the measured times.
- `src/island-backend/scripts/lib/{vast,flight,desktop,runtime}.ts` and
  `src/island-backend/entities/room/model/{rental,island-room}.ts`: the rental
  code to be shared.
- The earlier paid run: Actions run 52790011510; the 403 is in 52789243206. Read
  either with `gh api repos/vzakharov/vovazakharov.com/actions/runs/<id>/jobs`.
- The SSH trial lived in `tmp/gpu/spike.{sh,ts}`, which is not committed: a local
  `sshd`, Chrome with `--proxy-server=socks5://…` and
  `--proxy-bypass-list=<-loopback>`, and `ssh -R <port>` with
  `PermitRemoteOpen=localhost:* 127.0.0.1:*`.
- Vast's own CLI prints `credit` beside `balance` from the user endpoint; the
  API docs list only `balance`. Reading it needs the `user_read` permission.
- This session: https://claude.ai/code/session_01WLCYzyUHkpia9V1CjvTShm
- The one that started it:
  https://claude.ai/code/session_01WLCYzz3M6YUTYYxhYVMTGs

## Next step

Wait for the operator. Pending from Vova: a go-ahead on the plan, and the three
questions above. On a go-ahead, `/go`; without an answer on money the build can
still go ahead, with the limit left at $0 and nothing rented.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

````text
Two of those failures lasted only 5 seconds, which looks like something I left running rather than a result. Checking before any of it goes in the plan.

The timings are in, and they changed the plan in two places, both pushed to [PR #370](https://github.com/vzakharov/vovazakharov.com/pull/370):

- **`scenes:cube` is now on the list to send.** It took 71 seconds a picture here and had three after five minutes. I'd had it down as not worth sending.
- **The site gets built before a card is rented.** The build took four and a half minutes here, too long to pay a graphics card to watch.

The mushroom playthrough was still on its first of five screens after five minutes, so it stays "likely".

`beings:cube`, `rehearse:rooms` and `shoot:island` have no timing. A dev server left over from my own timing run blocked the first two, and I started the third without telling it what to shoot. I've stopped that server.

The three questions still stand, and nothing has been rented. To build it, start a new session with this, or say "go ahead" here:

```
/go claude/rented-gpu-scripts
```
````
