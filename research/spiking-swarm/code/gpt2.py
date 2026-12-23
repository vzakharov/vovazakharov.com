"""GPT-2 with its MLP neurons and attention heads hosted by fallible 'machines'.

A machine holds 64 MLP neurons, or one attention head, of one layer. Every such
unit can be lesioned; the embeddings cannot.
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
G = 64
GPT2 = dict(
    pretrained_model_name_or_path="openai-community/gpt2",
    revision="607a30d783dfa663caf39e06633721c8d4cfcd7e",
)
tok = AutoTokenizer.from_pretrained(**GPT2)
model = AutoModelForCausalLM.from_pretrained(**GPT2).eval()
# The outgoing weights of each bunch of units, two per layer.
sites = [p for b in model.transformer.h for p in (b.mlp.c_proj, b.attn.c_proj)]
width = [p.weight.shape[0] for p in sites]
ngroups = [w // G for w in width]


def text(split, n, L=512, skip=0):
    f = hf_hub_download(
        "Salesforce/wikitext",
        f"wikitext-2-raw-v1/{split}-00000-of-00001.parquet",
        repo_type="dataset",
        revision="b08601e04326c79dfdd32d625aee71d232d685c3",
    )
    rows = pq.read_table(f)["text"].to_pylist()[:3000]
    ids = tok("".join(rows), return_tensors="pt").input_ids[0]
    return ids[skip : skip + n * L].view(n, L)


def hosts(k, hit, seed):
    """sound[site][copy, unit]: which copies sit on a machine the failure missed."""
    g = torch.Generator().manual_seed(seed)
    return [(torch.rand(k, n, generator=g) >= hit).repeat_interleave(G, 1) for n in ngroups]


fns = [None] * len(sites)


def make_hook(i):
    return lambda mod, a: (fns[i](a[0]),) if fns[i] else None


for i, p in enumerate(sites):
    p.register_forward_pre_hook(make_hook(i))


def setf(fs):
    for i in range(len(sites)):
        fns[i] = fs[i] if fs else None


def evaluate(x, ref=None):
    nll, top = 0.0, []
    for b in x.split(3):
        lg = model(b).logits[:, :-1]
        nll += torch.nn.functional.cross_entropy(
            lg.reshape(-1, lg.shape[-1]), b[:, 1:].reshape(-1), reduction="sum"
        ).item()
        top.append(lg.argmax(-1))
    top = torch.cat(top)
    y = x[:, 1:]
    return dict(
        ppl=float(torch.tensor(nll / y.numel()).exp()),
        acc=(top == y).float().mean().item(),
        same=1.0 if ref is None else (top == ref).float().mean().item(),
        top=top,
    )


def run_only(x):
    for b in x.split(3):
        model.transformer(b)


def show(name, r, **facts):
    """Print one measurement and, where `OUT` names a file, append it there as JSON."""
    if out := os.environ.get("OUT"):
        row = dict(name=name, **facts, right=r["acc"], same=r["same"], ppl=r["ppl"])
        with open(out, "a") as f:
            f.write(json.dumps(row) + "\n")
    print(
        f"{name:50s} ppl {r['ppl']:9.1f}  right {100 * r['acc']:5.1f}%"
        f"  same-as-healthy {100 * r['same']:5.1f}%",
        flush=True,
    )


test = text("test", 6)
