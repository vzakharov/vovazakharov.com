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
those scripts alone, replacing their rows.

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

`words.py` is no measurement. It writes the word list the demo races for.

## Reading the results

- `spikes` counts both kinds. `per_tick` has one entry per tick. From tick
  `fixed` on, counted from zero, the likeliest word no longer changes.
- `traffic.py` starts a word from silence, or from the counts the previous word
  settled at. `need` is how far behind its target a unit has to be before it
  sends, in spikes.
- `steer.py` logs the smallest `team` that works, in extra spikes. In a `stops`
  row, `after` is the word the full stop would follow.
- `bent` counts the laps on which racers changed the word, and `taught` the
  gates taught over all laps so far. `fond` is the chance that the word after
  the opening phrase is one of the friends' favorites.
- `route.py` compares gates that are raced on every lap with `spared` ones,
  which were as silent at the start. `away` is the traffic of the raced gates on
  unrelated text. In a `redrawn route` row, every lesson came in freshly drawn
  directions.
- A `shut` row, or a `shut route` one, is a run where a gate carrying more than
  `shut` times its usual traffic lets no racer in (`closing.py`). `closed`
  counts the shut gates, among the raced ones for a route, and `moves` the times
  its racers moved on to another gate.
- A run gives the same rows again only on the same kind of processor. On
  another, numbers round differently from the first measurement on and the run
  takes its own path, so compare means over seeds rather than rows.
- `seconds` in `bots.jsonl` is race time, not the computer's.
