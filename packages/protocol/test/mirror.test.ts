import { type Action, type Catalogue, chance, newWorld, type World } from '@wimpelbucht/rules';
import { readContent } from '@wimpelbucht/rules/files';
import { apply } from '@wimpelbucht/rules/play';
import { describe, expect, it } from 'vitest';
import { Game, whim } from '../../rules/scripts/bots.ts';
import { type Change, type Hear, Mirror, type Say, sumOf } from '../src/index.ts';

const folder = (name: string) => new URL(`../../../${name}`, import.meta.url).pathname;
const content = readContent(folder('content'), folder('packs'));
const HOUSES = [content.start.house, ...Object.values(content.houses).map(({ house }) => house)];

/** A server without a net: it judges one deed after the other and tells everybody. */
class Judge {
  world: World;
  seq = 0;
  readonly judged = new Map<string, number>();
  readonly lines = new Map<string, Line>();

  constructor(seed: number) {
    this.world = newWorld(content, seed);
  }

  join(by: string): Line {
    this.server(by, { do: 'come' });
    const line = new Line(this, by);
    this.lines.set(by, line);
    return line;
  }
  whole(by: string): Extract<Hear, { t: 'world' }> {
    const [n, world] = [this.judged.get(by) ?? 0, structuredClone(this.world)];
    return { t: 'world', seq: this.seq, n, world, by, members: {}, notes: null, build: null, content: 'one' };
  }
  /** The server acts by itself, as it does when somebody comes or leaves. */
  server(by: string, action: Action): void {
    this.do(by, action);
  }
  hear(by: string, say: Say): void {
    if (say.t === 'whole') this.lines.get(by)?.down.push(this.whole(by));
    if (say.t !== 'do' || say.n <= (this.judged.get(by) ?? 0)) return;
    this.judged.set(by, say.n);
    const refusal = this.do(by, say.action, say.n);
    if (refusal) this.lines.get(by)?.down.push(refusal);
  }
  private do(by: string, action: Action, n?: number): Hear | null {
    const outcome = apply(content, this.world, by, action);
    if (!outcome.ok) return n === undefined ? null : { t: 'refused', n, reason: outcome.reason, goods: outcome.goods };
    this.world = outcome.world;
    this.seq += 1;
    const sum = sumOf(this.world);
    for (const { down } of this.lines.values()) down.push({ t: 'done', seq: this.seq, by, action, sum, n });
    return null;
  }
}

/** A page and its connection. What is under way lies in "up" and "down". */
class Line {
  readonly up: Say[] = [];
  readonly down: Hear[] = [];
  readonly changes: Change[] = [];
  readonly mirror: Mirror;
  readonly #judge: Judge;
  readonly by: string;

  constructor(judge: Judge, by: string) {
    this.#judge = judge;
    this.by = by;
    this.mirror = new Mirror(content, judge.whole(by), (say) => this.up.push(say));
  }
  arrive(count = Number.POSITIVE_INFINITY): void {
    for (let i = 0; i < count && this.up.length; i += 1) this.#judge.hear(this.by, this.up.shift() as Say);
  }
  read(count = Number.POSITIVE_INFINITY): Change[] {
    const changes: Change[] = [];
    for (let i = 0; i < count && this.down.length; i += 1) {
      const change = this.mirror.hear(JSON.parse(JSON.stringify(this.down.shift())));
      if (change) changes.push(change);
    }
    return changes;
  }
  /** The connection breaks, and whatever was under way is gone. Then there is a new one. */
  break(): void {
    this.up.length = 0;
    this.down.length = 0;
    this.down.push(this.#judge.whole(this.by));
    this.read();
    this.mirror.repeat();
  }
}

const gather = (spot: number): Action => ({ do: 'gather', source: 'driftwood', spot });
const wood = (world: World) => world.islands.bay?.store.driftwood ?? 0;

describe('a page', () => {
  it('shows what one does at once, and the server agrees later', () => {
    const judge = new Judge(3);
    const mia = judge.join('mia');
    const before = wood(judge.world);
    expect(mia.mirror.act(gather(0)).ok).toBe(true);
    expect(wood(mia.mirror.world)).toBeGreaterThan(before);
    expect(wood(judge.world)).toBe(before);
    expect(mia.mirror.isWaiting).toBe(true);
    mia.arrive();
    expect(mia.read()).toEqual([]);
    expect(mia.mirror.isWaiting).toBe(false);
    expect(mia.mirror.world).toEqual(judge.world);
  });

  it('sends nothing that cannot work anyway', () => {
    const mia = new Judge(3).join('mia');
    mia.mirror.act(gather(0));
    expect(mia.mirror.act(gather(0))).toMatchObject({ ok: false, reason: 'picked' });
    expect(mia.up).toHaveLength(1);
  });

  it('puts the own deeds on top of what the others have done in the meantime', () => {
    const judge = new Judge(3);
    const [mia, ben] = [judge.join('mia'), judge.join('ben')];
    mia.read();
    const start = wood(judge.world);
    mia.mirror.act(gather(0));
    ben.mirror.act(gather(1));
    ben.arrive();
    const [change] = mia.read();
    expect(change).toMatchObject({ what: 'deed', by: 'ben', action: gather(1) });
    expect(wood(mia.mirror.world)).toBeGreaterThan(start + 1);
    mia.arrive();
    mia.read();
    expect(mia.mirror.world).toEqual(judge.world);
  });

  it('hears of the night, and of the evening, that two of them bring about at the same moment', () => {
    for (const [action, what] of [
      [{ do: 'sleep' }, 'night'],
      [{ do: 'rest', until: 'evening' }, 'time'],
    ] as const) {
      const judge = new Judge(3);
      const [mia, ben] = [judge.join('mia'), judge.join('ben')];
      for (const line of [mia, ben]) line.read();
      // Each of them thinks that the other one is still up.
      for (const { mirror } of [mia, ben]) expect(mirror.act(action)).toMatchObject({ ok: true, news: [] });
      ben.arrive();
      mia.arrive();
      for (const line of [mia, ben]) {
        const news = line.read().flatMap((change) => (change.what === 'deed' ? change.news : []));
        expect(news.filter((one) => one.what === what)).toHaveLength(1);
        expect(line.mirror.world).toEqual(judge.world);
      }
    }
  });

  it('takes back what somebody else was faster with', () => {
    const judge = new Judge(3);
    const [mia, ben] = [judge.join('mia'), judge.join('ben')];
    mia.read();
    mia.mirror.act(gather(0));
    ben.mirror.act(gather(0));
    ben.arrive();
    mia.arrive();
    const changes = mia.read();
    expect(changes.map(({ what }) => what)).toEqual(['deed', 'refused']);
    expect(changes[1]).toMatchObject({ action: gather(0), reason: 'picked' });
    expect(mia.mirror.world).toEqual(judge.world);
  });

  it('says everything again that may have been lost with the connection, and nothing twice', () => {
    const judge = new Judge(3);
    const mia = judge.join('mia');
    for (const spot of [0, 1, 2]) mia.mirror.act(gather(spot));
    // The first one arrives, but nobody hears the answer.
    mia.arrive(1);
    mia.break();
    expect(mia.up).toHaveLength(2);
    mia.arrive();
    mia.read();
    expect(judge.seq).toBe(4);
    expect(mia.mirror.world).toEqual(judge.world);
  });

  it('hands over what is still open before its page loads itself again, and shows nothing of the new world', () => {
    const judge = new Judge(3);
    const mia = judge.join('mia');
    for (const spot of [0, 1, 2]) mia.mirror.act(gather(spot));
    mia.arrive(1);
    mia.up.length = 0;
    const shown = mia.mirror.world;
    mia.mirror.leave(judge.whole('mia'));
    expect(mia.up).toHaveLength(2);
    mia.arrive();
    expect(judge.seq).toBe(4);
    expect(mia.mirror.world).toBe(shown);
  });

  it('asks for everything once more when it has lost the thread', () => {
    const judge = new Judge(3);
    const [mia, ben] = [judge.join('mia'), judge.join('ben')];
    mia.read();
    ben.mirror.act(gather(0));
    ben.mirror.act(gather(1));
    ben.arrive();
    mia.down.shift();
    expect(mia.read()).toEqual([{ what: 'lost' }]);
    mia.arrive();
    expect(mia.read()).toEqual([{ what: 'whole' }]);
    expect(mia.mirror.world).toEqual(judge.world);
  });

  it('notices a world that is not the same any more', () => {
    const judge = new Judge(3);
    const [mia, ben] = [judge.join('mia'), judge.join('ben')];
    mia.read();
    // As if a cosmic ray had given the household a plank.
    judge.world = structuredClone(judge.world);
    Object.assign(judge.world.islands.bay?.store ?? {}, { plank: 11 });
    ben.mirror.act(gather(0));
    ben.arrive();
    expect(mia.read()).toEqual([{ what: 'lost' }]);
    mia.arrive();
    mia.read();
    expect(mia.mirror.world.islands.bay?.store.plank).toBe(11);
  });
});

describe('four pages at once', () => {
  /** What all of them have been told in one long game. */
  const play = (seed: number) => {
    const roll = chance(seed);
    const judge = new Judge(seed);
    // Enough to begin with, and little enough to quarrel about.
    for (const { store } of Object.values(judge.world.islands))
      for (const good of Object.keys((content as Catalogue).goods)) store[good] = 5;
    const lines = ['mia', 'ben', 'ida', 'tom'].map((name) => judge.join(name));
    const games = lines.map((line) => new Game(content, line.by, line.mirror.world));
    const seen = { deed: 0, refused: 0, whole: 0, lost: 0 };
    let deeds = 0;
    for (let step = 0; step < 6000; step += 1) {
      const k = Math.floor(roll() * lines.length);
      const [line, game] = [lines[k], games[k]];
      if (!line || !game) throw new Error('Nobody there.');
      const luck = roll();
      if (luck < 0.004) line.break();
      else if (luck < 0.45) {
        game.world = line.mirror.world;
        if (line.mirror.act(whim(game, roll, HOUSES)).ok) deeds += 1;
      } else if (luck < 0.72) line.arrive(1 + Math.floor(roll() * 3));
      else for (const { what } of line.read(1 + Math.floor(roll() * 6))) seen[what] += 1;
    }
    for (const line of lines) line.arrive();
    for (const line of lines) line.read();
    for (const line of lines) {
      expect(line.mirror.isWaiting).toBe(false);
      expect(line.mirror.world).toEqual(judge.world);
    }
    expect(deeds).toBeGreaterThan(200);
    expect(seen.deed).toBeGreaterThan(200);
    // Whatever happens, the same rules lead to the same world. Nobody ever had to ask.
    expect(seen.lost).toBe(0);
    return seen;
  };

  it('come to the same world, however slow and shaky the net is', { timeout: 30_000 }, () => {
    const games = [1, 2, 3, 4].map(play);
    // Now and then two of them have wanted the same thing, and one was too late.
    expect(games.reduce((sum, { refused }) => sum + refused, 0)).toBeGreaterThan(0);
  });
});
