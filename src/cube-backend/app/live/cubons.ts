import {
  type CarriedSheet,
  type Claim,
  type Claimable,
  claimIn,
  claimText,
  type Cubon,
  type Denial,
} from '@/cube/shared/backend-protocol';
import { cubonsIn, isTakenIn } from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';
import { restroomOf } from '@/cube/features/cubons';
import { arrivedInStall, pinSpotIn } from '@/cube/features/decor';

import type {
  Granting,
  GrantRefusal,
  Seals,
} from '@/cube-backend/shared/cubons';
import type { Pocket } from '@/cube-backend/entities/ledger';

import type { Commits } from './commits';
import { settled, waived } from './dues';
import { type Floor, type Ready, rolled, settingAt } from './floor';
import type { Order } from './orders';

type About<Do extends Order['do']> = Extract<Order, { do: Do }>;

/** The beat a cubon's sheet has: long before any sheet blew into a room. */
const NO_BEAT = 0;

const isSame = (a: Cubon, b: Cubon): boolean =>
  a.id === b.id && a.passed === b.passed;

const holds = ({ cubons = [] }: Pocket, cubon: Cubon): boolean =>
  cubons.some((own) => isSame(own, cubon));

/** Whether one of `sheets` is a cubon's, still to be pinned. */
const hasCubonSheet = (sheets: readonly CarriedSheet[]): boolean =>
  sheets.some(({ cubon }) => cubon !== undefined);

/** Makes a claim by `giver` on a cubon of theirs, good for as long as they hold it: the cubon stays theirs. */
export async function sharing(
  { cubon }: About<'share'>,
  { ledger, seals }: Floor,
  giver: string,
): Promise<Ready> {
  const claim = { giver, ...cubon };
  const seal = await seals.sealOf(claim);
  return ({ account }) =>
    account === giver && holds(ledger.pocketOf(giver), cubon)
      ? { claim: claimText({ ...claim, seal }) }
      : 'no-cubon';
}

/** The claim `text` is of, null where it is none this server sealed. */
async function sealedIn(text: string, seals: Seals): Promise<Claim | null> {
  const claim = claimIn(text);
  return claim !== null && (await seals.isSealed(claim)) ? claim : null;
}

/** Why a claim gets the owner of `pocket` nothing, null where it does. */
function refusedTo({ cubons = [], hauntedSheets = [] }: Pocket): Denial | null {
  if (cubons.length > 0) return 'one-cubon';
  return hasCubonSheet(hauntedSheets) ? 'one-sheet' : null;
}

/** Tells every page of `account`'s which cubons are taken from it that it has yet to hear of. */
function tellsTaken({ ledger, tell }: Floor, account: string): void {
  tell(account, { news: 'taken', taken: ledger.takenFrom(account) });
}

/** Has `account` have no more to hear of the cubon of ID `cubon` being taken. */
function heardOf(floor: Floor, account: string, cubon: string): void {
  if (!floor.ledger.takenFrom(account).includes(cubon)) return;
  floor.ledger.dropTaken(account, cubon);
  tellsTaken(floor, account);
}

/**
 * Has the cubon of a claim be the claimer's in place of its giver's. Whoever
 * has signed in where the page already stood is free to go back to where they
 * had been before.
 */
export async function claiming(
  { claim: text }: About<'claim'>,
  floor: Floor,
): Promise<Ready> {
  const { ledger, write, seals } = floor;
  const claim = await sealedIn(text, seals);
  return ({ account, at, was, epochMs }) => {
    if (claim === null) return 'claimed';
    const { giver, id, passed } = claim;
    const given = ledger.pocketOf(giver);
    if (!holds(given, claim)) return 'claimed';
    if (giver === account) return 'own-cubon';
    const pocket = ledger.pocketOf(account);
    const refused = refusedTo(pocket);
    if (refused !== null) return refused;
    const { cubons = [] } = given;
    write({ ...given, cubons: cubons.filter((own) => !isSame(own, claim)) });
    write({ ...pocket, cubons: [{ id, passed: passed + 1 }] });
    ledger.keepTaken(giver, id);
    tellsTaken(floor, giver);
    // One that has come back to whoever gave it away is taken from them no more.
    heardOf(floor, account, id);
    if (was !== null && was.pose.room !== at?.pose.room)
      waived(floor, account, was, epochMs);
    return null;
  };
}

/** The key of the room the cubon of ID `cubon` is in by now: where whoever has it, or its sheet, was last seen in the cube, or where its drawing hangs; null for none. */
function roomOf({ ledger, placeNow }: Floor, cubon: string): string | null {
  const entry = ledger.all().find((each) => cubonsIn(each).includes(cubon));
  if (entry?.about === 'drawing') return entry.room;
  const place = entry?.about === 'player' ? placeNow(entry.player) : null;
  return place === null || place.ashore ? null : place.pose.room;
}

/**
 * Tells whoever a cubon was taken from, and nobody else, which room it is in by
 * now. The privacy page promises whoever has it that this is told once.
 */
export const following =
  ({ cubon }: About<'follow'>, floor: Floor): Ready =>
  ({ account }) => {
    if (!floor.ledger.takenFrom(account).includes(cubon)) return 'gone';
    const room = roomOf(floor, cubon);
    if (room === null) return 'gone';
    heardOf(floor, account, cubon);
    return { room };
  };

/** Has a player know that a cubon is taken from them, whichever of their pages said so. */
export const hearing =
  ({ cubon }: About<'heard'>, floor: Floor): Ready =>
  ({ account }) => {
    heardOf(floor, account, cubon);
    return null;
  };

/**
 * Has a cubon become a sheet of paper, and its player stand in the stall of its
 * restroom with it. That one trip costs nothing, whatever it would have been;
 * an earlier one still owed for is paid for first.
 */
export async function redeeming(
  { cubon: id }: About<'redeem'>,
  floor: Floor,
): Promise<Ready> {
  const { ledger, altered, write, carry } = floor;
  const room = restroomOf(rolled, id, isTakenIn(altered()));
  const key = roomKey(room);
  const spot = pinSpotIn(await settingAt(room));
  if (spot === null) throw new Error(`${key} is no restroom`);
  const pose = arrivedInStall(room, spot);
  return ({ account, at, epochMs }) => {
    const { cubons = [], hauntedSheets = [] } = ledger.pocketOf(account);
    const others = cubons.filter((own) => own.id !== id);
    if (others.length === cubons.length) return 'no-cubon';
    if (hasCubonSheet(hauntedSheets)) return 'one-sheet';
    if (isTakenIn(altered())(key)) return 'hung';
    settled(floor, account, epochMs);
    write({
      ...ledger.pocketOf(account),
      cubons: others,
      hauntedSheets: [
        ...hauntedSheets,
        { room: key, beat: NO_BEAT, cubon: id },
      ],
    });
    const left = at ?? ledger.placeOf(account);
    if (left?.pose.room === key) return null;
    const { u, v, yaw, eyeAbove, scale } = pose;
    carry(account, { room: key, u, v, yaw, eyeAbove, scale });
    if (left !== null) waived(floor, account, left, epochMs);
    return null;
  };
}

/** Gives a player cubons, all of them or none: none to a stranger, and none that were ever given before. */
function grants(
  { ledger, write }: Floor,
  { to, cubons }: Granting,
): GrantRefusal | null {
  if (!ledger.isKnown(to)) return 'stranger';
  if (cubons.some((id) => ledger.isGranted(id))) return 'twice';
  for (const id of cubons) ledger.keepGranted(id);
  const pocket = ledger.pocketOf(to);
  const given = cubons.map((id): Cubon => ({ id, passed: 0 }));
  write({ ...pocket, cubons: [...(pocket.cubons ?? []), ...given] });
  return null;
}

/** What is done with the cubons of `floor` by no player's order. */
export const cubonsOn = (floor: Floor, commit: Commits['commit']) => ({
  /** Does what `granting` says, or says why not. */
  grant: (granting: Granting): GrantRefusal | null =>
    commit(() => grants(floor, granting)),

  /** Whether the claim `text` is of still gets anybody its cubon. */
  claimable: async (text: string): Promise<Claimable> => {
    const claim = await sealedIn(text, floor.seals);
    return {
      isGood:
        claim !== null && holds(floor.ledger.pocketOf(claim.giver), claim),
    };
  },
});
