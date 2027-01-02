"""Fit a small note-context network to partial energies and deviations in a local exposed passage."""

from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from torch import nn

from .model import KNOTS, H, features, partials, read_score


def measure(x, sr, notes):
    pitch = partials(notes)
    count = len(notes)
    fft_size = 8192
    amp = np.zeros((count, len(KNOTS), len(H)))
    detune = np.zeros_like(amp)
    wa = np.ones_like(amp)
    wf = np.ones_like(amp)
    for i, (start, off, n, v) in enumerate(notes):
        for j, t in enumerate(KNOTS):
            c = round((start + t) * sr)
            width = 0.032 if j == 0 else 0.058 if j == 1 else 0.097
            radius = round(width * sr / 2)
            if c - radius < 0 or c + radius > len(x):
                wa[i, j] = 0
                wf[i, j] = 0
                continue
            win = np.hanning(2 * radius)
            z = x[c - radius : c + radius] * win
            mag = np.abs(np.fft.rfft(z, n=fft_size)) * 2 / win.sum()
            f = np.arange(len(mag)) * sr / fft_size
            for k, fr in enumerate(pitch[i]):
                width_hz = fr * 0.007 + 8
                left = np.searchsorted(f, fr - width_hz)
                right = np.searchsorted(f, fr + width_hz)
                if left < 1 or right >= len(mag) or right <= left:
                    wa[i, j, k] = wf[i, j, k] = 0
                    continue
                p = left + np.argmax(mag[left:right])
                y = mag[p - 1 : p + 2]
                shift = np.clip(0.5 * (y[2] - y[0]) / (2 * y[1] - y[0] - y[2] + 1e-10), -0.5, 0.5)
                peak = (p + shift) * sr / fft_size
                amp[i, j, k] = mag[p] + 0.25 * (y[2] - y[0]) * shift
                detune[i, j, k] = peak / fr - 1
                rows = (
                    (notes[:, 0] < start + t + 0.027)
                    & (notes[:, 1] > start + t - 0.11)
                    & (np.arange(count) != i)
                )
                if rows.any():
                    dist = np.min(abs(pitch[rows] - fr))
                    wa[i, j, k] = np.clip((dist - 8) / (28 + fr * 0.01), 0.012, 1)
                if t > 0.35:
                    wa[i, j, k] *= 0.68
                wf[i, j, k] = (
                    wa[i, j, k]
                    * np.clip(amp[i, j, k] / 0.016, 0, 1)
                    * np.clip(1 - abs(peak - fr) / width_hz, 0, 1)
                )
    return amp, detune, wa, wf


def fit(audio, score, output, duration=11.75):
    if Path(output).suffix != ".npz" or Path(output).exists():
        raise ValueError("Choose a new .npz file")
    torch.set_num_threads(1)
    torch.manual_seed(9285)
    sr = sf.info(audio).samplerate
    target = sf.read(audio, frames=int(sr * duration), always_2d=True)[0].mean(axis=1)
    notes = read_score(score)
    notes = notes[notes[:, 0] + 0.12 < duration]
    if not len(notes) or not np.isfinite(target).all() or len(target) < int(sr * duration):
        raise ValueError("Expected an aligned recording and notes spanning the training interval")
    keys = np.unique(notes[:, 2])
    x = features(notes, keys)
    mag, dev, wa, wf = measure(target, sr, notes)
    target_mag = (20 * np.log10(np.maximum(mag, 1e-5)) + 49) / 11
    target_dev = np.clip(dev / 0.003, -1.7, 1.7)
    y = np.stack([target_mag, target_dev], axis=-1)
    w = np.stack([wa * (0.55 + np.clip(mag / 0.012, 0, 1)), wf * 0.9], axis=-1)
    a, b, c = map(torch.FloatTensor, [x, y, w])
    net = nn.Sequential(
        nn.Linear(a.shape[1], 40),
        nn.Tanh(),
        nn.Linear(40, 56),
        nn.Tanh(),
        nn.Linear(56, len(KNOTS) * len(H) * 2),
    )
    opt = torch.optim.AdamW(net.parameters(), lr=0.019, weight_decay=0.025)
    for step in range(250):
        if step == 160:
            opt.param_groups[0]["lr"] = 0.006
        out = net(a + torch.randn_like(a) * 0.009).view_as(b)
        err = ((out - b) ** 2 + 0.08).sqrt()
        loss = (err * c).mean() + 0.015 * torch.mean((out[:, 2:] + out[:, :-2] - 2 * out[:, 1:-1]) ** 2)
        loss += 0.02 * torch.mean((out[:, 1:, :, -1] - out[:, :-1, :, -1]) ** 2)
        loss += 0.014 * torch.mean(out[:, :, :, -1] ** 2)
        loss += 0.07 * torch.mean(torch.relu(out[:, 4:, :, 0] - out[:, 3:-1, :, 0] + 0.10) ** 2)
        opt.zero_grad()
        loss.backward()
        opt.step()
        if step % 150 == 0:
            print(step, float(loss.detach()), flush=True)
    params = {"keys": keys}
    for layer in range(3):
        params[f"w{layer}"] = net[layer * 2].weight.detach().numpy().T
        params[f"b{layer}"] = net[layer * 2].bias.detach().numpy()
    np.savez(output, **params)
    return params


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("audio")
    parser.add_argument("score")
    parser.add_argument("output")
    parser.add_argument("--duration", type=float, default=11.75)
    fit(**vars(parser.parse_args()))
