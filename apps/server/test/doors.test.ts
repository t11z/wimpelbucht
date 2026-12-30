import { gunzipSync } from 'node:zlib';
import type { DeviceCard, Invitation } from '@wimpelbucht/protocol';
import { describe, expect, it } from 'vitest';
import * as store from '../src/store.ts';
import { PATIENCE } from '../src/table.ts';
import { ABOUT, Bench, Browser, content, gather, ORIGIN, volume } from './bench.ts';

describe('a device', () => {
  it('without a household sees nothing but that', async () => {
    const browser = new Browser(await Bench.open());
    expect((await browser.get('/api/state')).json()).toEqual({ origin: ORIGIN, passkeys: false, household: null });
    for (const [method, url] of [
      ['GET', `/api/content/${volume.id}`],
      ['GET', '/api/devices'],
      ['POST', '/api/players'],
      ['POST', '/api/invitations'],
    ] as const)
      expect((await browser.ask({ method, url, ...(method === 'POST' ? { payload: {} } : {}) })).statusCode, url).toBe(
        401,
      );
  });

  it('moves in with the code from the log, which works once', async () => {
    const bench = await Bench.open();
    const code = bench.firstCode();
    const host = await bench.pair(code.toLowerCase().replaceAll('-', ' '));
    expect(await host.household()).toEqual({
      host: true,
      content: volume.id,
      looks: [],
      room: 4,
      players: [],
      now: null,
    });
    const other = new Browser(bench);
    expect((await other.post('/api/pair', { code })).statusCode).toBe(403);
    expect(store.issueFirstCode(bench.db, bench.now)).toBeNull();
  });

  it('finds a new code in the log whenever the server starts, and the old one is gone', async () => {
    const bench = await Bench.open();
    const old = bench.firstCode();
    const fresh = bench.firstCode();
    expect(fresh).not.toBe(old);
    expect((await new Browser(bench).post('/api/pair', { code: old })).statusCode).toBe(403);
    await bench.pair(fresh);
    expect(store.listHouseholds(bench.db)).toHaveLength(1);
  });

  it('is invited by the host, and may not invite anybody itself', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const { code, until } = (await host.post('/api/invitations')).json<Invitation>();
    expect(until).toBe(bench.now + store.CODE_TTL);
    const guest = await bench.pair(code, 'Handy');
    expect((await guest.household()).host).toBe(false);
    expect((await guest.post('/api/invitations')).statusCode).toBe(403);
    expect((await guest.get('/api/devices')).statusCode).toBe(403);
    const devices = (await host.get('/api/devices')).json<DeviceCard[]>();
    expect(devices.map(({ label, host: isHost, own }) => [label, isHost, own])).toEqual([
      ['Host', true, true],
      ['Handy', false, false],
    ]);
  });

  it('comes too late with a code that is older than a quarter of an hour', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const { code } = (await host.post('/api/invitations')).json<Invitation>();
    bench.now += store.CODE_TTL;
    expect((await new Browser(bench).post('/api/pair', { code })).statusCode).toBe(403);
  });

  it('is sent away by the host, in the middle of the game as well', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const guest = await bench.pair((await host.post('/api/invitations')).json<Invitation>().code, 'Handy');
    const page = await guest.open(await guest.newPlayer());
    const devices = (await host.get('/api/devices')).json<DeviceCard[]>();
    const own = devices.find((device) => device.own)?.id;
    const other = devices.find((device) => !device.own)?.id;
    expect((await host.delete(`/api/devices/${own}`)).statusCode).toBe(409);
    expect((await host.delete(`/api/devices/${other}`)).statusCode).toBe(200);
    await bench.settle();
    expect([page.stopped, page.closed]).toEqual(['removed', 4003]);
    expect((await guest.get('/api/state')).json()).toEqual({ origin: ORIGIN, passkeys: false, household: null });
    expect((await host.delete(`/api/devices/${other}`)).statusCode).toBe(404);
  });

  it('stays what it is when it is invited to the household it belongs to', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const { code } = (await host.post('/api/invitations')).json<Invitation>();
    const { cookie } = host;
    expect((await host.post('/api/pair', { code })).statusCode).toBe(200);
    expect(host.cookie).toBe(cookie);
    expect((await host.household()).host).toBe(true);
    // The code is still good for somebody else, and that device may become a host with a code from the server.
    const guest = await bench.pair(code, 'Handy');
    expect((await guest.household()).host).toBe(false);
    const [home] = store.listHouseholds(bench.db);
    const better = store.createCode(bench.db, home?.id ?? '', true, null, bench.now);
    expect((await guest.post('/api/pair', { code: better })).statusCode).toBe(200);
    expect((await guest.household()).host).toBe(true);
    expect(store.listHouseholds(bench.db)[0]?.devices).toBe(2);
  });

  it('leaves the old household when it joins another one', async () => {
    const bench = await Bench.open();
    const browser = await bench.host();
    const next = store.createHousehold(bench.db, 'next door', bench.now);
    await browser.newPlayer();
    await browser.post('/api/pair', { code: store.createCode(bench.db, next, true, null, bench.now) });
    expect((await browser.household()).players).toEqual([]);
    expect(store.listHouseholds(bench.db).map(({ name, devices }) => [name, devices])).toEqual([
      ['home', 0],
      ['next door', 1],
    ]);
    await browser.post('/api/unpair');
    expect(browser.cookie).toBe('');
  });
});

describe('the server', () => {
  it('only listens to pages it has delivered itself', async () => {
    const bench = await Bench.open();
    const code = bench.firstCode();
    for (const origin of ['https://elsewhere.example', 'null', undefined]) {
      const response = await bench.app.inject({
        method: 'POST',
        url: '/api/pair',
        payload: { code },
        headers: origin === undefined ? {} : { origin },
      });
      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: 'forbidden_origin' });
    }
    await bench.pair(code);
  });

  it('keeps its cookie from scripts, other pages and other hosts', async () => {
    const bench = await Bench.open();
    const response = await new Browser(bench).post('/api/pair', { code: bench.firstCode() });
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toMatch(/^__Host-wimpelbucht=/);
    for (const word of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) expect(cookie).toContain(word);
  });

  it('allows a page nothing but what comes from here', async () => {
    const bench = await Bench.open();
    const { headers } = await new Browser(bench).get('/api/state');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).toContain("connect-src 'self' wss://bucht.example");
    expect(headers).toMatchObject({ 'x-frame-options': 'DENY', 'cache-control': 'no-store' });
  });

  it('has nothing to say to what it does not understand', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    for (const payload of [{}, { code: 1 }, { code: 'x', more: true }])
      expect((await host.post('/api/pair', payload)).statusCode).toBe(400);
    expect((await host.get('/api/nothing')).statusCode).toBe(404);
  });

  it('calls the content the same at the entrance as in the game, or every page would load itself twice', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const { content } = await host.household();
    expect((await host.open(await host.newPlayer())).whole.content).toBe(content);
  });

  it('delivers the content once, and the browser keeps it', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const response = await host.get(`/api/content/${volume.id}`);
    expect(response.headers).toMatchObject({
      'cache-control': 'private, max-age=31536000, immutable',
      'content-encoding': 'gzip',
    });
    expect(JSON.parse(gunzipSync(response.rawPayload).toString('utf8'))).toEqual(JSON.parse(JSON.stringify(content)));
    expect((await host.get('/api/content/another')).statusCode).toBe(404);
  });
});

describe('the players of a household', () => {
  it('are four at most, and everybody sees who there is', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const ids = [await host.newPlayer(), await host.newPlayer(), await host.newPlayer(), await host.newPlayer()];
    const full = await host.post('/api/players');
    expect([full.statusCode, full.json().error]).toEqual([409, 'full']);
    const page = await host.open(ids[0] ?? '');
    page.say({ t: 'about', about: ABOUT });
    await bench.settle();
    const { players } = await host.household();
    expect(players.map(({ id }) => id)).toEqual(ids);
    expect(players.map(({ on }) => on)).toEqual([true, false, false, false]);
    expect(players[0]?.about).toEqual(ABOUT);
    expect(players[1]?.about).toBeNull();
  });

  it('see at the entrance how late it is in their bay, whether somebody plays or not', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const page = await host.open(await host.newPlayer());
    const morning = page.mirror.world.time;
    page.do(gather(0));
    await bench.settle();
    const { seed, day, time } = page.mirror.world;
    expect(time).toBeGreaterThan(morning);
    expect((await host.household()).now).toEqual({ seed, day, time });
    await page.shut();
    await bench.advance(PATIENCE);
    expect(bench.app.tables.peek(store.listHouseholds(bench.db)[0]?.id ?? '')).toBeUndefined();
    expect((await host.household()).now).toEqual({ seed, day, time });
  });

  it('can be sent away by the host, and leave their things to the others', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const [mia, ben] = [await host.newPlayer(), await host.newPlayer()];
    const page = await host.open(mia);
    const gone = await host.open(ben);
    gone.do({ do: 'load', goods: { stone: 2 } });
    await bench.settle();
    expect(page.mirror.world.islands.bay?.store.stone).toBe(2);
    expect((await host.delete(`/api/players/${ben}`)).statusCode).toBe(200);
    await bench.settle();
    expect(gone.stopped).toBe('removed');
    expect(Object.keys(page.mirror.world.players)).toEqual([mia]);
    expect(page.mirror.world.islands.bay?.store.stone).toBe(4);
    expect((await host.household()).players.map(({ id }) => id)).toEqual([mia]);
    expect((await host.delete(`/api/players/${ben}`)).statusCode).toBe(404);
    // Their lot is free for somebody else.
    const ida = await host.open(await host.newPlayer());
    expect(ida.mirror.world.players[ida.player]?.lot).toBe(1);
  });
});
