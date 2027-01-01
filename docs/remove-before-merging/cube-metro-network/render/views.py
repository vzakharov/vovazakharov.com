"""The sample renderings: views.py <out folder> <width> <samples> <view>…

Each stands at a real place of the blank's window; the looks are Blender's light through the game's lens, so they
promise the place and the mood rather than the picture the game will draw.
"""
import os
import sys
import time

import bpy
import numpy as np
from shapely.geometry import Point, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lens
import paint
import place
import looks
import nursery
import sets
import station
from paint import glow, surface
from shapes import Solids

BLUE, RED, GREEN = place.TRACKS
EYE = 1.6


def near(q, p, reach=75):
    """The stretch of a track within `reach` metres of a point."""
    d = np.hypot(*(q - p).T)
    n = int(d.argmin())
    a, b = max(0, n - int(reach / 2.5)), n + int(reach / 2.5)
    return q[a:b]


def lamp(p, towards, size, power, rgb, spread=180):
    """An unseen light."""
    light = bpy.data.lights.new('lamp', 'AREA')
    light.shape, light.size, light.energy, light.color = 'DISK', size, power, rgb
    light.spread = np.radians(spread)
    o = bpy.data.objects.new('lamp', light)
    o.location = p
    aim(o, towards)
    bpy.context.scene.collection.objects.link(o)


def aim(o, at):
    from mathutils import Vector

    o.rotation_euler = (Vector(at) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()


# --- the places -----------------------------------------------------------------------------------------------------

EAST_DOOR, WEST_DOOR = np.array([65.0, -435.76]), np.array([50.0, -435.76])
# A lamp over each service door and a few between, on the sides a walker going north sees.
LAMPS = [(64.84, -435.76, np.pi / 2), (50.16, -435.76, np.pi / 2), (59.84, -418.5, np.pi / 2), (40.16, -400.5, np.pi / 2),
         (54.84, -393, np.pi / 2), (64.84, -462, np.pi / 2), (50.16, -474, np.pi / 2)]
PASSAGE = {((13, 88), (14, 88)), ((10, 88), (11, 88))}


def passage(s, pit=True):
    at = (57.5, -436)
    rooms = place.within(at, 70)
    q = near(GREEN, at, 90)
    _, brick = sets.tunnel(s, rooms, q, pit, lit=(False,), doors=(EAST_DOOR, WEST_DOOR), bulbs=LAMPS)
    tiles = surface('tiles', paint.station_wall(), 0.25, 0.003, soot=0.35, high=0.35)
    home = [(x, y) for x, y in place.within((68, -438), 22) if x >= 14] + [(x, y) for x, y in place.within((47, -438), 16) if x <= 10]
    sets.maze_rooms(s, home, 90.0)
    sets.walls(s, rooms, brick, None, sets.BED if pit else 0, PASSAGE)
    sets.walls(s, home, None, tiles)
    # The rooms' own side of the wall to the tunnel is tiled.
    for x, y in ((65.07, 1), (49.93, -1)):
        for a, b, low in ((-440, -436.24, 0), (-435.27, -435, 0), (-436.24, -435.27, 2.1)):
            s.slab(box(x - 0.008, a, x + 0.008, b), low, place.CEILING, tiles)
    frame = surface('door frame', (0.02, 0.02, 0.02), 0.45, soot=0.3)
    for x in (65.0, 50.0):
        for y in (-436.27, -435.24):
            s.box(frame, (x, y, 0), (0.2, 0.06, 2.13))
        s.box(frame, (x, -435.755, 2.1), (0.2, 1.09, 0.06))
    if pit:
        sets.steps(s, EAST_DOOR - (0.06, 0), (-1, 0))
        sets.steps(s, WEST_DOOR + (0.06, 0), (1, 0))
    bed = sets.BED if pit else 0
    sets.crossing(s, (62.3 if pit else 64.8, -435.76), (52.7 if pit else 50.2, -435.76), bed)


def view_passage(s):
    passage(s)
    return (68.3, -438.2, EYE), (62.5, -435.0, 1.05)


def view_passage_within(s):
    passage(s)
    return (64.55, -435.5, EYE), (51.5, -437.3, 0.1)


def view_tunnel_pit(s):
    passage(s)
    return (58.3, -449.5, EYE + sets.BED + 0.1), (52.0, -417, 0.4)


def view_tunnel_flat(s):
    passage(s, pit=False)
    return (58.3, -449.5, EYE), (52.0, -417, 1.1)


def view_corner(s):
    at = (761, -232)
    rooms = place.within(at, 80)
    _, brick = sets.tunnel(s, rooms, near(RED, at, 100), lit=(False,), bulbs=[(744.84, -219, np.pi / 2), (769.84, -236.5, np.pi / 2)])
    sets.walls(s, rooms, brick, None, sets.BED)
    q = near(RED, (773, -258), 30)
    p, r = q[len(q) // 2], q[len(q) // 2 - 4]
    lamp((*p, 0.9), (*r, 0.6), 0.5, 26000, (1.0, 0.86, 0.62), 130)
    return (764.2, -220.6, EYE + sets.BED), (752.5, -240, 0.35)


def platform(make, strength=120.0, alive=None, wet=0.35):
    def view(s):
        at = (715, -180)
        ground, over, wall = station.station(s, 1, make(), strength, alive)
        rooms = place.within(at, 95)
        _, brick = sets.tunnel(s, rooms, near(RED, at, 85), lit=(False,), station=ground, roof=over, girders=False, wet=wet)
        sets.walls(s, rooms, brick, None, sets.BED, look=station.look_of(ground, wall))
        return (693.2, -170.9, EYE), (722, -179.6, 1.0)

    return view


def low(view):
    """The same with a low edge: the rails 25 cm down, all the floor below can spare, and the platform 15 cm up."""

    def lowered(s):
        before = sets.BED, place.CEILING
        sets.BED, place.CEILING = -0.4, 2.15
        try:
            return view(s)
        finally:
            sets.BED, place.CEILING = before

    return lowered


def hall(make, strength=120.0, alive=None):
    def view(s):
        ground, over, wall = station.station(s, 1, make(), strength, alive)
        rooms = place.within((732, -145), 75)
        _, brick = sets.tunnel(s, rooms, near(BLUE, (745, -109), 60), lit=(False,), station=ground, roof=over, girders=False)
        sets.walls(s, rooms, brick, None, sets.BED, look=station.look_of(ground, wall))
        return (723.5, -163.5, EYE), (738.5, -126, 1.15)

    return view


OFFICE = [(x, y) for x in range(147, 152) for y in range(32, 41) if place.LOST[y, x]]
GAP = {((147, 36), (147, 37))}


def backrooms(s, strength, lamp):
    """The rooms the red platform sealed off, as floor 2, with one gap broken through to it."""
    at = (727, -178)
    ground, over, wall = station.station(s, 1, looks.today(), strength, lambda p: p[0] < 706 or p[1] > -150 or 738 < p[0] < 741)
    rooms = place.within(at, 70)
    _, brick = sets.tunnel(s, rooms, near(RED, at, 70), lit=(False,), station=ground, roof=over, girders=False)
    sets.walls(s, [r for r in rooms if r not in OFFICE], brick, None, sets.BED, GAP, station.look_of(ground, wall))
    sets.walls(s, rooms, brick, None, sets.BED, GAP, station.look_of(ground, wall), only=unary_union([place.room(*r) for r in OFFICE]).buffer(0.01))
    paper = surface('sage paper', paint.office_wall(), 0.85, 0.001, soot=0.45, high=0.25)
    plan = unary_union([place.room(x, y) for x, y in OFFICE])
    sets.office(s, plan, lamp=lamp, keep=box(729, -181, 737, -174))
    sets.walls(s, OFFICE, None, paper)
    door = box(*(place.room(147, 36).bounds[0] + place.CUT[0], -181), *(place.room(147, 36).bounds[0] + place.CUT[1], -179))
    lining = plan.boundary.buffer(0.075, join_style='mitre').intersection(plan)
    s.slab(lining.difference(door), 0, place.CEILING, paper)
    s.slab(lining.intersection(door), place.CUT[2], place.CEILING, paper)


def view_backroom(s):
    backrooms(s, 60.0, 30.0)
    return (739.2, -161.2, EYE), (730.8, -177.5, 1.05)


def view_backroom_from_platform(s):
    backrooms(s, 60.0, 30.0)
    return (726.2, -184.9, EYE), (731.2, -179.6, 1.15)


def view_map(s):
    """The network's schema on a station's wall, where a torn bill hangs today."""
    from PIL import Image

    ground, over, wall = station.station(s, 1, looks.today())
    sets.walls(s, place.within((715, -170), 45), wall, None, sets.BED)
    src = os.path.join(place.HERE, '../../../../tmp/regions/schema.png')
    w, h = Image.open(src).size
    a, b = 1.9, 1.9 * h / w
    sheet = surface('schema', paint.picture(src), 0.25, 0.0, soot=0.12)
    y, x, foot = -165.06, 703.0, 0.93
    s.slab(box(x - a / 2 - 0.04, y - 0.03, x + a / 2 + 0.04, y), foot - 0.04, foot + b + 0.04, surface('map frame', (0.02, 0.02, 0.02), 0.4))
    c = [(x - a / 2, y - 0.032, foot), (x + a / 2, y - 0.032, foot), (x + a / 2, y - 0.032, foot + b), (x - a / 2, y - 0.032, foot + b)]
    s.face(sheet, c, [(0, 0), (1, 0), (1, 1), (0, 1)])
    return (x - 0.75, y - 1.75, EYE), (x + 0.1, y, 1.42)


def wall(make, strength=120.0):
    """Along a platform's wall, with the station's name on it."""

    def view(s):
        ground, over, mat = station.station(s, 1, make(), strength)
        rooms = place.within((712, -172), 60)
        _, brick = sets.tunnel(s, rooms, near(RED, (712, -176), 55), lit=(False,), station=ground, roof=over, girders=False)
        sets.walls(s, rooms, brick, None, sets.BED, look=station.look_of(ground, mat))
        lamp((702.5, -167.2, 2.25), (702.5, -167.0, 0), 0.9, 75, (1.0, 0.86, 0.66))
        return (699.4, -168.3, EYE), (704.2, -165.1, 1.28)

    return view


def own(n):
    """Station `n` as the dice have it, under its own name."""

    def make():
        look = looks.rolled(n, NAMES[n % len(NAMES)])
        print(NAMES[n % len(NAMES)], '-', look['said'], flush=True)
        return look

    return make


# Real ones, from names.ts.
NAMES = ['Xezluk Central', 'Hezcod Park', 'Fokdos Hill', 'Nesvat Wharf', 'Kulfav End', 'Yorbip Square', 'Dogbus Court', 'Ludwul Gate', 'Lewhik Bridge', 'Vimgub Lane', 'Sacgoy Gate', 'Telxex Hill',
         'Duhteh Fields', 'Koxrin Yard']


def view_nursery(s):
    nursery.nursery(s, 'Hezcod Park')
    for x in (1.2, 4.2, 8.0):
        lamp((x, 4.3, 2.25), (x + 0.6, 1, 0.4), 1.6, 42, (0.25, 0.42, 1.0))
    return (1.55, 3.05, EYE), (4.0, 0.95, 0.72)


ONE_IN_MANY = lambda p: 696 < p[0] < 699 or 712 < p[0] < 715 or 727 < p[0] < 730 and p[1] < -175 or p[1] > -140 and p[0] < 737
VIEWS = {
    'passage': view_passage,
    'passage-within': view_passage_within,
    'tunnel-pit': view_tunnel_pit,
    'tunnel-flat': view_tunnel_flat,
    'corner': view_corner,
    'platform-today': platform(looks.today),
    'platform-marble': platform(looks.marble),
    'platform-concrete': platform(looks.concrete),
    'platform-dead': platform(looks.dead, 150.0, ONE_IN_MANY, 0.75),
    'platform-low': low(platform(looks.today)),
    'hall-today': hall(looks.today),
    'hall-marble': hall(looks.marble),
    'backroom': view_backroom,
    'backroom-from-platform': view_backroom_from_platform,
    'map': view_map,
    'nursery': view_nursery,
    **{f'own-{n}': platform(own(n)) for n in range(40)},
    **{f'own-wall-{n}': wall(own(n)) for n in range(40)},
    **{f'own-hall-{n}': hall(own(n)) for n in range(40)},
}


def shoot(name, out, width, samples):
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    s = Solids()
    eye, at = VIEWS[name](s)
    s.build()
    lensed = bpy.data.cameras.new('eye')
    lensed.sensor_fit, lensed.angle = 'VERTICAL', np.radians(70)
    lensed.clip_start, lensed.clip_end = 0.03, 600
    o = bpy.data.objects.new('eye', lensed)
    o.location = eye
    aim(o, at)
    scene.collection.objects.link(o)
    scene.camera = o
    scene.world = bpy.data.worlds.new('dark')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    r, c = scene.render, scene.cycles
    r.engine, c.device, c.samples = 'CYCLES', 'CPU', samples
    c.use_adaptive_sampling, c.adaptive_threshold = True, 0.03
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 5, 3
    c.sample_clamp_indirect = 4
    # The light the game's air gives to what no lamp reaches.
    c.use_fast_gi, c.fast_gi_method = True, 'ADD'
    scene.world.light_settings.ao_factor, scene.world.light_settings.distance = 0.045, 2.5
    r.resolution_x, r.resolution_y, r.resolution_percentage = width, width * 5 // 8, 100
    scene.view_layers[0].use_pass_z = True
    if hasattr(r.image_settings, 'media_type'):
        r.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    raw = os.path.join(out, 'raw', name + '.exr')
    r.filepath = raw
    built = time.time() - t
    bpy.ops.render.render(write_still=True)
    develop(name, out)
    print(f'{name}: built in {built:.0f} s, {time.time() - t:.0f} s in all', flush=True)


def develop(name, out):
    from PIL import Image

    light, depth = lens.read(os.path.join(out, 'raw', name + '.exr'))
    air = {'backroom': np.array([0.012, 0.014, 0.011])}.get(name, lens.AIR)
    Image.fromarray((lens.through(light, depth, air) * 255).astype(np.uint8)).save(os.path.join(out, name + '.png'))


if __name__ == '__main__':
    out, width, samples, *names = sys.argv[1:]
    os.makedirs(os.path.join(out, 'raw'), exist_ok=True)
    for name in names or VIEWS:
        shoot(name, out, int(width), int(samples))
