import { describe, expect, it } from 'vitest';
import { type About, NOTES_MAX } from '../src/index.ts';
import { aboutSchema, hereSchema, nameSchema, saySchema } from '../src/schemas.ts';

const about: About = {
  name: 'Mia',
  look: 'F0A1-9QXD-M2TP-7K3F-9QXD',
  voice: { timbre: 'warm', pitch: 310, pace: 1.05 },
  flag: { sign: 'stern', a: '#27BFB0', b: '#FFF3C4' },
  boat: {
    hull: 'deckel',
    a: '#E0527B',
    b: '#FFD24A',
    sail: 'dreieck',
    c: '#FFF3C4',
    d: '#E0527B',
    print: 'ringel',
    bow: 'keine',
  },
};

describe('a name', () => {
  it.each(['Mia', 'Jörn-Ole', 'Zoë', "O'Neil", 'Dr. Tom', 'Çağla', '小明', 'Mia 2'])('may be %s', (name) => {
    expect(nameSchema.safeParse(name).success).toBe(true);
  });
  it.each(['', '  ', '<b>Mia', 'Mia&Ben', 'a"b', '{name}', 'Annabelle-Sophie', '-Mia', 'Mia\u202Eolleh', 'a\nb'])(
    'is not %j',
    (name) => {
      expect(nameSchema.safeParse(name).success).toBe(false);
    },
  );
  it('loses the spaces around it', () => {
    expect(nameSchema.parse(' Mia ')).toBe('Mia');
  });
});

describe('what others see of somebody', () => {
  it('comes through as it is', () => {
    expect(aboutSchema.parse(about)).toEqual(about);
  });
  it('holds nothing a page could take for more than a colour, a word or a code', () => {
    for (const bad of [
      { ...about, look: '<img src=x>' },
      { ...about, flag: { ...about.flag, a: 'red;background:url(x)' } },
      { ...about, flag: { ...about.flag, sign: 'constructor()' } },
      { ...about, boat: { ...about.boat, hull: '__proto__' } },
      { ...about, more: 1 },
    ])
      expect(aboutSchema.safeParse(bad).success).toBe(false);
  });
});

describe('a message', () => {
  it('is one of a few, and nothing else', () => {
    const good = [
      { t: 'do', n: 1, action: { do: 'gather', source: 'driftwood', spot: 0 } },
      { t: 'about', about },
      { t: 'notes', notes: '{"seen":{"hello":true}}' },
      { t: 'here', here: { where: 'home:p1', x: 1.5, z: -3, y: 2.7, face: 3.14, pace: 5.2, does: 'sit' } },
      ...['bay', 'sample.isle', 'room:ministry', 'room:sample.den'].map((where) => ({
        t: 'here',
        here: { where, x: 0, z: 0, face: 0, pace: 0 },
      })),
      { t: 'away', away: true },
      { t: 'whole' },
    ];
    for (const message of good) expect(saySchema.safeParse(message).success, message.t).toBe(true);
    const bad = [
      { t: 'do', n: 0, action: { do: 'come' } },
      { t: 'do', n: 1, action: { do: 'win' } },
      { t: 'done', seq: 1 },
      { t: 'notes', notes: '[1]' },
      { t: 'notes', notes: 'no' },
      { t: 'notes', notes: JSON.stringify({ a: 'x'.repeat(NOTES_MAX) }) },
      { t: 'whole', please: true },
      null,
      'whole',
    ];
    for (const message of bad) expect(saySchema.safeParse(message).success, JSON.stringify(message)).toBe(false);
  });
  it('does not lead anywhere that cannot be', () => {
    const here = { where: 'bay', x: 0, z: 0, face: 0, pace: 0 };
    expect(hereSchema.safeParse(here).success).toBe(true);
    for (const bad of [
      { x: Number.NaN },
      { x: 1e9 },
      { z: Number.POSITIVE_INFINITY },
      { where: 'Bay <b>' },
      { where: 'home:p1:p2' },
      { does: 'x y' },
    ])
      expect(hereSchema.safeParse({ ...here, ...bad }).success).toBe(false);
  });
});
