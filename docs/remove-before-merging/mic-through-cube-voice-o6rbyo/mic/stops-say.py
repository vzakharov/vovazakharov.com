"""Says a vowel, a stop and the vowel again, many ways, in one row a voice: `stops-say.py <out dir>`."""
import json
import sys
from pathlib import Path

import numpy as np
from piper import PiperVoice, SynthesisConfig

out = Path(sys.argv[1])
SLOT = 1.2
VOICES = {
    "ru": ("tmp/voices/ru_RU-dmitri-medium.onnx", "аоуиэ", "птк", "{v}{c}{v}"),
    "en": ("tmp/voices/en_US-ryan-medium.onnx", ["ah", "oh", "oo", "ee", "eh"], "ptk", "{v} {c}{v}"),
}
for name, (model, vowels, stops, shape) in VOICES.items():
    voice = PiperVoice.load(model)
    rate = voice.config.sample_rate
    row, items = [], []
    for take in range(6):
        for v in vowels:
            for which, c in enumerate(stops):
                how = SynthesisConfig(length_scale=1.1 + 0.08 * (take % 3), noise_scale=0.5 + 0.1 * (take % 4), noise_w_scale=0.6)
                x = np.concatenate([a.audio_float_array for a in voice.synthesize(shape.format(v=v, c=c) + ".", how)])
                n = int(len(x) * 16000 / rate)
                spectrum = np.fft.rfft(x)
                y = np.fft.irfft(spectrum[: n // 2 + 1], n) * n / len(x)
                loud = np.flatnonzero(np.abs(y) > 0.03 * np.abs(y).max())
                y = y[max(0, loud[0] - 400) : loud[-1] + 800]
                slot = np.zeros(int(SLOT * 16000))
                y = y[: len(slot) - 3200]
                slot[1600 : 1600 + len(y)] = y
                row.append(slot)
                items.append({"vowel": v, "stop": which})
    x = np.concatenate(row).astype(np.float32)
    x += np.random.default_rng(1).normal(0, 1e-4, len(x)).astype(np.float32)
    x.tofile(out / f"{name}.f32")
    (out / f"{name}.json").write_text(json.dumps(items, ensure_ascii=False))
    print(name, len(items), "said,", len(x) / 16000, "s")
