"""The surfaces of the renderings: pictures painted in numpy, a few metres each, and the Blender materials over them.

Colours are linear, and those of today's floors are the game's own (metro-platform.ts, open-plan.ts). A picture is
height x width x 4, its fourth channel being relief, 0 deep to 1 proud, and its bottom row is its first.
"""
import bpy
import numpy as np

PX = 300  # picture points a metre
rng = np.random.default_rng(20)


def noise(h, w, fall=1.6, seed=0):
    """Cloudy noise, 0 to 1, that repeats without a seam."""
    r = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(h)[:, None] * h, np.fft.rfftfreq(w)[None] * w)
    f[0, 0] = 1
    n = np.fft.irfft2(np.fft.rfft2(r.standard_normal((h, w))) / f**fall, (h, w))
    lo, hi = np.percentile(n, [1, 99])
    return np.clip((n - lo) / (hi - lo), 0, 1)


def ground(wide, high, rgb):
    im = np.ones((int(high * PX), int(wide * PX), 4), np.float32)
    im[..., :3] = rgb
    y, x = np.mgrid[: im.shape[0], : im.shape[1]] / PX
    return im, x, y


def courses(im, x, y, wide, high, where, rgb, vary=0.12, gap=0.006, bond=True, gone=0.0, under=(0.06, 0.055, 0.05)):
    """Tiles, bricks or flags of one size over the part `where`, each its own shade; `gone` of them have fallen."""
    row = np.floor(y / high).astype(int)
    u = x + (row % 2) * wide / 2 * bond
    col = np.floor(u / wide).astype(int) % int(round(x.max() / wide))
    shade = np.random.default_rng(3).uniform(1 - vary, 1 + vary, (row.max() + 1, col.max() + 1))[row, col]
    lost = np.random.default_rng(4).uniform(0, 1, (row.max() + 1, col.max() + 1))[row, col] < gone
    joint = (u % wide < gap) | (y % high < gap)
    for c in range(3):
        im[..., c] = np.where(where, np.where(lost, under[c], np.where(joint, 0.35 * rgb[c], rgb[c] * shade)), im[..., c])
    im[..., 3] = np.where(where, np.where(lost, 0, np.where(joint, 0.55, 1)), im[..., 3])


def station_wall(gone=0.0):
    """Floor 20 as the game draws it: cream tiles over a maroon dado, a red frieze with blank name plates."""
    im, x, y = ground(5, 2.5, (0.5, 0.47, 0.35))
    courses(im, x, y, 0.2, 0.1, y >= 0.93, (0.5, 0.47, 0.35), gone=gone)
    courses(im, x, y, 0.2, 0.1, y < 0.9, (0.13, 0.028, 0.025), gone=gone / 2)
    im[(y >= 0.9) & (y < 0.93)] = (0.02, 0.02, 0.02, 1)
    im[y >= 2.06] = (0.42, 0.02, 0.025, 1)
    im[(y >= 2.05) & (y < 2.065)] = (0.02, 0.02, 0.02, 1)
    im[(np.abs(x % 2.5 - 1.25) < 0.7) & (np.abs(y - 2.18) < 0.075)] = (0.5, 0.47, 0.35, 1)
    return im, (5, 2.5)


def marble_wall():
    """Grey-veined slabs to the ceiling over a dark plinth, as the Moscow metro has them."""
    im, x, y = ground(5, 2.5, (0.6, 0.55, 0.47))
    h, w = x.shape
    a, b = noise(h, w, 1.7, 1), noise(h, w, 1.9, 2)
    slab = np.floor(x / 1.25).astype(int)
    a = np.take_along_axis(a, (np.arange(w)[None] + slab * 211) % w, 1)
    vein = np.exp(-np.abs(np.sin((a * 3.2 + b) * np.pi * 2)) * 9)
    for c, k in enumerate((0.42, 0.5, 0.52)):
        im[..., c] *= (1 - k * vein) * (0.82 + 0.3 * b) * (1 + 0.05 * (slab % 2))
    plinth = y < 0.3
    im[plinth, :3] = (np.array([0.075, 0.03, 0.022])[None] * (0.6 + 1.1 * a[plinth][:, None]))
    im[(x % 1.25 < 0.005) | (np.abs(y - 0.3) < 0.004), :] = (0.1, 0.09, 0.075, 0.4)
    im[(y > 2.02) & (y < 2.1)] = (0.3, 0.17, 0.05, 1)
    return im, (5, 2.5)


def concrete_wall(band=True):
    """Concrete showing the boards it was poured against, tie holes, and one enamel band."""
    im, x, y = ground(5, 2.5, (0.25, 0.245, 0.235))
    h, w = x.shape
    board = np.floor(y / 0.125).astype(int)
    shade = np.random.default_rng(5).uniform(0.84, 1.1, 21)[board]
    im[..., :3] *= (shade * (0.75 + 0.45 * noise(h, w, 1.5, 6)))[..., None]
    im[..., 3] = np.where(y % 0.125 < 0.006, 0.4, 0.8 + 0.2 * noise(h, w, 0.9, 7))
    hole = np.hypot(x % 1.25 - 0.625, y % 1.25 - 0.625) < 0.022
    im[hole] = (0.04, 0.04, 0.04, 0)
    if band:
        im[(y > 1.32) & (y < 1.52)] = (0.62, 0.13, 0.015, 1)
        im[(np.abs(x % 2.5 - 1.25) < 0.6) & (y > 1.35) & (y < 1.49)] = (0.72, 0.7, 0.64, 1)
    return im, (5, 2.5)


def tunnel_wall():
    """Sooted brick."""
    im, x, y = ground(4.5, 3.6, (0.1, 0.075, 0.06))
    courses(im, x, y, 0.225, 0.075, y >= 0, (0.115, 0.082, 0.064), vary=0.4, gap=0.011)
    im[..., :3] *= (0.35 + 0.9 * noise(*x.shape, 1.4, 8))[..., None]
    return im, (4.5, 3.6)


def flags(side=0.6, rgb=(0.19, 0.19, 0.2), other=None, gap=0.006, vary=0.1):
    """Square flags; with `other`, a chequer of the two."""
    n = 8
    im, x, y = ground(side * n, side * n, rgb)
    courses(im, x, y, side, side, y >= 0, rgb, vary=vary, gap=gap, bond=False)
    if other is not None:
        odd = (np.floor(x / side) + np.floor(y / side)) % 2 == 1
        im[odd, :3] *= np.array(other) / np.array(rgb)
    im[..., :3] *= (0.8 + 0.4 * noise(*x.shape, 0.8, 9))[..., None]
    return im, (side * n, side * n)


def office_wall():
    """Floor 2's pinstriped sage paper over a black skirting."""
    im, x, y = ground(2.4, 2.5, (0.3, 0.37, 0.25))
    im[x % 0.12 < 0.008, :3] *= 0.6
    im[y < 0.1] = (0.015, 0.015, 0.015, 1)
    return im, (2.4, 2.5)


def office_ceiling():
    im, x, y = ground(2.5, 2.5, (0.5, 0.51, 0.46))
    im[..., :3] *= (0.86 + 0.2 * noise(*x.shape, 0.4, 10))[..., None]
    edge = np.minimum(x % 0.625, y % 0.625) < 0.02
    im[edge] = (0.6, 0.6, 0.56, 0.3)
    return im, (2.5, 2.5)


def picture(path, part=None):
    """A picture file as a surface one metre square, its colours made linear."""
    from PIL import Image

    im = Image.open(path).convert('RGB')
    if part:
        im = im.crop(part)
    a = np.asarray(im, np.float32)[::-1] / 255
    a = np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    return np.dstack([a, np.ones(a.shape[:2], np.float32)]).astype(np.float32), (1, 1)


def _nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    out, body = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfPrincipled')
    link = m.node_tree.links.new
    link(body.outputs[0], out.inputs[0])
    return m, n, link, body


def _math(n, link, op, a, b, clamp=False):
    k = n.new('ShaderNodeMath')
    k.operation, k.use_clamp = op, clamp
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)):
            k.inputs[i].default_value = v
        else:
            link(v, k.inputs[i])
    return k.outputs[0]


def surface(name, art, rough=0.5, relief=0.002, metal=0.0, soot=0.4, high=0.0, wet=0.0):
    """A painted or plain surface under grime.

    `art` is a picture with its size in metres, or a colour. `soot` is how dark the grime gets in its patches and
    `high` how much darker the last metre under the ceiling is; `wet` is the share under puddles.
    """
    m, n, link, body = _nodes(name)
    where = n.new('ShaderNodeNewGeometry').outputs['Position']
    cloud = n.new('ShaderNodeTexNoise')
    cloud.inputs['Scale'].default_value, cloud.inputs['Detail'].default_value = 0.9, 7
    link(where, cloud.inputs['Vector'])
    patch = _math(n, link, 'MULTIPLY_ADD', cloud.outputs[0], 2.6, False)
    patch.node.inputs[2].default_value = -0.8
    patch.node.use_clamp = True
    keep = _math(n, link, 'SUBTRACT', 1.0, _math(n, link, 'MULTIPLY', patch, soot))
    if high:
        split = n.new('ShaderNodeSeparateXYZ')
        link(where, split.inputs[0])
        rise = _math(n, link, 'SUBTRACT', split.outputs[2], 1.3, True)
        keep = _math(n, link, 'MULTIPLY', keep, _math(n, link, 'SUBTRACT', 1.0, _math(n, link, 'MULTIPLY', rise, high)))
    tint = n.new('ShaderNodeVectorMath')
    tint.operation = 'SCALE'
    link(keep, tint.inputs['Scale'])
    if isinstance(art[0], np.ndarray):
        im, (w, h) = art
        pic = bpy.data.images.new(name, im.shape[1], im.shape[0], alpha=True, float_buffer=True)
        pic.colorspace_settings.name, pic.alpha_mode = 'Non-Color', 'CHANNEL_PACKED'
        pic.pixels.foreach_set(im.astype(np.float32).ravel())
        pic.update()
        uv, scale, tex = n.new('ShaderNodeUVMap'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexImage')
        scale.inputs['Scale'].default_value = (1 / w, 1 / h, 1)
        tex.image, tex.interpolation = pic, 'Cubic'
        link(uv.outputs[0], scale.inputs[0])
        link(scale.outputs[0], tex.inputs[0])
        link(tex.outputs[0], tint.inputs[0])
        bump = n.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value = relief
        link(tex.outputs[1], bump.inputs['Height'])
        link(bump.outputs[0], body.inputs['Normal'])
    else:
        tint.inputs[0].default_value = art
    link(tint.outputs[0], body.inputs['Base Color'])
    dull = _math(n, link, 'MULTIPLY_ADD', patch, 0.25)
    dull.node.inputs[2].default_value = rough
    if wet:
        pool = n.new('ShaderNodeTexNoise')
        pool.inputs['Scale'].default_value, pool.inputs['Detail'].default_value = 0.45, 3
        link(where, pool.inputs['Vector'])
        dry = _math(n, link, 'MULTIPLY', _math(n, link, 'SUBTRACT', pool.outputs[0], 0.3 + 0.4 * wet), 14, True)
        dull = _math(n, link, 'MAXIMUM', _math(n, link, 'MULTIPLY', dull, dry), 0.03)
    link(dull, body.inputs['Roughness'])
    body.inputs['Metallic'].default_value = metal
    return m


def stones(name, rgb, wet=0.0):
    """Ballast: every stone its own shade."""
    m, n, link, body = _nodes(name)
    where = n.new('ShaderNodeNewGeometry').outputs['Position']
    cell = n.new('ShaderNodeTexVoronoi')
    cell.inputs['Scale'].default_value = 17
    link(where, cell.inputs['Vector'])
    tint = n.new('ShaderNodeVectorMath')
    tint.operation = 'SCALE'
    tint.inputs[0].default_value = rgb
    split = n.new('ShaderNodeSeparateXYZ')
    link(cell.outputs['Color'], split.inputs[0])
    shade = _math(n, link, 'MULTIPLY', _math(n, link, 'ADD', split.outputs[0], 0.35), _math(n, link, 'SUBTRACT', 1.15, cell.outputs['Distance']))
    link(shade, tint.inputs['Scale'])
    link(tint.outputs[0], body.inputs['Base Color'])
    bump = n.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value = 0.05
    link(_math(n, link, 'SUBTRACT', 1.0, cell.outputs['Distance']), bump.inputs['Height'])
    link(bump.outputs[0], body.inputs['Normal'])
    body.inputs['Roughness'].default_value = 0.85
    if wet:
        pool = n.new('ShaderNodeTexNoise')
        pool.inputs['Scale'].default_value = 0.35
        link(where, pool.inputs['Vector'])
        dry = _math(n, link, 'MULTIPLY', _math(n, link, 'SUBTRACT', pool.outputs[0], 0.3 + 0.4 * wet), 10, True)
        link(_math(n, link, 'MAXIMUM', _math(n, link, 'MULTIPLY', dry, 0.85), 0.03), body.inputs['Roughness'])
        link(_math(n, link, 'MULTIPLY', dry, 0.05), bump.inputs['Distance'])
    return m


def glow(name, rgb, strength):
    m, n, link, body = _nodes(name)
    body.inputs['Base Color'].default_value = (0, 0, 0, 1)
    body.inputs['Emission Color'].default_value = (*rgb, 1)
    body.inputs['Emission Strength'].default_value = strength
    return m
