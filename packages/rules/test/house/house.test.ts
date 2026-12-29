import { describe, expect, it } from 'vitest';
import {
  BORDERS,
  bill,
  COUNTABLE,
  chance,
  change,
  FURNITURE_IDS,
  facts,
  findPlace,
  fulfils,
  hut,
  isEmpty,
  isSame,
  keyOf,
  LEVELS,
  lacking,
  N,
  OPEN,
  type Plan,
  pack,
  partOf,
  pick,
  roofsOf,
  SHUT,
  sum,
  surprise,
  TASTES,
  tidy,
  towards,
  trouble,
  unpack,
  WAY,
} from '../../src/index.ts';
import { content } from '../world.ts';

const SEEDS = Array.from({ length: 300 }, (_, seed) => seed);
/** A surprise that somebody has painted and furnished. */
function lived(seed: number): Plan {
  const roll = chance(seed + 1);
  const plan = surprise(seed);
  for (const [what, values] of Object.entries(TASTES))
    if (what !== 'corner' && roll() < 0.6) plan.want(what, pick(roll, [...values]));
  for (const room of plan.rooms())
    for (let n = 0; n < 4; n += 1) {
      const thing = findPlace(plan, pick(roll, FURNITURE_IDS), room, { near: [roll() * 6, roll() * 6] });
      if (thing) plan.things.push(thing);
    }
  return plan;
}

describe('a house', () => {
  it('stays one whatever is offered and chosen', () => {
    for (const seed of SEEDS) {
      let plan = surprise(seed);
      const roll = chance(seed);
      for (let n = 0; n < 12; n += 1) {
        const key = pick(roll, BORDERS);
        if (!plan.context(key)) continue;
        const offers = plan.offers(key);
        expect(offers).toContain(plan.of(key));
        plan = plan.with(key, pick(roll, offers)) ?? plan;
        expect(plan.flaws()).toEqual([]);
      }
    }
  });

  it('grows and shrinks room by room and never falls apart', () => {
    for (const seed of SEEDS) {
      const roll = chance(seed);
      let plan = hut();
      for (let n = 0; n < 25; n += 1) {
        const [i, k] = [Math.floor(roll() * N), Math.floor(roll() * N)];
        const before = plan.rooms().length;
        const [next, more] = roll() < 0.65 ? [plan.add(i, k), 1] : [plan.remove(i, k), -1];
        if (!next) continue;
        expect(next.flaws()).toEqual([]);
        expect(next.rooms().length).toBe(before + more);
        plan = next;
      }
    }
  });

  it('always keeps a door, a way to every room and at least one room', () => {
    const small = hut();
    expect(small.canRemove(1, 1)).toBe(false);
    expect(small.offers(keyOf('z', 1, N - 1, 0))).toEqual([WAY]);
    const tower = small.add(1, 1);
    expect(tower?.of(keyOf('y', 1, 1, 0))).toBe(WAY);
    expect(tower?.offers(keyOf('y', 1, 1, 0))).toEqual([WAY, OPEN]);
    expect(small.with(keyOf('z', 1, 1, 0), 0)).not.toBeNull();
  });

  it('is never higher than three rooms', () => {
    let plan: Plan | null = hut();
    for (let n = 1; n < LEVELS; n += 1) plan = plan?.add(1, 1) ?? null;
    expect(plan?.storeys(1, 1)).toBe(LEVELS);
    expect(plan?.canAdd(1, 1)).toBe(false);
  });

  it('has a roof over every room that has no other room and no sky above it', () => {
    for (const seed of SEEDS) {
      const plan = surprise(seed);
      const covered = roofsOf(plan).reduce((n, { cells }) => n + cells.length, 0);
      const tops = plan
        .rooms()
        .filter(([i, k, j]) => !plan.isRoom(i, k, j + 1) && plan.of(keyOf('y', i, k, j)) === SHUT);
      expect(covered).toBe(tops.length);
    }
  });
});

describe('a house as a text', () => {
  it('comes back exactly as it was', () => {
    for (const seed of SEEDS) {
      const plan = lived(seed);
      const text = pack(plan);
      const again = unpack(text);
      expect(again && pack(again)).toBe(text);
      expect(again && isSame(again, plan)).toBe(true);
      expect(again?.flaws()).toEqual([]);
    }
  });

  it('is none if it is anything else', () => {
    const [text] = [pack(lived(3))];
    for (const other of ['', ' ', '.', '..', 'äöü', text.slice(1), `${text}A`, `${text}.AAAA`, 'A'.repeat(9000)])
      expect(unpack(other), other.slice(0, 40)).toBeNull();
  });

  it('never breaks anything, whatever somebody types', () => {
    const roll = chance(11);
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_..';
    let houses = 0;
    for (let n = 0; n < 4000; n += 1) {
      const text = Array.from({ length: Math.floor(roll() * 24) }, () => pick(roll, [...letters])).join('');
      const plan = unpack(text);
      if (!plan) continue;
      houses += 1;
      expect(plan.flaws()).toEqual([]);
    }
    expect(houses).toBeLessThan(400);
  });
});

describe('furniture', () => {
  it('stands only where one can still walk past it', () => {
    for (const seed of SEEDS) {
      const plan = lived(seed);
      for (const thing of plan.things) expect(trouble(plan, thing)).toBeNull();
    }
  });

  it('moves aside when a wall changes, and only what finds no place is lost', () => {
    for (const seed of SEEDS) {
      const plan = lived(seed);
      const roll = chance(seed);
      const key = pick(
        roll,
        BORDERS.filter((border) => plan.context(border)),
      );
      const next = plan.with(key, pick(roll, plan.offers(key)));
      if (!next) continue;
      const before = next.things.length;
      const lost = tidy(next);
      expect(next.things.length + lost.length).toBe(before);
      for (const thing of next.things) expect(trouble(next, thing)).toBeNull();
    }
  });
});

describe('the bill', () => {
  it('names only goods that exist, and grows with every room', () => {
    for (const seed of SEEDS.slice(0, 100)) {
      const plan = lived(seed);
      for (const good of Object.keys(bill(plan, content.building))) expect(content.goods[good]).toBeDefined();
    }
    const two = hut().add(0, 1);
    expect(two).not.toBeNull();
    const total = (plan: Plan) => Object.values(bill(plan, content.building)).reduce((a, b) => a + b, 0);
    expect(two && total(two)).toBeGreaterThan(total(hut()));
  });

  it('asks for something new on every storey', () => {
    const goods = (plan: Plan | null) => Object.keys(plan ? bill(plan, content.building) : {});
    const [one, two, three] = [hut(), hut().add(1, 1), hut().add(1, 1)?.add(1, 1) ?? null];
    expect(goods(one)).not.toContain('beam');
    expect(goods(two)).toContain('beam');
    expect(goods(two)).not.toContain('screw');
    expect(goods(three)).toEqual(expect.arrayContaining(['beam', 'screw']));
  });
});

describe('the way from one house to another', () => {
  it('leads through houses only and arrives', () => {
    for (const seed of SEEDS.slice(0, 120)) {
      const [from, to] = [lived(seed), lived(seed + 1000)];
      let [now, steps] = [from, 0];
      for (let next = towards(now, to); next; next = towards(now, to)) {
        expect(next.flaws()).toEqual([]);
        for (const thing of next.things) expect(trouble(next, thing)).toBeNull();
        now = next;
        steps += 1;
        if (steps > 200) throw new Error(`No end between ${seed} and ${seed + 1000}.`);
      }
      expect(isSame(now, to)).toBe(true);
    }
  });

  it('can be begun with whatever the store holds', () => {
    for (const seed of SEEDS.slice(0, 80)) {
      const [from, to] = [lived(seed), lived(seed + 1000)];
      const paid = bill(from, content.building);
      const { due } = change(paid, bill(to, content.building));
      const roll = chance(seed);
      const store = Object.fromEntries(Object.entries(due).map(([good, n]) => [good, Math.floor(n * roll())]));
      const can = (house: Plan) => !lacking(store, change(paid, bill(house, content.building)).due);
      const part = partOf(from, to, can);
      if (!part) continue;
      expect(can(part)).toBe(true);
      expect(part.flaws()).toEqual([]);
      for (const thing of part.things) expect(trouble(part, thing)).toBeNull();
    }
  });

  it('does not let a room that is too dear hold up a chair', () => {
    const from = hut();
    const to = from.add(0, 1);
    const chair = to && findPlace(to, 'chair', [1, 1, 0]);
    if (!to || !chair) throw new Error('The hut has no room for a chair.');
    to.things.push(chair);
    const paid = bill(from, content.building);
    const can = (store: Record<string, number>) => (house: Plan) =>
      !lacking(store, change(paid, bill(house, content.building)).due);
    expect(partOf(from, to, can({}))).toBeNull();
    const part = partOf(from, to, can({ plank: 1 }));
    expect(part?.rooms().length).toBe(from.rooms().length);
    expect(part?.things).toEqual([chair]);
    expect(isSame(partOf(from, to, () => true) ?? from, to)).toBe(true);
  });
});

describe('what can be said about a house', () => {
  it('counts what somebody would count', () => {
    const plan = hut();
    expect(facts(plan)).toMatchObject({ rooms: 1, storeys: 1, doors: 1, stairs: 0, halls: 0, yards: 0 });
    const tall = plan.add(1, 1);
    expect(tall && facts(tall)).toMatchObject({ rooms: 2, storeys: 2, stairs: 1, halls: 0 });
    const hall = tall?.with(keyOf('y', 1, 1, 0), OPEN);
    expect(hall && facts(hall)).toMatchObject({ stairs: 0, halls: 1 });
    const yard = plan.with(keyOf('y', 1, 1, 0), OPEN);
    expect(yard && facts(yard)).toMatchObject({ yards: 1 });
  });

  it('knows a number for everything that can be wished for', () => {
    const all = facts(lived(5));
    for (const id of COUNTABLE) expect(all[id], id).toBeTypeOf('number');
  });

  it('answers wishes with all their parts', () => {
    const plan = hut();
    expect(fulfils(plan, [{ count: ['rooms'], most: 1 }])).toBe(true);
    expect(
      fulfils(plan, [
        { count: ['rooms'], most: 1 },
        { count: ['bed'], least: 1 },
      ]),
    ).toBe(false);
    for (const what of ['bed', 'table']) {
      const thing = findPlace(plan, what, [1, 1, 0]);
      if (thing) plan.things.push(thing);
    }
    expect(fulfils(plan, [{ together: ['bed', 'table'] }])).toBe(true);
    expect(fulfils(plan, [{ together: ['bed', 'piano'] }])).toBe(false);
    plan.want('wall', 'rose');
    expect(fulfils(plan, [{ wears: 'wall', value: 'rose' }])).toBe(true);
    expect(fulfils(plan, [{ wears: 'wall', value: 'mint' }])).toBe(false);
  });
});

it('gives nothing for nothing', () => {
  expect(isEmpty(sum())).toBe(true);
});
