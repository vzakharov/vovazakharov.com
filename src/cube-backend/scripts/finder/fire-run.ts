import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  type InSetting,
  portalNear,
  PORTALS,
  roomAt,
  roomKey,
} from '@/cube/entities/world';
import {
  type lightableIn,
  mannequinFeet,
  mannequinYaw,
  POINTS_WITHIN,
  SHOWER_FLOOR,
} from '@/cube/features/happenings';

import {
  beingsOf,
  type Life,
  type Lit,
  type sensed,
} from '@/cube-backend/features/beings';

/** What the beings know of the world. */
export type Senses = ReturnType<typeof sensed>;

/** A mannequin on its stand: its room, and the act it is there by. */
export type Stood = InSetting & {
  plan: NonNullable<ReturnType<typeof lightableIn>>;
};

/** What a fire comes to: the seconds from the match to the portal, and from there to the water. */
export type Run = { portal: number; water: number };

/** Seconds to the portal: time to see it burn, and no longer than one can run after it. */
const TO_PORTAL = { least: 8, most: 60 } as const;
/** Seconds left at the least of the minute it goes through its portal in, for whoever follows. */
const TO_FOLLOW = 8;
/** Seconds from the portal to the water at the least. */
const TO_WATER = 4;
/** Seconds from the match to the water at the most. */
const WHOLE = 125;

const nothing = (): void => undefined;

/** `stood` as the server hands it to its beings when somebody sets it alight. */
export function litFrom({ setting, plan }: Stood, { rolled }: Senses): Lit {
  const { room } = setting;
  const { beat, chance } = plan;
  const [u, , v] = mannequinFeet(setting, chance);
  return {
    room,
    beat,
    feet: {
      room: roomKey(room),
      u,
      v,
      eyeAbove: EYE_HEIGHT,
      scale: 1,
      yaw: mannequinYaw(
        setting,
        chance,
        portalNear(rolled, room, POINTS_WITHIN),
      ),
    },
    by: 'whoever',
  };
}

/** Whether one who follows it through the portal at `epochMs`, `portal` seconds from the match, can. */
function isFollowed(portal: number, epochMs: number): boolean {
  const { periodMs } = PORTALS;
  const left = (periodMs - (epochMs % periodMs)) / 1000;
  return (
    portal >= TO_PORTAL.least && portal <= TO_PORTAL.most && left >= TO_FOLLOW
  );
}

/**
 * The run of `lit` set alight at `at`, seconds since the epoch, as the
 * server's own beings make it; null unless its first portal leads to the floor
 * with showers, it is under one of them soon after, and one can follow it all
 * the way.
 */
export function runOf(senses: Senses, lit: Lit, at: number): Run | null {
  const from = 1000 * at;
  const rows: Life[] = [];
  const beings = beingsOf({
    senses,
    rows: {
      all: () => [],
      put: (life) => {
        rows.push(life);
      },
      drop: nothing,
    },
    show: nothing,
    seen: () => false,
    watched: () => false,
    bodyOf: () => null,
    isOwn: () => false,
    burnsUntil: () => 0,
    kill: nothing,
    owes: nothing,
    settle: nothing,
  });
  beings.ignite(lit, from);
  let portal: number | null = null;
  let now: number | null = from;
  while (now !== null && now <= from + 1000 * WHOLE) {
    now = beings.tick(now);
    const life = rows.at(-1);
    if (life === undefined) return null;
    const { being, plan } = life;
    const { room, starts } = plan.course;
    const { n } = roomAt(room);
    if (portal === null && n !== lit.room.n) {
      portal = (starts - from) / 1000;
      if (n !== SHOWER_FLOOR || !isFollowed(portal, starts)) return null;
    }
    if (being.state === 'doused') {
      if (portal === null) return null;
      const water = (being.since - from) / 1000 - portal;
      return water < TO_WATER ? null : { portal, water };
    }
  }
  return null;
}
