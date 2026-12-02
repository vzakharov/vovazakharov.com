import {
  BufferAttribute,
  BufferGeometry,
  type Group,
  type Material,
  Mesh,
} from 'three/webgpu';

import type { CubeCell } from '@/island/shared/globe';
import { cubeTileId, type TileMesh } from '@/island/entities/terrain';

import { colourHeights } from '../lib/colour-heights';
import {
  COVER_ATTRIBUTE,
  ROCKY_ATTRIBUTE,
  SAND_ATTRIBUTE,
} from '../model/cover-attribute';
import { indicesOutside } from '../model/piece-indices';
import { HEIGHT_ATTRIBUTE, type StandInMaterials } from './ground-lighting';
import type { TileSurfaces } from './tile-store';

/** A surface's mesh, what it was built from, whose arrays it shares, and its material as a stand-in. */
type Surface = {
  readonly whole: Mesh;
  readonly built: TileMesh<CubeCell>;
  readonly standIn: Material;
};

/** Per-vertex floats of a tile's geometry, by attribute name. */
type Floats = Readonly<Record<string, Float32Array | null>>;

/**
 * A tile's geometry, carrying `colourBy` as the heights its material colours
 * by and each of `floats` the tile has as the float attribute of its name.
 */
function geometryOf(
  mesh: TileMesh<CubeCell>,
  colourBy: Float32Array,
  floats: Floats,
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3));
  geometry.setAttribute(HEIGHT_ATTRIBUTE, new BufferAttribute(colourBy, 1));
  for (const [name, values] of Object.entries(floats)) {
    if (values === null) continue;
    geometry.setAttribute(name, new BufferAttribute(values, 1));
  }
  geometry.setIndex(new BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Tiles as meshes under `group`, land and sea each in its material of
 * `materials`, a cut part in the stand-in's; all hidden but the pieces last
 * shown.
 */
export function tileMeshes(
  group: Group,
  materials: StandInMaterials,
): TileSurfaces<readonly Surface[], readonly Mesh[]> {
  let showing: Mesh[] = [];
  return {
    make: ({ key, land, sea, cover, sand, rocky, floor }) => {
      const meshes: Surface[] = [];
      const surface = (
        built: TileMesh<CubeCell>,
        colourBy: Float32Array,
        material: Material,
        standIn: Material,
        floats: Floats = {},
      ): Surface => ({
        whole: new Mesh(geometryOf(built, colourBy, floats), material),
        built,
        standIn,
      });
      if (land !== null) {
        const colourBy = colourHeights(land.heights, land.grid);
        meshes.push(
          surface(land, colourBy, materials.land, materials.standIn.land, {
            [COVER_ATTRIBUTE]: cover,
            [SAND_ATTRIBUTE]: sand,
            [ROCKY_ATTRIBUTE]: rocky,
          }),
        );
      }
      if (sea !== null) {
        if (floor === null)
          throw new Error(`tile ${cubeTileId(key)}: no floor`);
        const colourBy = colourHeights(floor, sea.grid);
        meshes.push(
          surface(sea, colourBy, materials.sea, materials.standIn.sea),
        );
      }
      for (const { whole: mesh } of meshes) {
        mesh.visible = false;
        group.add(mesh);
      }
      return meshes;
    },
    cut: (surfaces, key, except) =>
      surfaces.map(({ whole, built, standIn }) => {
        const { grid, indices } = built;
        const geometry = new BufferGeometry();
        for (const [name, attribute] of Object.entries(
          whole.geometry.attributes,
        )) {
          geometry.setAttribute(name, attribute);
        }
        geometry.setIndex(
          new BufferAttribute(indicesOutside(indices, grid, key, except), 1),
        );
        geometry.boundingSphere = whole.geometry.boundingSphere;
        const cutMesh = new Mesh(geometry, standIn);
        cutMesh.visible = false;
        group.add(cutMesh);
        return cutMesh;
      }),
    free: (surfaces) => {
      for (const { whole: mesh } of surfaces) {
        group.remove(mesh);
        mesh.geometry.dispose();
      }
    },
    // Disposes the part's meshes, never the attributes they share.
    freeCut: (meshes) => {
      for (const mesh of meshes) {
        group.remove(mesh);
        for (const name of Object.keys(mesh.geometry.attributes)) {
          mesh.geometry.deleteAttribute(name);
        }
        mesh.geometry.dispose();
      }
    },
    show: (pieces) => {
      for (const mesh of showing) mesh.visible = false;
      showing = pieces.flatMap(({ whole, cut, offset }) => {
        const meshes = cut ?? whole.map((surface) => surface.whole);
        for (const mesh of meshes) {
          mesh.position.set(...offset);
          mesh.visible = true;
        }
        return meshes;
      });
    },
  };
}
