import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { idOf, standing } from './world.test-kit';

const DAY = 24 * 60 * 60 * 1000;

describe('a session whose key is retired', () => {
  it('is refused, and tells the page nothing of the player', async () => {
    const { page, sessionOf, retire } = standing();
    const session = await sessionOf(idOf(1));
    retire(idOf(1));
    const late = page();
    const hello = { do: 'hello', since: 0, session } as const;
    assert.equal(await late.ask(hello), 'signed-out');
    assert.deepEqual(late.news('welcome'), []);
    assert.equal(late.balance(), undefined);
    assert.equal(await late.ask({ do: 'free', count: 5 }), 'signed-out');
  });

  it('has its open sockets closed, and nobody else’s', async () => {
    const { signedIn, page, retire } = standing();
    const [one, two, other] = [
      await signedIn(idOf(1)),
      await signedIn(idOf(1)),
      await signedIn(idOf(2)),
    ];
    const nobody = page();
    await nobody.ask({ do: 'hello', since: 0 });
    retire(idOf(1));
    assert.deepEqual(
      [one, two, other, nobody].map((mine) => mine.isOpen()),
      [false, false, true, true],
    );
    assert.equal(await other.ask({ do: 'free', count: 5 }), null);
  });

  it('is refused where the key goes while it says hello', async () => {
    const { page, sessionOf, retire } = standing();
    const session = await sessionOf(idOf(1));
    const mine = page();
    const answer = mine.ask({ do: 'hello', since: 0, session });
    retire(idOf(1));
    assert.equal(await answer, 'signed-out');
    assert.deepEqual(mine.news('welcome'), []);
  });

  it('is let in again once pardoned, over a restart as well, and no other is', async () => {
    const { page, sessionOf, retire, pardon, restart } = standing();
    const hello = async (id: string) =>
      page().ask({ do: 'hello', since: 0, session: await sessionOf(id) });
    retire(idOf(1), idOf(2));
    pardon(idOf(1));
    assert.equal(await hello(idOf(1)), null);
    restart();
    assert.equal(await hello(idOf(1)), null);
    assert.equal(await hello(idOf(2)), 'signed-out');
  });

  it('stays refused over a restart, for as long as it could have lasted', async () => {
    const { clock, page, sessionOf, retire, restart } = standing();
    const session = await sessionOf(idOf(1));
    retire(idOf(1));
    restart();
    clock.now += 29 * DAY;
    // Another key's retirement clears out only what is past its time.
    retire(idOf(2));
    const hello = { do: 'hello', since: 0, session } as const;
    assert.equal(await page().ask(hello), 'signed-out');
  });
});
