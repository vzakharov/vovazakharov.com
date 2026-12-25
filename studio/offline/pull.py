"""One picked C followed by two pull-offs on a fretted B string."""

import numpy as np

from .band import SR, hip, lop
from .interlude import START

TAU = 2 * np.pi


def modes(x, y, length, h):
    # Displacement and velocity projected onto the extended string. Put the
    # tail between the newly released fret and the lower finger back at rest.
    u = np.linspace(0, 1, 151)
    p = u * length
    shape = np.sin(np.pi * np.outer(u, h))
    geom = np.sin(np.pi * np.outer(p, h)) * (p <= 1)[:, None]
    return (
        shape.T @ (geom @ x) * 2 / (len(u) - 1),
        shape.T @ (geom @ y) * 2 / (len(u) - 1),
    )


def string(t, key, contact, player, low, rng):
    # Two positions on the same neck. Distance from the bridge at the
    # sounding fret changes as the finger holding the shorter length lifts.
    n = 36 if low else 19
    h = np.arange(1, n + 1)
    pick = rng.uniform(0.102, 0.174)
    sense = rng.uniform(0.159, 0.212)
    stiffness = rng.uniform(1.7e-5, 3.8e-5)
    y = np.zeros_like(t)
    vel = np.zeros(n)
    disp = np.zeros(n)
    last_f = None
    for j, k in enumerate(key):
        f = 440 * 2 ** ((k - 69 - 12 * int(low)) / 12)
        i = round(contact[j] * SR)
        b = min(len(t), round(contact[j + 1] * SR))
        u = t[i:b] - t[i]
        # Fixed string speed and magnetic pole positions.
        omega = TAU * f * h * np.sqrt(1 + stiffness * (h * h - 1))
        if last_f:
            ratio = last_f / f
            disp, vel = modes(disp, vel, ratio, h)
            # Fingertip snaps sideways as it leaves the old fret, driving the
            # new note from near the end. Mute only a portion of residual motion.
            disp *= 0.76
            vel *= 0.68
            p = 1 / ratio - rng.uniform(0.008, 0.025)
            strength = rng.uniform(0.27, 0.44)
        else:
            p = pick
            strength = 1
        triangular = 2 / (np.pi**2 * p * (1 - p)) * np.sin(np.pi * h * p) / (h * h)
        # A finite fingertip smooths the triangular displacement.
        triangular *= np.exp(-((h * (0.035 if j else 0.021)) ** 2))
        disp += strength * triangular
        vel += omega * triangular * rng.uniform(-0.1, 0.1)
        slope = (
            rng.uniform(1.43, 2.01)
            + h * rng.uniform(0.059, 0.102)
            + (h * f / 3270) ** 2
        )
        # The string flexes a little sharp at every release, then relaxes.
        cents = rng.uniform(3, 10) + (player - 0.5) * 5
        cents += rng.uniform(22, 56) * np.exp(-u / rng.uniform(0.018, 0.049))
        cents += (
            rng.uniform(12, 21)
            * np.sin(TAU * (u * rng.uniform(4.4, 6.1) + rng.random()))
            * (1 - np.exp(-u / 0.089))
        )
        cents += np.interp(u, np.arange(30) * 0.022, rng.normal(0, 4.5, 30))
        if j == 0:
            cents += rng.uniform(22, 31) * np.exp((u - u[-1]) / 0.022)
            cents += 23 * np.sin(u * 26 + 0.65) - 34 * np.exp(-u / 0.011)
        if j == 1:
            cents -= 56 * np.exp((u - u[-1]) / 0.012)
            cents += 44 * np.exp(-u / 0.014)
        if j == 2:
            cents += 71 * np.exp(-u / 0.023)
            cents += 14 * np.sin(u * 24 - 1.6)
            cents -= 20 * np.exp(-abs(u - 0.241) / 0.055)

        phi = np.cumsum(2 ** (cents / 1200)) / SR
        new_d = np.zeros(n)
        new_v = np.zeros(n)
        pole = sense * f / 523.25 * (2 if low else 1)
        for index, q in enumerate(omega):
            angle = q * phi
            d = np.exp(-u * slope[index])
            a = np.cos(angle) * d
            z = np.sin(angle) * d
            displacement = a * disp[index] + z * (vel[index] / q)
            velocity = -z * disp[index] + a * (vel[index] / q)
            # Velocity pickup, rolled off for a finite winding width.
            amount = (
                np.sin(np.pi * pole * h[index])
                * h[index] ** 0.58
                / (1 + (f * h[index] / 3200) ** 2)
            )
            y[i:b] += amount * (0.88 * velocity + 0.12 * displacement)
            new_d[index] = displacement[-1]
            new_v[index] = velocity[-1] * q
        disp, vel = new_d, new_v
        # A short scrape above the fret immediately precedes the pitch change.
        pre = hip(lop(rng.standard_normal(len(y)), 5700), 1020)
        y += (
            pre
            * (0.58 if not j else 0.073)
            * np.exp(-abs(t - contact[j] - 0.002) / (0.008 if not j else 0.005))
        )
        y += pre * (0.105 if not j else 0.023) * np.exp(-abs(t - contact[j]) / 0.032)
        if j:
            # The string rattles once against the new fret before it clears it.
            noise = hip(lop(rng.standard_normal(len(u)), 6600), 1720)
            y[i:b] += (
                noise
                * (0.049 + 0.14 * np.maximum(np.cos(phi * TAU * f) - 0.53, 0))
                * np.exp(-u / 0.022)
            )
        if j == 0:
            force = np.maximum(np.sin(phi * TAU * f) - 0.39, 0)
            rattle = hip(lop(rng.standard_normal(len(u)), 5600), 1200)
            y[i:b] += 0.59 * force * rattle * np.exp(-u / 0.071)
            y[i:b] += (
                0.063
                * np.sin(TAU * (u * 2430 - 8800 * u**2))
                * np.exp(-abs(u - 0.014) / 0.009)
            )
        last_f = f
    # Pull-off at the weak end of a vibration has less energy. Don't reset
    # attack transients or phase. Balance the smooth sustain between fingers.
    r = []
    for a, b, target in zip(contact, contact[1:], (0.022, 0.0094, 0.0072)):
        region = y[round((a + 0.04) * SR) : round((b - 0.05) * SR)]
        r.append(target / max(0.025, region.std()))
    fade = np.interp(
        t,
        [
            0,
            contact[1] - 0.03,
            contact[1] + 0.029,
            contact[2] - 0.033,
            contact[2] + 0.03,
            t[-1],
        ],
        np.repeat(r, 2),
    )
    age = t - contact[0]
    gate = 1 - np.exp(-np.maximum(0, age) / 0.0038)
    gate *= np.exp(-np.maximum(0, t - 0.993) / 0.029)
    gate *= np.minimum(1, np.maximum(0, (t[-1] - t) / 0.036))
    y *= gate * fade
    # Wound strings rattle in sympathy under the pick. The thumb brushes
    # their windings and lets them ring through the first pull-off.
    scrape = hip(lop(rng.standard_normal(len(y)), 5600), 1020)
    y += 0.0052 * scrape * np.exp(-abs(t - contact[0] + 0.009) / 0.023)
    y += 0.0013 * scrape * np.exp(-abs(t - contact[1] + 0.002) / 0.022)
    y += 0.0023 * scrape * np.exp(-abs(t - contact[2] - 0.004) / 0.019)
    stroke = np.maximum(0, t - contact[0])
    y += 0.0021 * scrape * np.exp(-stroke / 0.155) * np.clip(stroke / 0.009, 0, 1)
    if low:
        buzz = np.sin(TAU * 392 * stroke * (1 + 0.012 * np.exp(-stroke / 0.029)))
        y += 0.028 * buzz * np.exp(-stroke / 0.061)
    y += 0.016 * np.clip(28 * (y - 0.016), 0, 0.8) * scrape * np.exp(-stroke / 0.235)
    # The first pick draws more energy than subsequent releases.
    move = 0.83 + 0.19 * np.sin(t * rng.uniform(24, 36) + 1.55)
    return y * move * (0.77 + 0.86 * np.exp(-stroke / 0.126))


def play(dry, notes):
    out = dry.copy()
    notes = np.asarray(notes)
    if not notes.size:
        return out
    scale = notes[(notes[:, 0] > 128.1) & (notes[:, 0] < 129)]
    if list(scale[:, 2]) != [72, 71, 69] or not np.allclose(
        scale[:, 0], [128.174, 128.634, 128.87], rtol=0, atol=0.002
    ):
        return out
    i = round((128.12 - START) * SR)
    b = round((129.186 - START) * SR)
    if len(dry) < b:
        return out
    t = np.arange(b - i) / SR
    for p in (0, 1):
        rng = np.random.default_rng(8734 + p)
        y = np.zeros_like(t)
        for low in (False, True):
            # Lower double catches one string later, a little further from
            # the bridge. Both players share the attack grid.
            # Anticipate both descending notes as in strokes.play.
            contact = (
                np.array([0.054, 0.365, 0.688])
                + p * 0.011
                + int(low) * 0.007
                + rng.uniform(-0.005, 0.005, 3)
            )
            x = string(t, scale[:, 2], np.r_[contact, t[-1] + 1 / SR], p, low, rng)
            y += x * (1 if not low else 0.56)
        blend = np.interp(t, [0, 0.034, 1.010, 1.041], [0, 1, 1, 0])
        out[i:b, p] += blend * (y - out[i:b, p])
    return out
