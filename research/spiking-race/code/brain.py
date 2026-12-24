"""Gemma 3 270M whose neurons talk in spikes, and the ways racers act on it.

A neuron here is one input of a layer's attention or MLP output projection. Its
distance from rest is rounded to whole spikes, plus or minus, each worth 1/15 of
its near-peak excursion. The first position is left alone: its activations run
far past everybody else's, and no game is played on it.
"""

import json
import os
import sys
import time

import pyarrow.parquet as pq
import torch
from huggingface_hub import hf_hub_download
from transformers import AutoModelForCausalLM, AutoTokenizer

torch.set_num_threads(int(os.environ.get("T", "2")))
torch.set_grad_enabled(False)
GEMMA = dict(
    pretrained_model_name_or_path="unsloth/gemma-3-270m",
    revision="edcf1fe394ee1168e7c5538afd104cfb1f7947e6",
)
tok = AutoTokenizer.from_pretrained(**GEMMA)
model = AutoModelForCausalLM.from_pretrained(**GEMMA, dtype=torch.float32).eval().requires_grad_(False)
layers = model.model.layers
sites = [p for q in layers for p in (q.self_attn.o_proj, q.mlp.down_proj)]
width = [p.in_features for p in sites]
edge = [sum(width[:i]) for i in range(len(width) + 1)]
TOTAL = edge[-1]
# The gates: the MLP neurons, one site per layer, which is what racers cross.
GATES = range(1, len(sites), 2)
gated = torch.cat([torch.full((w,), i in GATES) for i, w in enumerate(width)])
# How many race together for one word.
TEAM = 22
started = time.time()


def book():
    f = hf_hub_download(
        "Salesforce/wikitext",
        "wikitext-2-raw-v1/test-00000-of-00001.parquet",
        repo_type="dataset",
        revision="b08601e04326c79dfdd32d625aee71d232d685c3",
    )
    return "".join(pq.read_table(f)["text"].to_pylist())


BOOK = book()


def enc(text):
    return torch.tensor([[tok.bos_token_id] + tok(text, add_special_tokens=False).input_ids])


def word(text):
    """The one token that says ` text`."""
    (token,) = tok(text, add_special_tokens=False).input_ids
    return token


def passage(start, chars):
    return enc(BOOK[start:][:chars])


TITLE = enc("There's something inside me")
hooks = [None] * len(sites)


def tap(i):
    return lambda _, a: (hooks[i](a[0]),) if hooks[i] else None


for i, p in enumerate(sites):
    p.register_forward_pre_hook(tap(i))


def calibrate():
    """Every neuron's rest and the size of its spike, on text only the last place in steer.py reads as well."""
    seen = [[] for _ in sites]
    for i in range(len(sites)):
        hooks[i] = lambda a, i=i: (seen[i].append(a[0, 1:].clone()), a)[1]
    for j in range(5):
        model(passage(400_000 + 30_000 * j, 1800), logits_to_keep=1)
    seen = [torch.cat(s) for s in seen]
    rest = [s.mean(0) for s in seen]
    peak = [(s - r).abs().kthvalue(int(len(s) * 0.999), 0).values for s, r in zip(seen, rest)]
    return rest, [(p / 15).clamp_min(1e-6) for p in peak]


rest, theta = calibrate()


def spiking(extra=None, slack=None, record=None):
    """Make every neuron send spikes, plus `extra` ones from the last position's.

    `extra` and `slack` are [1, TOTAL], `slack` carrying the gradient that says
    what one more spike of each neuron would do. `record` collects how many each
    sent, one tensor per site.
    """

    def site(i):
        def send(a):
            n = (a - rest[i]) / theta[i]
            n = n + (n.round() - n).detach()
            if record is not None:
                record.append(n[0, -1].detach().clone())
            for e in (extra, slack):
                if e is not None:
                    more = torch.zeros_like(n)
                    more[:, -1] = e[:, edge[i] : edge[i + 1]]
                    n = n + more
            return torch.cat([a[:, :1], (rest[i] + theta[i] * n)[:, 1:]], 1)

        return send

    for i in range(len(sites)):
        hooks[i] = site(i)


def ordinary():
    for i in range(len(sites)):
        hooks[i] = None


def last(x):
    return model(x, logits_to_keep=1).logits[:, -1]


def chances(x):
    """How likely every token is after `x`, with nobody racing."""
    spiking()
    return last(x)[0].softmax(-1)


def unraceable(s):
    """A token no run ends at: blank, a line break, markup or outside ASCII."""
    return "\n" in s or not s.strip() or "<" in s or not s.isascii()


def sent(x):
    """How many spikes each neuron sends for the word after `x`, and that word."""
    record = []
    spiking(record=record)
    said = last(x)[0].argmax()
    return torch.cat(record), said


def pull(x, target, extra=None):
    """What one more spike of every neuron does for `target` against the likeliest word."""
    with torch.enable_grad():
        slack = torch.zeros(1, TOTAL, requires_grad=True)
        spiking(extra, slack)
        logits = last(x)[0]
        (help_,) = torch.autograd.grad(logits[target] - logits.max(), slack)
    return help_[0], logits.detach()


def aimed(worth):
    """Where a team rides: in every layer, its racers at the gates of the most `worth`, one at each."""
    return torch.cat([edge[i] + worth[edge[i] : edge[i + 1]].topk(TEAM).indices for i in GATES])


def held_out(n):
    """The first `n` passages of those that no race, lesson or calibration reads."""
    return [passage(700_000 + 40_000 * i, 1500) for i in range(n)]


HELD = held_out(3)


def surprise(spikes=True):
    """Bits per character on text nobody raced on or taught."""
    spiking() if spikes else ordinary()
    nats = sum(model(x, labels=x).loss.item() * (x.shape[1] - 1) for x in HELD)
    return nats / 0.693147 / (1500 * len(HELD))


def go_on(x, n):
    """`x` and the `n` words the brain says after it, each the likeliest."""
    spiking()
    for _ in range(n):
        x = torch.cat([x, last(x).argmax(-1)[None]], 1)
    return x


def speak(x=TITLE, n=16):
    return tok.decode(go_on(x, n)[0, 1:])


def show(**row):
    """Print one measurement and, where `OUT` names a file, append it there as JSON."""
    line = json.dumps(row)
    if out := os.environ.get("OUT"):
        with open(out, "a") as f:
            f.write(line + "\n")
    print(f"{line}  [{time.time() - started:.0f}s]", flush=True)


def options(**defaults):
    """`key=value` arguments over their defaults, each read as its default's type."""
    given = dict(a.split("=", 1) for a in sys.argv[1:])
    if unknown := given.keys() - defaults.keys():
        raise SystemExit(f"Unknown options {sorted(unknown)}; there are {sorted(defaults)}")
    return {k: type(v)(given.get(k, v)) for k, v in defaults.items()}
