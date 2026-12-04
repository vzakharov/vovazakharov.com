/**
 * The climate worker: takes a world's field, solves its climate — seconds of
 * one core — and posts the world's belts back, their buffer transferred.
 */
import { buildClimate, heightAtSphere } from '@/island/entities/terrain';

import { bakeBelts, type BeltTable } from './climate-belts';
import type { WorldTerrain } from './tile-protocol';
import { coastOf } from './world-ground';

/** The ground the climate reads is drawn without bends shorter than this, metres. */
const CLIMATE_CUT_METRES = 50_000;

export type ClimateReply =
  | { readonly kind: 'belts'; readonly belts: BeltTable }
  | { readonly kind: 'failed'; readonly message: string };

const reply = (message: ClimateReply, transfer: Transferable[] = []) => {
  postMessage(message, { transfer });
};

addEventListener('message', ({ data }: MessageEvent<WorldTerrain>) => {
  try {
    const coast = coastOf(data.field, data.seed);
    const belts = bakeBelts(
      buildClimate((p) =>
        heightAtSphere(coast, data.seed, p, CLIMATE_CUT_METRES),
      ),
    );
    reply({ kind: 'belts', belts }, [belts.texels.buffer]);
  } catch (error) {
    reply({
      kind: 'failed',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
