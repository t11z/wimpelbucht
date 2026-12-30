/*
 * Takes texts.txt apart and writes what everybody says to where the game looks for it: whole homes with their houses, the
 * cast, chats, and the talks of the island and of its quests. Whatever else stands in those files stays as it is.
 *
 *   node packs/treehouse/workshop/texts.mjs && npx biome check --write packs/treehouse
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pack } from '../../../apps/web/src/house/share.js';
import { HOUSES } from './homes.mjs';

const at = (path) => new URL(`../${path}.json`, import.meta.url);
const read = (path) => (existsSync(at(path)) ? JSON.parse(readFileSync(at(path), 'utf8')) : {});
const write = (path, data) => {
  mkdirSync(new URL('.', at(path)), { recursive: true });
  writeFileSync(at(path), `${JSON.stringify(data, null, 2)}\n`);
};
const problems = [];
const fits = (text, most) => {
  if (text.length > most) problems.push(`${text.length} instead of ${most}: ${text}`);
  return text;
};

const MOODS = ['happy', 'thinking', 'caring', 'amazed'];
/** "Some words > there" */
const leading = (row) => {
  const [, text, to] = /^(.*?)(?: > (\S+))?$/.exec(row);
  return { text, to };
};
/**
 * One talk. A bubble begins with its name and then says who speaks (if somebody else does), in which mood, and what else
 * happens: by=, cue=, note=, noted=<note>:<bubble>. Below it stand the answers.
 */
function talkOf(rows, speaker) {
  const [nodes, lines] = [{}, {}];
  let name = null;
  for (const row of rows) {
    if (row.startsWith('- ')) {
      const { text, to } = leading(row.slice(2));
      nodes[name].ask ??= [];
      nodes[name].ask.push(to);
      lines[`${name}.${nodes[name].ask.length}`] = fits(text, 48);
      continue;
    }
    const cut = row.indexOf(': ');
    const [id, ...rest] = row.slice(0, cut).split(' ');
    const { text, to } = leading(row.slice(cut + 2));
    const node = { who: speaker };
    for (const word of rest) {
      const [key, value] = word.split('=');
      if (key === 'by') node.who = value;
      else if (key === 'noted') node.noted = Object.fromEntries([value.split(':')]);
      else if (key === 'stop') node.stop = true;
      else if (value) node[key] = value;
      else if (MOODS.includes(key)) node.mood = key;
      else problems.push(`what is "${word}"? ${row}`);
    }
    if (to) node.go = to;
    name = id;
    nodes[name] = node;
    lines[name] = fits(text, 110);
  }
  for (const [id, node] of Object.entries(nodes))
    for (const to of [...(node.ask ?? []), ...(node.go ? [node.go] : []), ...Object.values(node.noted ?? {})])
      if (!nodes[to]) problems.push(`"${id}" leads to "${to}", which is not there`);
  return { nodes, lines };
}
/** All talks of a block, and all their lines with the name of the talk in front. */
function talksOf(talks, speaker) {
  const [all, lines] = [{}, {}];
  for (const [name, rows] of talks) {
    const talk = talkOf(rows, speaker);
    all[name] = talk.nodes;
    for (const [id, text] of Object.entries(talk.lines)) lines[`${name}.${id}`] = text;
  }
  return { all, lines };
}

/** "laps day,evening in rain of autumn | the note on the door" */
function habitOf(row) {
  const [, id, when, , weathers, , seasons, , note] = /^(\w+) (\S+)( in (\S+))?( of (\S+))?( \| (.*))?$/.exec(row);
  const list = (text) => text?.split(',');
  return { habit: { id, when: list(when), seasons: list(seasons), weathers: list(weathers) }, note };
}
/** Talks inside and outside of a house: the names of the blocks begin with where they are heard. */
const heardAt = (talks, speaker) =>
  ['inside', 'outside'].map((where) =>
    talksOf(
      talks.filter(([place]) => place === where).map(([, name, rows]) => [name, rows]),
      speaker,
    ),
  );
const pair = (row) => {
  const cut = row.indexOf(' ');
  return [row.slice(0, cut), fits(row.slice(cut + 1), 110)];
};
/** "at.bell" is what somebody says to the bell they have gone to see. Everything else is said by the way. */
function saysAt(where, what, words) {
  if (what.startsWith('at.')) where.at = { ...where.at, [what.slice(3)]: words };
  else where[what] = words;
}
/** "aboard <when> <words>" and "abroad <island> <when> <words>": what somebody says in a boat, and wherever it takes them. */
function aboardOf(fields) {
  const said = {};
  for (const [key, row] of fields) {
    if (key === 'aboard') {
      const [what, words] = pair(row);
      if (what === 'find') said.find = [...(said.find ?? []), words];
      else said[what] = what === 'why' ? fits(words, 64) : words;
    }
    if (key !== 'abroad') continue;
    const cut = row.indexOf(' ');
    const island = row.slice(0, cut);
    said.islands ??= {};
    said.islands[island] ??= {};
    saysAt(said.islands[island], ...pair(row.slice(cut + 1)));
  }
  return Object.keys(said).length ? { aboard: said } : {};
}
/** plank:3 stars=2 */
const amountsOf = (words) =>
  Object.fromEntries(words.map((one) => one.split(/[=:]/)).map(([good, n]) => [good, Number(n)]));

const BLOCKS = {
  /** What is said on the island, and what its things and its guests say. Its prices and orders stay as they are. */
  island(id, fields, talks, host) {
    const about = read(`islands/${id}`);
    const { all, lines } = talksOf(talks, host);
    const [signs, crew, cheers, haunts, portraits] = [{}, {}, {}, {}, {}];
    for (const [key, rest] of fields) {
      const [what, words] = pair(rest);
      if (key === 'sign') signs[what] = words;
      if (key === 'haunt') haunts[what] = words;
      if (key === 'portraits') portraits[what] = fits(words, what === 'hall' ? 40 : 110);
      if (key === 'cheer') cheers[what] = [...(cheers[what] ?? []), fits(words, 110)];
      if (key !== 'crew') continue;
      crew[what] ??= {};
      saysAt(crew[what], ...pair(words));
    }
    const [wants, stops] = ['wants', 'stops'].map((one) => fields.find(([key]) => key === one)?.[1]);
    write(`islands/${id}`, {
      ...about,
      host,
      stops: stops.split(' '),
      talks: all,
      texts: { de: { ...about.texts.de, wants: fits(wants, 110), signs, haunts, portraits, crew, cheers, lines } },
    });
  },
  home(id, fields, talks) {
    const all = (key) => fields.filter(([one]) => one === key).map(([, words]) => words);
    const one = (key) => all(key)[0];
    const [pitch, pace, timbre] = one('voice').split(' ');
    const cast = read(`cast/${id}`);
    write(`cast/${id}`, {
      ...cast,
      id,
      voice: { pitch: Number(pitch), pace: Number(pace), timbre },
      lives: 'treehouse',
      sails: true,
      texts: { de: { name: id[0].toUpperCase() + id.slice(1), ...aboardOf(fields) } },
    });
    const habits = all('does').map(habitOf);
    const loved = Object.fromEntries(all('loves').map(pair));
    const [flower, about] = pair(one('flower'));
    const [inside, outside] = heardAt(talks, id);
    write(`homes/${id}`, {
      id,
      house: pack(HOUSES[id]),
      loves: Object.keys(loved),
      flower,
      habits: habits.map(({ habit }) => habit),
      talks: { inside: inside.all, outside: outside.all },
      texts: {
        de: {
          out: fits(one('out'), 110),
          away: fits(one('away'), 110),
          habits: Object.fromEntries(
            habits.filter(({ note }) => note).map(({ habit, note }) => [habit.id, fits(note, 110)]),
          ),
          loved: { ...loved, flower: about },
          thanks: all('thanks').map((text) => fits(text, 110)),
          later: fits(one('later'), 110),
          things: Object.fromEntries(all('thing').map(pair)),
          book: { title: one('book'), pages: all('page').map((text) => fits(text, 220)) },
          lines: { ...inside.lines, ...outside.lines },
        },
      },
    });
  },
  /** Somebody comes home to the island who has lived somewhere else until then: "@moved flora to treehouse after address". */
  moved(id, fields, talks, island, quest) {
    const all = (key) => fields.filter(([one]) => one === key).map(([, words]) => words);
    const said = (key) => fits(all(key)[0], 110);
    const habits = all('does').map(habitOf);
    const [inside, outside] = heardAt(talks, id);
    write(`moved/${id}`, {
      id,
      island,
      after: quest,
      house: pack(HOUSES[id]),
      habits: habits.map(({ habit }) => habit),
      talks: { inside: inside.all, outside: outside.all },
      texts: {
        de: {
          empty: said('empty'),
          left: said('left'),
          out: said('out'),
          away: said('away'),
          habits: Object.fromEntries(habits.map(({ habit, note }) => [habit.id, fits(note, 110)])),
          thanks: all('thanks').map((text) => fits(text, 110)),
          later: said('later'),
          things: Object.fromEntries(all('thing').map(pair)),
          book: { title: all('book')[0], pages: all('page').map((text) => fits(text, 220)) },
          lines: { ...inside.lines, ...outside.lines },
          ...aboardOf(fields),
        },
      },
    });
  },
  /** "@chat zipp-blanket by zipp": what somebody tells on a voyage, in two halves called "one" and "two". */
  chat(id, _fields, talks, who) {
    const { all, lines } = talksOf(talks, who);
    write(`chats/${id}`, { id, who, talks: all, texts: { de: { lines } } });
  },
  /** "@slide zipline on treehouse": how it is called, who has been how fast, and what the host says about it. */
  slide(id, fields, _talks, island) {
    const all = (key, most = 110) => fields.filter(([one]) => one === key).map(([, words]) => fits(words, most));
    const [least, bells] = ['least', 'bells'].map((key) => Number(all(key)[0]));
    const [name, words] = all('seat', 160)[0].split(' | ');
    const stars = all('stars')[0]
      .split(' ')
      .map((one) => one.split('='));
    const said = (key) => all(`end-${key}`)[0];
    const about = read(`islands/${island}`);
    const slide = {
      id,
      least,
      bells,
      stars: Object.fromEntries(stars.map(([what, count]) => [what, Number(count)])),
      times: all('time').map((row) => {
        const [by, seconds] = row.split(' ');
        return { by, seconds: Number(seconds) };
      }),
      texts: {
        de: {
          name: all('name')[0],
          go: all('go')[0],
          board: all('board')[0],
          seat: { name, words },
          start: all('start'),
          end: {
            first: said('first'),
            lead: said('lead'),
            bells: said('bells'),
            best: said('best'),
            again: all('again'),
          },
        },
      },
    };
    write(`islands/${island}`, { ...about, slides: [...(about.slides ?? []).filter((one) => one.id !== id), slide] });
  },
  /** "@peep earwig on treehouse": the name on the sheet, and all that is said and told behind it. */
  peep(id, fields, _talks, island) {
    const all = (key) => fields.filter(([one]) => one === key).map(([, words]) => words);
    const about = read(`islands/${island}`);
    const { de } = about.texts;
    const [news] = all('news').map((text) => fits(text, 110));
    const own = {
      name: fits(all('name')[0], 40),
      lines: Object.fromEntries(all('line').map(pair)),
      ...(news && { news }),
    };
    write(`islands/${island}`, { ...about, texts: { de: { ...de, peeps: { ...de.peeps, [id]: own } } } });
  },
  /** "@cases suri on treehouse after clues:board": what goes every day, who may have it, and what everybody says about it. */
  cases(id, fields, _talks, island, after) {
    const all = (key) => fields.filter(([one]) => one === key).map(([, words]) => words);
    const said = (key) => fits(all(key)[0], 110);
    /** Rows that begin with whom they are about, and there may be several for each. */
    const about = (key) => {
      const own = {};
      for (const [who, words] of all(key).map(pair)) own[who] = [...(own[who] ?? []), words];
      return own;
    };
    const one = (key) => Object.fromEntries(all(key).map(pair));
    const each = (names, make) => Object.fromEntries(names.map((name) => [name, make(name)]));
    const [is, traces, heard] = [one('trait'), about('traces'), about('heard')];
    const suspects = all('suspect').map((row) => {
      const [, hole, traits, gives] = /^(\S+) (.+) gives (.+)$/.exec(row);
      return { hole, is: traits.split(' '), gives: amountsOf(gives.split(' ')) };
    });
    const [described, no, yes, sorry, caught, more] = ['about', 'no', 'yes', 'sorry', 'caught', 'line'].map(about);
    const things = all('thing').map((row) => {
      const [, thing, spot, name, words] = /^(\S+) at (\S+) (.+?) \| (.+)$/.exec(row);
      return { thing, spot, name: fits(name, 40), text: fits(words, 110) };
    });
    const why = about('why');
    const ranks = all('rank').map((row) => /^(\d+) (\d+) (.+)$/.exec(row));
    const [list, order] = after.split(':');
    write(`islands/${island}`, {
      ...read(`islands/${island}`),
      cases: {
        by: id,
        after: { list, order },
        spots: Object.keys(one('spot')),
        suspects: Object.fromEntries(suspects.map(({ hole, ...own }) => [hole, own])),
        things: things.map(({ thing, spot }) => ({ id: thing, spot })),
        ranks: ranks.map(([, cases, stars]) => ({ cases: Number(cases), stars: Number(stars) })),
        texts: {
          de: {
            board: said('board'),
            pass: said('pass'),
            closed: said('closed'),
            straight: said('straight'),
            asks: all('asks').map((text) => fits(text, 110)),
            spots: one('spot'),
            traits: each(Object.keys(is), (trait) => ({ is: is[trait], traces: traces[trait], heard: heard[trait] })),
            suspects: each(
              suspects.map(({ hole }) => hole),
              (hole) => ({
                about: described[hole][0],
                no: no[hole],
                yes: yes[hole][0],
                sorry: sorry[hole][0],
                closed: caught[hole][0],
                ...(more[hole] && { lines: Object.fromEntries(more[hole].map(pair)) }),
              }),
            ),
            things: Object.fromEntries(
              things.map(({ thing, name, text }) => [
                thing,
                { name, text, why: Object.fromEntries(why[thing].map(pair)) },
              ]),
            ),
            ranks: ranks.map(([, , , name]) => fits(name, 40)),
          },
        },
      },
    });
  },
  /** "@quest address on treehouse", and in "step": needs=crew:flora, takes=plank:3, talk=, wait=. */
  quest(id, fields, talks, island) {
    const all = (key) => fields.filter(([one]) => one === key).map(([, words]) => words);
    const { all: said, lines } = talksOf(talks, null);
    const { stars, ...goods } = amountsOf(all('reward')[0].split(' '));
    const steps = all('step').map((row) => {
      const [name, ...rest] = row.split(' ');
      const { needs = '', takes = '', talk, wait } = Object.fromEntries(rest.map((word) => word.split('=')));
      return {
        id: name,
        needs: needs
          .split(',')
          .filter(Boolean)
          .map((need) => Object.fromEntries([need.split(':')])),
        takes: amountsOf(takes.split(',').filter(Boolean)),
        talk,
        wait,
      };
    });
    const goals = Object.fromEntries(all('goal').map(pair));
    write(`quests/${id}`, {
      format: 0,
      id,
      island,
      steps,
      reward: { stars, goods },
      leaves: all('leaves')[0],
      talks: said,
      texts: { de: { title: all('title')[0], goals, lines } },
    });
  },
};

const text = readFileSync(new URL('texts.txt', import.meta.url), 'utf8');
for (const block of text.split(/^@/m).slice(1)) {
  const [head, ...rows] = block.split('\n').filter((row) => row.trim());
  const [kind, id, , ...more] = head.split(' ');
  const [fields, talks] = [[], []];
  for (const row of rows) {
    if (row.startsWith('#')) talks.push([...row.slice(1).split(' '), []]);
    else if (talks.length) talks.at(-1).at(-1).push(row);
    else fields.push([row.slice(0, row.indexOf(' ')), row.slice(row.indexOf(' ') + 1)]);
  }
  BLOCKS[kind](id, fields, talks, more[0], more[2]);
}
for (const problem of problems) console.log(problem);
console.log(problems.length ? `${problems.length} problems` : 'all written');
