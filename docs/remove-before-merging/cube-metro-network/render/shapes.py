"""Solids for the renderings, gathered by material and handed to Blender as one mesh each. Metres throughout."""
import bpy
import numpy as np
import shapely
from shapely.geometry import LineString

UP = np.array([0.0, 0.0, 1.0])


class Solids:
    def __init__(self):
        self.by = {}

    def face(self, mat, points, uv=None):
        """A flat face, its corners counter-clockwise from outside; its picture runs along its first edge."""
        p = np.asarray(points, float)
        if uv is None:
            a = p[1] - p[0]
            length = np.linalg.norm(a) or 1
            along = a / length
            # On a wall the picture is hung from the floor up and runs on from wall to wall, by the place itself.
            if abs(along[2]) < 1e-6 and abs(np.cross(along, p[2] - p[1])[2]) < 1e-6:
                uv = np.stack([p @ along, p[:, 2]], 1)
            else:
                across = p[2] - p[1]
                across = across / (np.linalg.norm(across) or 1)
                uv = np.stack([(p - p[0]) @ along, (p - p[0]) @ across], 1)
        self.by.setdefault(mat, []).append((p, np.asarray(uv, float)))

    def slab(self, shape, foot, top, mat, sides=None, under=None):
        """A ground plan raised from `foot` to `top`; no `sides` or `under` given, they are of `mat` too."""
        for poly in getattr(shape, 'geoms', [shape]):
            if poly.geom_type != 'Polygon' or poly.area < 1e-6:
                continue
            for t in shapely.constrained_delaunay_triangles(poly).geoms:
                c = np.array(shapely.geometry.polygon.orient(t).exterior.coords)[:3]
                self.face(mat, np.c_[c, np.full(3, top)], c)
                self.face(under or mat, np.c_[c, np.full(3, foot)][::-1], c[::-1])
            poly = shapely.geometry.polygon.orient(poly)
            for ring in (poly.exterior, *poly.interiors):
                c = np.array(ring.coords)
                for a, b in zip(c, c[1:]):
                    self.face(sides or mat, [(*a, foot), (*b, foot), (*b, top), (*a, top)])

    def box(self, mat, centre, size, turn=0.0):
        """A block standing with its foot's middle at `centre`, turned by `turn` radians."""
        x, y, z = centre
        w, d, h = np.array(size) / (2, 2, 1)
        c, s = np.cos(turn), np.sin(turn)
        ring = [(x + c * a - s * b, y + s * a + c * b) for a, b in ((-w, -d), (w, -d), (w, d), (-w, d))]
        self.slab(shapely.Polygon(ring), z, z + h, mat)

    def tube(self, mat, path, r, sides=10):
        """A round bar along a path of points."""
        p = np.asarray(path, float)
        d = np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        side = np.cross(d, UP)
        flat = np.linalg.norm(side, axis=1) < 1e-6
        side[flat] = (1, 0, 0)
        side /= np.linalg.norm(side, axis=1)[:, None]
        over = np.cross(side, d)
        t = np.linspace(0, 2 * np.pi, sides + 1)
        rings = p[:, None] + r * (np.cos(t)[None, :, None] * side[:, None] + np.sin(t)[None, :, None] * over[:, None])
        for a, b in zip(rings, rings[1:]):
            for i in range(sides):
                self.face(mat, [a[i], b[i], b[i + 1], a[i + 1]])
        self.face(mat, rings[0][:-1])
        self.face(mat, rings[-1][:-1][::-1])

    def post(self, mat, x, y, foot, top, r, sides=18):
        self.slab(shapely.Point(x, y).buffer(r, quad_segs=sides // 4 + 1), foot, top, mat)

    def strip(self, mat, line, half, foot, top, inside=None):
        """A bar of square section along a line on the ground."""
        shape = LineString(line).buffer(half, cap_style='flat')
        self.slab(shape if inside is None else shape.intersection(inside), foot, top, mat)

    def build(self):
        for n, (mat, faces) in enumerate(self.by.items()):
            mesh = bpy.data.meshes.new(mat.name)
            points = np.concatenate([p for p, _ in faces])
            sizes = [len(p) for p, _ in faces]
            starts = np.concatenate([[0], np.cumsum(sizes)[:-1]])
            mesh.vertices.add(len(points))
            mesh.vertices.foreach_set('co', points.ravel())
            mesh.loops.add(len(points))
            mesh.loops.foreach_set('vertex_index', np.arange(len(points)))
            mesh.polygons.add(len(faces))
            mesh.polygons.foreach_set('loop_start', starts)
            mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate([u for _, u in faces]).ravel())
            mesh.update(calc_edges=True)
            mesh.materials.append(mat)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(f'{n} {mat.name}', mesh))


def along(line, every, start=0.0):
    """Points each `every` metres along a line, with the way it heads there."""
    l = LineString(line)
    for s in np.arange(start, l.length, every):
        a, b = l.interpolate(s), l.interpolate(min(s + 0.1, l.length))
        if s + 0.1 > l.length:
            a, b = l.interpolate(l.length - 0.1), l.interpolate(l.length)
        yield np.array([a.x, a.y]), np.arctan2(b.y - a.y, b.x - a.x)
