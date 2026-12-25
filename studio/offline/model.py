"""Neural harmonic envelopes for single-note picked instruments. Fit on exposed MIDI, render anywhere."""

import json
from pathlib import Path

import numpy as np

KNOTS = np.array([0.016, 0.040, 0.080, 0.135, 0.21, 0.29, 0.39, 0.51, 0.65, 0.79, 0.93])
H = np.arange(1, 21)


def read_score(filename):
    return np.array([json.loads(s) for s in Path(filename).read_text().splitlines() if s.strip()])


def features(notes, keys):
    onset, _off, key, velocity = notes.T
    weights = np.exp(-2 * np.abs(key[:, None] - keys[None, :]))
    weights /= weights.sum(1, keepdims=True)
    gap = np.r_[0.9, np.diff(onset)]
    prev = np.r_[key[0], key[:-1]]
    nxt = np.r_[key[1:], key[-1]]
    return np.column_stack(
        (
            weights,
            0.085 * np.clip((velocity - 93) / 19, -0.82, 1.22),
            0.02 * np.clip((key - prev) / 8, -1, 1),
            0.02 * np.clip((nxt - key) / 8, -1, 1),
            0.09 * np.clip((gap - 0.33) * 3, 0, 1),
        )
    )


def base_frequency(key):
    return 440 * 2 ** ((key - 69) / 12)


def partials(notes):
    f0 = base_frequency(notes[:, 2, None])
    return f0 * H * (1.002 + 0.00012 * (247 / f0) ** 2.4 * (H**2 - 1))


def predict(model, notes):
    x = features(notes, model["keys"])
    for layer in range(3):
        x = x @ model[f"w{layer}"] + model[f"b{layer}"]
        if layer < 2:
            x = np.tanh(x)
    a = x.reshape(len(notes), len(KNOTS), len(H), 2)
    return 10 ** ((a[:, :, :, 0] * 11 - 49) / 20), 1 + a[:, :, :, 1] * 0.003
