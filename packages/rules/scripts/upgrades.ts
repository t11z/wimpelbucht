/*
 * Whoever has a bay keeps it: npm run upgrades
 *
 * Takes every version that is out, as its tag has it, and plays a few worlds with its rules and its islands. Then it
 * brings them up to date with what lies here, as a server does when it is started with a newer version, and plays on.
 * Nothing in them may be gone or be something else. The same goes for everything a saved world counts on: the names in
 * it, the order of the lists that a house is written down with, the steps of the stories and the shape of the database.
 *
 * Does something have to go after all? Then `renew` says what becomes of it in the worlds out there, and MEANT that it is
 * no mistake.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Catalogue, Island, World } from '../src/index.ts';
import type { Game } from './bots.ts';

/** What an older version had and this one has no more, word for word as it is printed here up to the colon. */
const MEANT: readonly string[] = [];

const HERE = fileURLToPath(new URL('../../..', import.meta.url));
const NAMES = ['mia', 'ben', 'ida', 'tom'];
const DAYS = 6;

interface Version {
  rules: typeof import('../src/index.ts');
  bots: typeof import('./bots.ts');
  content: Catalogue;
  migrations: readonly string[];
}

async function versionIn(folder: string): Promise<Version> {
  const from = (file: string) => import(pathToFileURL(join(folder, file)).href);
  const [rules, bots, files, db] = await Promise.all([
    from('packages/rules/src/index.ts'),
    from('packages/rules/scripts/bots.ts'),
    from('packages/rules/src/files.ts'),
    from('apps/server/src/db.ts'),
  ]);
  const content = files.readContent(join(folder, 'content'), join(folder, 'packs'));
  return { rules, bots, content, migrations: db.MIGRATIONS };
}

/** Puts the files of a version into a folder. They find the libraries where those of today find them. */
function takeOut(tag: string, folder: string): void {
  const files = join(folder, 'files.tar');
  const parts = ['content', 'packs', 'packages/rules', 'apps/server/src'];
  execFileSync('git', ['archive', '--output', files, tag, ...parts], { cwd: HERE });
  execFileSync('tar', ['-xf', files, '-C', folder]);
  symlinkSync(join(HERE, 'node_modules'), join(folder, 'node_modules'), 'junction');
}

/** Everything a saved world counts on, in a few words each. */
function countsOn({ rules, content, migrations }: Version): string[] {
  const { garden, kitchen, gallery, outdoors, feasts, sea } = content;
  const all = (what: string, things: Iterable<string | { id: string }>) =>
    [...things].map((one) => `${what} ${typeof one === 'string' ? one : one.id}`);
  /** For what is written down by its place in a list. */
  const inOrder = (what: string, things: readonly unknown[]) => things.map((one, n) => `${what} ${n} is ${one}`);
  const many = (what: string, count: number) => Array.from({ length: count }, (_, n) => `${what} ${n}`);
  return [
    ...all('good', Object.keys(content.goods)),
    ...all('crop', Object.keys(content.crops)),
    ...all('craft', Object.keys(content.crafts)),
    ...all('ware', Object.keys(content.shop)),
    ...all('home of', Object.keys(content.homes)),
    ...all('later home of', Object.keys(content.moved)),
    ...all('plant', garden.plants),
    ...all('colour of flowers', garden.colours),
    ...all('dish', kitchen.dishes),
    ...all('creature', gallery.creatures),
    ...all('paving', outdoors.paving),
    ...all('piece', outdoors.pieces),
    ...all('feat', Object.keys(sea.feats)),
    ...feasts.flatMap(({ id, orders }) => [`feast ${id}`, ...all(`order for ${id}`, orders)]),
    ...Object.values(content.islands).flatMap(({ id, plots, earned, map, lists, slides, cases }) => [
      `island ${id}`,
      ...many(`plot on ${id}`, plots + earned),
      ...many(`lot on ${id}`, map?.lots.length ?? 0),
      ...inOrder(
        `list on ${id}`,
        lists.map((list) => list.id),
      ),
      ...all(`slide on ${id}`, slides),
      ...(cases ? [`cases on ${id}`] : []),
    ]),
    // A world only knows how many steps somebody has done.
    ...Object.values(content.quests).map(
      ({ id, island, steps, leaves }) =>
        `story ${id} on ${island}, ${steps.map((step) => step.id).join(' ')}${leaves ? `, leaves ${leaves}` : ''}`,
    ),
    ...Object.entries(rules.TASTES).flatMap(([kind, values], n) => [`taste ${n} is ${kind}`, ...inOrder(kind, values)]),
    ...inOrder('furniture', rules.FURNITURE_IDS),
    ...inOrder('colour of furniture', rules.TONES),
    ...migrations.map(
      (sql, n) => `migration to ${n + 1}, ${createHash('sha256').update(sql).digest('hex').slice(0, 12)}`,
    ),
  ];
}

const isTable = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const short = (value: unknown) => JSON.stringify(value)?.slice(0, 60);

/** Where the later one has less than the earlier one or says something else, and what. What has come on top is no loss. */
function lost(before: unknown, after: unknown, path: readonly string[] = []): [where: string, what: string][] {
  if (isTable(before) && isTable(after))
    return Object.keys(before).flatMap((key) => lost(before[key], after[key], [...path, key]));
  if (before === after || (path.includes('store') && Number(after) > Number(before))) return [];
  // Whose it is and in which place does not matter here.
  const where = path.map((key) => (NAMES.includes(key) || /^[-\d,]+$/.test(key) ? '*' : key)).join('.');
  return [[where, `${short(before)} is ${short(after) ?? 'gone'} now`]];
}

/** Whatever is in the way of something new goes back into the store. Then it is gone out of doors, and that is no loss. */
const isPutAway = (where: string, what: string) =>
  /[.]outdoors[.](paving|pieces)[.][*]$/.test(where) && what.endsWith('gone now');
const outside = ({ outdoors: { paving, pieces } }: Island) => Object.keys(paving).length + Object.keys(pieces).length;
const inside = ({ store }: Island) => Object.values(store).reduce((sum, count) => sum + count, 0);

/** Everybody does something at random until it is that day. */
function live({ bots, content }: Version, games: readonly Game[], roll: () => number, until: number): void {
  const houses = [content.start.house, ...Object.values(content.houses).map(({ house }) => house)];
  for (let tries = 0; tries < 60_000; tries += 1) {
    const game = games[Math.floor(roll() * games.length)];
    if (!game || game.world.day >= until) return;
    game.try(bots.whim(game, roll, houses));
  }
}

/** All houses that stand in a world or are being drawn in it. */
const housesIn = ({ players, islands }: World): string[] => [
  ...Object.values(players).flatMap(({ house, drawing }) => (drawing ? [house, drawing] : [house])),
  ...Object.values(islands).flatMap(({ plots }) =>
    plots.flatMap(({ use }) => (use?.kind === 'home' ? [use.house] : [])),
  ),
];

/** A house as this version reads it. */
const readBy = ({ rules }: Version, house: string): string | null => {
  const plan = rules.unpack(house);
  return plan && rules.pack(plan);
};

/** What a household of that version has no more once it goes on with this one, and what is there instead. */
function missing(before: Version, now: Version): Map<string, string> {
  const found = new Map<string, string>();
  const still = new Set(countsOn(now));
  for (const one of countsOn(before)) if (!still.has(one)) found.set(one, '');

  const houses = Array.from({ length: 200 }, (_, seed) => before.rules.pack(before.rules.surprise(seed)));
  for (let seed = 1; seed <= NAMES.length; seed += 1) {
    const household = new before.bots.Household(before.content, NAMES.slice(0, seed), seed);
    // Two of them begin with somebody who knows what they are doing, so that there are houses, boats and fields.
    if (seed % 2) for (let day = 0; day < DAYS / 2; day += 1) household.play({ fields: 2 });
    live(before, household.games, before.rules.chance(seed), household.day + DAYS);
    const saved: World = JSON.parse(JSON.stringify(household.games[0]?.world));
    houses.push(...housesIn(saved));

    const world = now.rules.worldSchema.parse(now.rules.renew(now.content, structuredClone(saved)));
    for (const [where, what] of lost(saved, world)) if (!isPutAway(where, what)) found.set(where, what);
    for (const [id, then] of Object.entries(saved.islands)) {
      const today = world.islands[id] ?? then;
      if (outside(then) - outside(today) > inside(today) - inside(then))
        found.set(`out of doors on ${id}`, 'something is gone, and the store has not got it');
    }
    for (const [where] of lost(world, now.rules.renew(now.content, structuredClone(world))))
      found.set(where, 'is something else every time the world is brought up to date');

    const table = { world };
    const games = Object.keys(world.players).map((name) => new now.bots.Game(now.content, name, world, table));
    live(now, games, now.rules.chance(seed), world.day + DAYS);
    now.rules.worldSchema.parse(table.world);
  }
  for (const house of houses)
    if (readBy(before, house) !== readBy(now, house)) found.set(`house ${short(house)}`, 'is another one now, or none');

  for (const one of MEANT) found.delete(one);
  return found;
}

const list = execFileSync('git', ['tag', '--list', 'v*', '--sort', 'version:refname'], { cwd: HERE, encoding: 'utf8' });
const tags = list.split('\n').filter(Boolean);
if (!tags.length) {
  console.error('No version is out, or its tag is not here: git fetch --tags');
  process.exitCode = 1;
}
const now = await versionIn(HERE);
for (const tag of tags) {
  const folder = mkdtempSync(join(tmpdir(), `wimpelbucht-${tag}-`));
  try {
    takeOut(tag, folder);
    const found = missing(await versionIn(folder), now);
    console.log(`Whoever comes from ${tag} ${found.size ? 'loses something:' : 'keeps everything.'}`);
    for (const [where, what] of found) console.log(what ? `  ${where}: ${what}` : `  ${where}`);
    if (found.size) process.exitCode = 1;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
