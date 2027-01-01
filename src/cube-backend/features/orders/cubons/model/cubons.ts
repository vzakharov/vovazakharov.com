import {
  type CarriedCubon,
  type CarriedSheet,
  type Claim,
  type Claimable,
  claimIn,
  claimText,
  type Command,
  type Cubon,
  type Denial,
  type Taken,
} from '@/cube/shared/backend-protocol';
import { cubonsIn, isTakenIn } from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';

import type {
  Granting,
  GrantRefusal,
  Seals,
} from '@/cube-backend/shared/cubon-seals';
import type { Commits } from '@/cube-backend/shared/sql';
import type { Pocket } from '@/cube-backend/entities/ledger';

import { type Floor, type Ready, settingAt } from '../../floor';
import { settled, waived } from '../../taxes';

type About<Do extends Command['do']> = Extract<Command, { do: Do }>;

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

const marked = (
  { id, passed }: Cubon,
  { isShared }: About<'mark'>,
): CarriedCubon => ({ id, passed, ...(isShared && { isShared }) });

/**
 * Keeps whether a player says that a cubon of theirs is shared. It stays where
 * it is among the others, and its links are as good as before.
 */
export const marking =
  (order: About<'mark'>, { ledger, write }: Floor): Ready =>
  ({ account }) => {
    const pocket = ledger.pocketOf(account);
    const { cubons = [] } = pocket;
    const own = cubons.find(({ id }) => id === order.cubon);
    if (own === undefined) return 'no-cubon';
    if ((own.isShared === true) === order.isShared) return null;
    write({
      ...pocket,
      cubons: cubons.map((each) => (each === own ? marked(own, order) : each)),
    });
    return null;
  };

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

function tellsTaken({ ledger, tell }: Floor, account: string): void {
  tell(account, { news: 'taken', taken: ledger.takenFrom(account) });
}

/**
 * Has no page of `account`'s say `said` any more, of a cubon taken from them.
 * One redeemed since their page said that it is taken is still to be heard of.
 */
function heardBy(floor: Floor, account: string, said: Taken): void {
  const taken = floor.ledger.takenOf(said.cubon);
  if (taken?.account !== account || taken.isHeard) return;
  if (taken.isRedeemed !== said.isRedeemed) return;
  floor.ledger.keepHeard(said);
  tellsTaken(floor, account);
}

/**
 * Has the cubon of a claim be the claimer's in place of its giver's, who is the
 * one to hear of it from then on: whoever passed it on before them hears no
 * more. Whoever has signed in where the page already stood is free to go back
 * to where they had been before.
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
    const before = ledger.takenOf(id);
    ledger.keepTaken(giver, id);
    tellsTaken(floor, giver);
    if (before?.isHeard === false) tellsTaken(floor, before.account);
    if (was !== null && was.pose.room !== at?.pose.room)
      waived(floor, account, was, epochMs);
    return null;
  };
}

/** The key of the room the cubon of ID `cubon` is in: where whoever has it, or its sheet, was last seen in the cube, or where its drawing hangs; null for none. */
function roomOf({ ledger, placeNow }: Floor, cubon: string): string | null {
  const entry = ledger.all().find((each) => cubonsIn(each).includes(cubon));
  if (entry?.about === 'drawing') return entry.room;
  const place = entry?.about === 'player' ? placeNow(entry.player) : null;
  return place === null || place.ashore ? null : place.pose.room;
}

/**
 * Tells the one a cubon was taken from by whoever redeemed it, and nobody else,
 * which room it is in: there is a drawing to see, or to see made, only from then
 * on. The privacy page promises that much, and that it is told once.
 */
export const following =
  ({ cubon }: About<'follow'>, floor: Floor): Ready =>
  ({ account }) => {
    const taken = floor.ledger.takenOf(cubon);
    if (taken?.account !== account || !taken.isRedeemed) return 'gone';
    const room = roomOf(floor, cubon);
    if (room === null) return 'gone';
    heardBy(floor, account, taken);
    return { room };
  };

export const hearing =
  (said: About<'heard'>, floor: Floor): Ready =>
  ({ account }) => {
    heardBy(floor, account, said);
    return null;
  };

/**
 * Has a cubon become a sheet of paper, and its player stand in the stall of its
 * restroom with it. That one trip costs nothing, whatever it would have been;
 * an earlier one still owed for is paid for first. Whoever the cubon was taken
 * from hears of it.
 */
export async function redeeming(
  { cubon: id }: About<'redeem'>,
  floor: Floor,
): Promise<Ready> {
  const { ledger, altered, write, carry, restroomOf, stallIn } = floor;
  const room = restroomOf(id, isTakenIn(altered()));
  const key = roomKey(room);
  const pose = stallIn(await settingAt(room));
  return ({ account, at, epochMs }) => {
    const { cubons = [], hauntedSheets = [] } = ledger.pocketOf(account);
    const own = cubons.find((each) => each.id === id);
    if (own === undefined) return 'no-cubon';
    if (own.isShared === true) return 'shared-cubon';
    if (hasCubonSheet(hauntedSheets)) return 'one-sheet';
    if (isTakenIn(altered())(key)) return 'hung';
    settled(floor, account, epochMs);
    write({
      ...ledger.pocketOf(account),
      cubons: cubons.filter((each) => each !== own),
      hauntedSheets: [
        ...hauntedSheets,
        { room: key, beat: NO_BEAT, cubon: id },
      ],
    });
    const taken = ledger.takenOf(id);
    if (taken !== null) {
      ledger.keepRedeemed(id);
      tellsTaken(floor, taken.account);
    }
    const left = at ?? ledger.placeOf(account);
    if (left?.pose.room === key) return null;
    carry(account, pose);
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
