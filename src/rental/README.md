# Renting a card

What rents a graphics card on Vast for half an hour at most, and lends its
browser to our drawing scripts. The Island's flights rent through the same code
with a launcher and a Worker of their own ([island-backend](../island-backend)).

```sh
pnpm on:gpu check                          # could a card be had now? rents nothing
pnpm on:gpu time:cube --against origin/main
pnpm on:gpu rehearse:attack
```

It runs the **pushed** `HEAD`, waits, and leaves what the script wrote in
`tmp/gpu/<run>/`. The scripts it takes are listed in
[`scripts.ts`](scripts/lib/scripts.ts).

**Read what drew it before reading anything else of a run.** `renderer.json`
there, the run's summary page and the script's own log all name it. With no card
to be had, the script runs in software and the reason is given. A run never
changes renderer halfway: a card lost midway fails it.

**`rehearse-after-merge.yml` rents through the same workflow, by itself**: one
card for each rehearsal that needs one, after every merge to `main` that can
reach the cube. Where there is no card it fails rather than draw in software.

## What it spends

The credit on the Vast account is the only limit across runs, and an agent may
start one without asking, so **send a script when a real card changes the answer
or saves a long wait**, not by habit. One run is one card under $0.50 an hour
for 30 minutes at most, installation included, so $0.25 plus traffic at the
worst. A script that needs longer on a card fails when the time is up.

**Runs started together each get a card of their own**, the cheapest the others
left. Start them all at once, each with its own `pnpm on:gpu`.

A run falls back to software when no eligible card is on offer or Vast declines
every order, when a flight has one, when the card's browser does not prove fit
to draw with, and when the credit is short or cannot be read. **The credit must
cover $0.25 for every card out, this run's included, and $0.25 to spare**: $1.50
for five at once. It is counted again once the machine is up, since runs started
together read it before any of them has ordered.

## How a rental ends

- **A Worker's alarm destroys the machine**, whatever becomes of GitHub. It is
  armed before any order is placed, and keeps asking until Vast lists the
  machine no more. One Worker, `gpu-runs`, holds an alarm for every card out,
  and each run publishes it anew, which leaves the others' alarms standing.
- **The workflow destroys it too**, in a step that always runs and fails unless
  the removal is confirmed. If that step fails, look at
  [Vast Instances](https://cloud.vast.ai/instances) for `gpu-run-<run ID>-…`.

Both know the machine by its label alone, so **never relabel one in Vast's
console**: it would count as gone and bill on.

## Where the secrets are

In the GitHub environment `island-flight`, as
[the Island's setup](../island-backend/README.md#one-time-setup) lists them.
`VAST_API_KEY` also needs `user_read` here, to read the credit. The code that
holds them is always `main`'s; a branch's code runs in steps given none. The two
do share a runner, so this guards against accidents and not against a hostile
branch, which the rule on who may dispatch keeps out.

The rented machine gets no key and no repository. Chrome alone runs there,
started over SSH with a key made for the run. Its pages' `localhost` is the
runner's, through the same connection, and nothing else of the runner is in
reach. The log is public: what goes wrong is told in the fixed words of a
`PublicError`, never in a provider's.
