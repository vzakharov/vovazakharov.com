import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TREE_MATERIALS } from '../../tree';
import { TREE_SHAPES, treeSkeleton } from '../../tree/index.test-only';
import { TREE_VERTEX_FLOATS, treeMesh } from './tree-mesh';

const meshes = TREE_SHAPES.map(({ form, variant }) => ({
  form,
  variant,
  mesh: treeMesh(treeSkeleton(form, variant)),
}));

describe('tree meshes', () => {
  it('a shape is the same tree every time it is grown', () => {
    for (const { form, variant, mesh } of meshes) {
      assert.deepEqual(treeMesh(treeSkeleton(form, variant)), mesh);
    }
  });

  it("a form's variants are different trees", () => {
    const [first, second] = meshes;
    assert.ok(first && second);
    assert.equal(first.form, second.form);
    assert.notDeepEqual(first.mesh.vertices, second.mesh.vertices);
  });

  it('every index names a vertex, and sixteen bits hold it', () => {
    for (const { mesh } of meshes) {
      const count = mesh.vertices.length / TREE_VERTEX_FLOATS;
      assert.ok(Number.isInteger(count));
      assert.ok(count < 65_536);
      assert.equal(mesh.indices.length % 3, 0);
      assert.ok(mesh.indices.every((index) => index < count));
    }
  });

  it('a tree stands on its foot, one unit tall, and no number of it is lost', () => {
    for (const { mesh } of meshes) {
      let top = -Infinity;
      let foot = Infinity;
      for (let at = 0; at < mesh.vertices.length; at += TREE_VERTEX_FLOATS) {
        const vertex = mesh.vertices.subarray(at, at + TREE_VERTEX_FLOATS);
        assert.ok(vertex.every((value) => Number.isFinite(value)));
        const [x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0] = vertex;
        top = Math.max(top, y);
        foot = Math.min(foot, y);
        assert.ok(Math.hypot(x, z) < 0.8);
        assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-3);
        const [material = -1, open = -1] = vertex.subarray(8);
        assert.ok(material >= 0 && material < TREE_MATERIALS.length);
        assert.ok(open >= 0 && open <= 1);
      }
      assert.ok(foot > -0.05 && foot < 0.02);
      assert.ok(top > 0.85 && top < 1.15);
    }
  });
});
