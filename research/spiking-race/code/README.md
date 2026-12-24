# Reproducing There's Something Inside Me

Work in `research/spiking-race/code`. The logged measurements are in
`results.jsonl`, and the races the demo's bots drove in `bots.jsonl`, one JSON
object per line. Keep a clean copy before rerunning the experiments.

## Check the paper against the logs

```sh
python3 report.py --check
```

This uses only the Python standard library. It checks every table body and plot
data file in `../generated`. The numbers quoted in prose need a separate check:
run it without `--check` and it prints them.

## Repeat the experiments

Use Python 3.13 and the CPU build of PyTorch. On Linux, from a clean checkout:

```sh
python3.13 -m venv "$HOME/.venvs/spiking-race"
. "$HOME/.venvs/spiking-race/bin/activate"
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.16.0
python -m pip install -r requirements.txt
T=1 python steer.py count=1
```

The last command downloads Gemma 3 270M and the raw WikiText-2 test split at the
revisions in `brain.py`, then finds how many extra spikes turn the next word of
one passage into the runner-up, and into a full stop. Once the files are cached,
`HF_HUB_OFFLINE=1` permits offline runs. Each script's docstring lists its
options, which are given as `name=value`. It prints its rows, and appends them
to the file `OUT` names if that is set.

To run everything, choose the number of simultaneous processes to fit memory.
Each loads its own model and uses one CPU thread.

```sh
python run_all.py 1
python report.py
```

A successful full run replaces `results.jsonl`, and `only=wear,route` reruns
those scripts alone, replacing their rows. `only=toll` reruns just the runs that
set `toll`. A choice that brings back fewer rows of an experiment than are
logged is refused, once its runs are done.

The `Research runs` workflow spreads the experiments over GitHub's runners
instead of one machine's cores. From the repository root, dispatch it and gather
what it uploaded:

```sh
gh workflow run research-runs.yml --ref "$(git branch --show-current)" -f only=wear,route
gh run download <run-id> --dir tmp/rows
python research/spiking-race/code/run_all.py only=wear,route rows=tmp/rows
```

The demo's side needs the site instead, set up as the repository's `README.md`
says. From the repository root,

```sh
pnpm measure:tsim
```

has the bots race and replaces `bots.jsonl`, and

```sh
pnpm shoot:tsim
```

retakes the pictures in `../shots`. Finally, `pnpm content:tex vova` rebuilds
what the site serves of the paper.

`words.py` and `paths.py` write what the demo races through: the words, then the
neurons, spikes and wires for every sentence those make, with the lessons taught
on the way. The second takes about half an hour, and is run again whenever the
first changes the words. Given `nudge`, it only measures.

## Reading the results

- `spikes` counts both kinds. `per_tick` has one entry per tick. From tick
  `fixed` on, counted from zero, the likeliest word no longer changes.
- `traffic.py` starts a word from silence, or from the counts the previous word
  settled at. `need` is how far behind its target a unit has to be before it
  sends, in spikes.
- `steer.py` logs the smallest `team` that works, in extra spikes. In a `stops`
  row, `after` is the word the full stop would follow.
- `bent` counts the laps on which racers changed the word, `reached` those on
  which the word a team wanted became the likeliest, and `taught` the lessons
  over all laps so far. `fond` is the chance that the word after the opening
  phrase is one of the friends' favorites.
- In a team's row, `paths` counts the gates it has used at least 1, 5, 20 and 50
  times. `traffic` is how many spikes one of those sends on the opening phrase,
  `calm` how many it sent there before the first race, and `spikes` how many all
  units send.
- `route.py` teaches one word over and over, and `chance` is how likely it has
  become. `road` is how many spikes each of the gates sends that would help the
  word most, and `quiet` the same for those that sent none at the start.
  `road_else` and `quiet_else` are what the best gates for the other words in
  the run send, which nobody taught the model. `ranks` is the stretch of the
  model's list of likeliest words that the word was drawn from.
- An `evenly` row is a `wear` row whose racers pick evenly from that many of the
  likeliest words.
- A `circles` row is about the last 20 words of a text that runs 40 words past
  the opening phrase. `own` is how alike the gates' spikes for each of them are
  to those for whichever earlier word they resemble most, as a cosine averaged
  over the 20, in what the model says by itself after the opening phrase.
  `ordinary` is the same for six passages it reads.
- In a `toll` row, spikes hold racers up: a gate that sends n of them takes 1 +
  `toll` × n times as long as a clear one. `time` is how long the words so far
  have lasted, in runs through clear gates.
- A `toll` row with `wins` above 0 has a team racing beside everyone, at odds
  that would win it that share of the words if nothing held anybody up. With
  `looks` at 0 the team does not see the traffic. `won` counts the words it did
  win, `team_taught` the lessons it gave, and `team_took` adds up how many
  words' time its runs took, all over the laps so far.
- A `nudge` row is for `places` of the demo's sentences: `new` and `lost` are
  the shares of its strands that lessons at the learning rate `eta` add and
  remove.
- A run gives the same rows again only on the same kind of processor. On
  another, numbers round differently from the first measurement on and the run
  takes its own path, so compare means over seeds rather than rows.
- `seconds` in `bots.jsonl` is race time, not the computer's.
