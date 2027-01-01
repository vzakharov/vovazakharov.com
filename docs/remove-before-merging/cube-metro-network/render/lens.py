"""The game's lens over a rendering: its air, glow, tone, colour fringe, vignette and grain (src/cube/pages/cube/lens)."""
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

AIR = np.array([0.0044, 0.0048, 0.0033])  # floor 20's 0x0e0f0b, linear


def read(path):
    """The light and the depth of a multilayer EXR."""
    import OpenEXR

    with OpenEXR.File(path) as f:
        light = depth = None
        for part in f.parts:
            for name, channel in part.channels.items():
                if name.endswith('Combined') or name.endswith('Combined.RGBA') or name in ('RGBA', 'RGB'):
                    light = np.array(channel.pixels)[..., :3]
                if 'Depth' in name:
                    depth = np.array(channel.pixels)
    return light, depth if depth.ndim == 2 else depth[..., 0]


def through(light, depth, air=AIR, sight=45.0, exposure=1.1, glow=0.18, fringe=0.0035, vignette=0.42, grain=0.02, seed=1):
    """What the player sees of `light`, 0 to 1."""
    h, w = depth.shape
    far = 1 - np.exp(-np.clip(depth, 0, 500) / sight)
    im = light * (1 - far[..., None]) + air * far[..., None]
    bright = np.maximum(np.minimum(im, 12) - 0.8, 0)
    k = h / 720
    im = im + glow * sum(gaussian_filter(bright, (r * k, r * k, 0)) for r in (3, 10, 34)) * 0.6
    x = im * exposure
    x = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14)
    x = np.clip(x, 0, 1) ** (1 / 2.2)
    v, u = np.mgrid[:h, :w]
    dx, dy = (u - w / 2) / w, (v - h / 2) / h
    out = np.empty_like(x)
    for c, shift in enumerate((1, 0, -1)):
        r = 1 + shift * fringe * 4 * (dx**2 + dy**2)
        out[..., c] = map_coordinates(x[..., c], [(dy * r + 0.5) * h, (dx * r + 0.5) * w], order=1, mode='nearest')
    edge = np.clip((np.hypot(dx, dy) - 0.25) / 0.5, 0, 1)
    out *= (1 - vignette * edge * edge * (3 - 2 * edge))[..., None]
    out += np.random.default_rng(seed).normal(0, grain * 0.6, (h, w, 1))
    return np.clip(out, 0, 1)
