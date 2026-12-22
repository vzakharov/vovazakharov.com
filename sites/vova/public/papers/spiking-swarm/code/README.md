# Reproducing Fire and Forget

Work in `sites/vova/public/papers/spiking-swarm/code`. The logged measurements
are in `results.jsonl`, one JSON object per line. Keep a clean copy before
rerunning the experiments.

## Check the paper against the log

```sh
python3 report.py --check
```

This uses only the Python standard library. It checks the three table bodies and
both plot data files in `../generated`. It also checks that the three
ordinary-activation methods use matching seeds at each failure rate. The numbers
quoted in prose need a separate check.

## Repeat the experiments

Use Python 3.13 and the CPU build of PyTorch. From a clean checkout on Linux,
keep the virtual environment outside the directory served by the site.

```sh
python3.13 -m venv "$HOME/.venvs/spiking-swarm"
. "$HOME/.venvs/spiking-swarm/bin/activate"
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.16.0
python -m pip install -r requirements.txt
T=1 python dead.py 0.3 1
```

The last command downloads GPT-2 and the raw WikiText-2 splits at the revisions
in `gpt2.py`, then tests one failure mask. The tokenizer sees a long stream
before the code splits it into blocks. Only the blocks enter GPT-2. Once the
files are cached, `HF_HUB_OFFLINE=1` permits offline runs.

To check the headline comparison, run `dead.py 0.3` with seeds 1 through 5 and
run `live.py` once. For example, with a fresh output directory,

```sh
out=$(mktemp -d)
for seed in 1 2 3 4 5; do
  T=1 OUT="$out/dead.jsonl" python dead.py 0.3 "$seed"
done
T=1 OUT="$out/live.jsonl" python live.py
```

Each individual script appends to `OUT` if set. Compare the `exp=live` rows at
`share=0.3` with `exp=dead`, `k=3` at the same seed. The two values of `homeo`
select the fixed divisor (0) and recalibration (1). The control knows the true
mask. It has no heartbeat or failure detector to pay for.

For spikes, `settled.py` takes a seed and runs all three ways of listening at
30% dead. `swarm.py` takes `known=1` to average the survivors while messages are
in flight. Their rows carry `known=1` in the log.

To run everything, choose the number of simultaneous processes to fit memory.
Each loads its own model and uses one CPU thread. Start with one process if
memory is tight.

```sh
python run_all.py 1
python report.py
```

A successful full run replaces `results.jsonl`. From the repository root,
`pnpm content:tex vova` then rebuilds the PDF, reference list and plot images.
See `src/blog/scripts/render-tex.ts` for the TeX and Poppler tools.

## Reading the results

- `right` and `same` are fractions. The report converts them to percentages.
  `ppl` is perplexity. The first six 512-token test blocks give 3,066
  predictions. Timed runs score two 160-token blocks per seed, giving 318.
- `liars.py` circularly shifts activations within a block. The historical
  `hebb=1` rows say “Oja” in their names. The code uses batch covariance
  weighting and can read later positions through wraparound.
- `swarm.py` records each round as a count of unit updates and agreement rounded
  to four decimals. `per_neuron` divides the update count by the number of units
  and text tokens before replication, failure and delivery. Use the row’s final
  `same` for full precision.
- `exact.py` compares burst and layered logits on one short input. The `nudge`
  rows vary resting levels in the layered computation. Changes to libraries or
  CPU arithmetic can move a value across a rounding boundary. Compare the paired
  runs before drawing conclusions from small differences.
