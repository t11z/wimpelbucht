import { gzipSync } from 'node:zlib';
import { BOX_SIGN, type Box, type Invitation } from '@wimpelbucht/protocol';
import { apply, newWorld, type World } from '@wimpelbucht/rules';
import { describe, expect, it } from 'vitest';
import * as store from '../src/store.ts';
import { ABOUT, Bench, content, gather } from './bench.ts';

/** What the page of somebody who has played alone for a day would pack. */
function played(): World {
  let world = newWorld(content, 11);
  for (const action of [{ do: 'come' }, gather(0), { do: 'dig', plot: 0 }, { do: 'sleep' }, gather(1)] as const) {
    const outcome = apply(content, world, 'me', action);
    if (!outcome.ok) throw new Error(`${action.do}: ${outcome.reason}`);
    world = outcome.world;
  }
  return world;
}
const NOTES = '{"name":"Mia","seen":{"hello":true}}';
const box = (world: unknown = played(), players: Box['players'] = { me: { about: ABOUT, notes: NOTES } }) =>
  BOX_SIGN + gzipSync(JSON.stringify({ format: 1, world, players })).toString('base64url');

describe('somebody who has played alone', () => {
  it('moves in with their bay, and goes on where they have stopped', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const text = (box().match(/.{1,76}/g) ?? []).join('\n');
    expect((await host.post('/api/world', { box: text })).statusCode).toBe(200);
    expect((await host.household()).players).toEqual([{ id: 'me', about: ABOUT, on: false }]);
    const page = await host.open('me');
    const { world, notes } = page.whole;
    expect(notes).toBe(NOTES);
    expect(world.day).toBe(2);
    expect(world.players.me).toMatchObject({ present: true, asleep: false });
    expect(world.islands).toEqual(played().islands);
    expect(page.do(gather(2)).ok).toBe(true);
    // The others come afterwards and find a lot that is free.
    const guest = await host.open(await host.newPlayer());
    expect(guest.whole.world.players[guest.player]?.lot).toBe(1);
    const [household] = store.listHouseholds(bench.db);
    expect(store.listSnapshots(bench.db, household?.id ?? '').map(({ why }) => why)).toContain('brought');
  });

  it('comes too late when somebody lives there already', async () => {
    const host = await (await Bench.open()).host();
    await host.newPlayer();
    const answer = await host.post('/api/world', { box: box() });
    expect([answer.statusCode, answer.json().error]).toEqual([409, 'lived_in']);
  });

  it('needs the device of the host for it', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const guest = await bench.pair((await host.post('/api/invitations')).json<Invitation>().code);
    expect((await guest.post('/api/world', { box: box() })).statusCode).toBe(403);
  });

  const strange = played();
  Object.assign(strange.islands.bay?.store ?? {}, { moonstone: 1 });
  const other = played();
  other.players.you = { ...other.players.me, lot: 1 } as World['players'][string];
  it.each([
    ['a word', 'hello', 'broken_box'],
    ['only the beginning of a box', box().slice(0, 400), 'broken_box'],
    ['a box with nothing in it', box({}), 'broken_box'],
    ['a box without the people', box(played(), {}), 'broken_box'],
    ['a box in which somebody lives who is not named', box(other), 'broken_box'],
    [
      'a box with a name that is none',
      box(played(), { me: { about: { ...ABOUT, name: '<b>' }, notes: NOTES } }),
      'broken_box',
    ],
    [
      'a box that becomes far too large',
      BOX_SIGN + gzipSync(Buffer.alloc(40_000_000)).toString('base64url'),
      'broken_box',
    ],
    ['a box from a later version', box(strange), 'strange_box'],
  ])('is told so if the text is %s, and nothing changes', async (_, text, error) => {
    const host = await (await Bench.open()).host();
    expect((await host.post('/api/world', { box: text })).json().error).toBe(error);
    expect((await host.household()).players).toEqual([]);
  });
});
