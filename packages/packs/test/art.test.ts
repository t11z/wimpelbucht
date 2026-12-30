import { describe, expect, it } from 'vitest';
import { draw, drawingSchema, type Kit, partSchema, shapeOf, tonesSchema, weightOf } from '../src/index.ts';

const tones = tonesSchema.parse({
  wood: { light: '#DDA56A', shade: '#C98A52' },
  red: { light: '#E2574C', shade: '#C03A38', shine: 0.4 },
  lamp: { light: '#FFE9A8', shade: '#FFC95C', lamp: 0.9 },
});
/** A kit that builds nothing and writes down what it was asked for. */
type Tiled = { borders: (axis: number, low: number, high: number) => number[]; at: (...place: number[]) => unknown[] };
type Note = { shape: string; args: unknown[]; places: unknown[]; tone?: unknown; tiled?: Tiled };
const make =
  (shape: string) =>
  (...args: unknown[]): Note => ({ shape, args, places: [] });
const kit = {
  ...Object.fromEntries(
    ['ball', 'slab', 'turned', 'limb', 'sweep', 'band', 'ring', 'plate', 'crag', 'grid'].map((name) => [
      name,
      make(name),
    ]),
  ),
  vector: (...v: number[]) => v,
  through: (_: number[], vs: number[]) => (t: number) => vs[Math.round(t * (vs.length - 1))] ?? 0,
  put: (note: Note, place: unknown) => Object.assign(note, { places: [...note.places, place] }),
  paint: (note: Note, tone: unknown) => Object.assign(note, { tone }),
  tile: (note: Note, borders: Tiled['borders'], at: Tiled['at']) => Object.assign(note, { tiled: { borders, at } }),
} as unknown as Kit<Note, number[]>;
const ball = { shape: 'ball', r: 1, tone: 'wood' };

describe('a drawing', () => {
  it('is refused if the game could not build it, or should not', () => {
    const bad: unknown[] = [
      { ...ball, shape: 'eval' },
      { ...ball, r: Number.NaN },
      { ...ball, r: 1e9 },
      { ...ball, r: 0 },
      { ...ball, fine: 1_000_000 },
      { ...ball, fine: 7.5 },
      { ...ball, scale: 0 },
      { ...ball, onclick: 'alert(1)' },
      { ...ball, tone: '__proto__' },
      { ...ball, tone: 'constructor' },
      { shape: 'plate', path: 'M0,0 L1,1"/><script>', thick: 1, tone: 'wood' },
      { shape: 'plate', path: 'url(#x)', thick: 1, tone: 'wood' },
      { shape: 'words', size: [1, 1], high: 0.2, tone: 'wood', text: { de: '<b>Hallo' } },
      { shape: 'model', file: '../../secret' },
      { shape: 'model', file: 'https' + '://example.com/a' },
      { shape: 'group', parts: [] },
      { shape: 'group', parts: [{ shape: 'joint', id: 'arm', parts: [{ ...ball, r: -1 }] }] },
    ];
    expect(partSchema.safeParse(ball).success).toBe(true);
    for (const part of bad) expect(partSchema.safeParse(part).success, JSON.stringify(part)).toBe(false);
  });

  it('has to show its outside, and may be closed from below', () => {
    const turned = (profile: number[][]) => partSchema.safeParse({ shape: 'turned', profile, tone: 'wood' }).success;
    const foot = [
      [0.2, 0],
      [0.2, 0.03],
      [0.05, 0.06],
      [0, 0.06],
    ];
    const bell = [
      [0, -0.2],
      [0.21, -0.45],
      [0.25, -0.46],
      [0.17, -0.3],
      [0, -0.02],
    ];
    for (const profile of [foot, bell]) {
      expect(turned(profile)).toBe(true);
      expect(turned(profile.toReversed())).toBe(false);
    }
    // What is flat may look up as well as down.
    for (const flat of [
      [
        [0, 0.3],
        [0.2, 0.3],
      ],
      [
        [0, -0.24],
        [0.15, -0.3],
      ],
    ]) {
      expect(turned(flat)).toBe(true);
      expect(turned(flat.toReversed())).toBe(true);
    }
  });

  it('has a surface, so that there is something to be seen of it', () => {
    const says = (part: object) =>
      partSchema.safeParse({ tone: 'wood', ...part }).error?.issues.map(({ message }) => message);
    const up = [
      [0, 0, 0],
      [0, 1, 0],
    ];
    const hose = { shape: 'sweep', path: up, r: 0.1 };
    const ribbon = { shape: 'band', path: up, wide: 0.2, thick: 0.02, across: [1, 0, 0] };
    const rock = { shape: 'crag', r: [1, 1], high: 2, seed: 3, front: [0.8, 0.1], from: 0.5, waves: [[0.1, 3, 0]] };
    const limb = { shape: 'limb', a: [0, 0, 0], b: [0, 1, 0], r: 0.1 };
    for (const fine of [hose, ribbon, rock, limb]) expect(says(fine), fine.shape).toBeUndefined();
    const still = [
      [0, 1, 0],
      [0, 1, 0],
    ];
    const cases: [string, object][] = [
      ['ends where it begins', { ...limb, a: [0, 1, 0] }],
      ['leads nowhere', { ...hose, path: still }],
      ['leads nowhere', { ...ribbon, path: still }],
      ['ends before it begins', { ...hose, from: 0.6, to: 0.4 }],
      ['ends before it begins', { ...hose, from: 1 }],
      ['goes round with less than three points', { ...hose, closed: true }],
      ['goes round with less than three points', { ...ribbon, closed: true }],
      ['has a lower edge that reaches its upper one', { ...rock, to: 0.58 }],
      ['reach its middle', { shape: 'patch', r: [1, 1], waves: [0, 90].map((turn) => [0.5, 2, turn]) }],
      ['has no surface', { shape: 'turned', profile: up.map(([r, y]) => [r, y]) }],
    ];
    for (const [message, part] of cases) expect(says(part), JSON.stringify(part)).toEqual([message]);
    // What is cut off in front of it has to leave its middle.
    expect(says({ ...rock, front: [-0.1, 0] })).toHaveLength(1);
  });

  it('puts every part into its place from the inside out, and hangs up what can move', () => {
    const { parts } = drawingSchema.parse({
      parts: [
        {
          shape: 'group',
          at: [0, 1, 0],
          parts: [
            { ...ball, at: [2, 0, 0], turn: 90, scale: 2 },
            { shape: 'joint', id: 'arm', at: [3, 0, 0], parts: [{ ...ball, tone: 'lamp' }] },
          ],
        },
      ],
    });
    const drawn = draw(kit, { parts }, tones);
    const [first] = drawn.shapes.get('plain') ?? [];
    expect(first?.places).toEqual([{ p: [2, 0, 0], r: [0, 90, 0], s: [2, 2, 2] }, { p: [0, 1, 0] }]);
    expect(first?.tone).toEqual(['#DDA56A', '#C98A52', 0, 0]);
    // What hangs on a joint lies in its frame, and the joint knows where it hangs.
    const [arm] = drawn.joints;
    expect(arm).toMatchObject({ id: 'arm', places: [{ p: [3, 0, 0] }, { p: [0, 1, 0] }] });
    expect(arm?.shapes.get('plain')?.[0]).toMatchObject({ places: [], tone: ['#FFE9A8', '#FFC95C', 0, -0.9] });
  });

  const tiled = (tone: object) => {
    const { parts } = drawingSchema.parse({ parts: [{ ...ball, tone }] });
    return draw(kit, { parts }, tones).shapes.get('plain')?.[0]?.tiled as Tiled;
  };
  it('has several tones one above the other, each of which ends where it says', () => {
    const { borders, at } = tiled({ along: 'y', tones: ['red', 'wood', 'red'], at: [-0.5, 0.5] });
    expect([-0.6, -0.4, 0.4, 0.6].map((y) => at(0, y, 0)[0])).toEqual(['#E2574C', '#DDA56A', '#DDA56A', '#E2574C']);
    // The shape is cut there and nowhere else, and only as far as it reaches.
    expect([0, 1, 2].map((axis) => borders(axis, -1, 1))).toEqual([[], [-0.5, 0.5], []]);
    expect(borders(1, 0, 1)).toEqual([0.5]);
    const wrong = { ...ball, tone: { along: 'y', tones: ['red', 'wood', 'red'], at: [1, 0] } };
    expect(partSchema.safeParse(wrong).success).toBe(false);
  });

  it('has checks from every side one looks at it', () => {
    const { borders, at } = tiled({ checks: ['red', 'wood'], size: 0.2 });
    expect([0, 1, 2].map((axis) => borders(axis, -0.25, 0.35).map((v) => Number(v.toFixed(3))))).toEqual([
      [-0.1, 0.1, 0.3],
      [-0.1, 0.1, 0.3],
      [-0.1, 0.1, 0.3],
    ]);
    const red = (...place: number[]) => at(...place)[0] === '#E2574C';
    // From the front, from above and from the side: next to each other another one, across the corner the same.
    for (const [a, b, both] of [
      [
        [0.2, 0, 0],
        [0, 0.2, 0],
        [0.2, 0.2, 0],
      ],
      [
        [0.2, 0, 0],
        [0, 0, 0.2],
        [-0.2, 0, 0.2],
      ],
      [
        [0, 0.2, 0],
        [0, 0, 0.2],
        [0, 0.2, -0.2],
      ],
    ] as [number[], number[], number[]][])
      expect([red(0, 0, 0), red(...a), red(...b), red(...both)]).toEqual([true, false, false, true]);
  });

  it('hands every shape to the kit in the words of the kit', () => {
    const shape = (part: object) => {
      const { shape: name, args } = shapeOf(kit, partSchema.parse({ tone: 'wood', ...part }) as never) as Note;
      return [name, ...args];
    };
    expect(shape(ball)).toEqual(['ball', 1, 1, 1, 28]);
    expect(shape({ shape: 'slab', size: [1, 2, 3], round: 0, edge: 0.1 })).toEqual(['slab', 1, 2, 3, 0, 0.1, 6, 4]);
    expect(shape({ shape: 'ring', r: 1, thick: 0.1, arc: 180 })).toEqual(['ring', 1, 0.1, 36, 12, Math.PI]);
    expect(shape({ shape: 'limb', a: [0, 0, 0], b: [0, 1, 0], r: [1, 2] })).toEqual([
      'limb',
      [0, 0, 0],
      [0, 1, 0],
      1,
      2,
      18,
    ]);
  });

  it('is weighed without being built', () => {
    const weight = (part: object) => weightOf(partSchema.parse('parts' in part ? part : { tone: 'wood', ...part }));
    // These are what the kit of the game really builds, counted on all 607 parts of Norwegen.
    expect(weight({ ...ball, fine: 18 })).toBe(18 * 12 * 2);
    expect(weight({ shape: 'slab', size: [1, 1, 1], round: 0.1, edge: 0.1, fine: 1, bevel: 1 })).toBe(64);
    expect(weight({ shape: 'limb', a: [0, 0, 0], b: [0, 1, 0], r: 0.1 })).toBe(576);
    expect(
      weight({
        shape: 'sweep',
        path: [
          [0, 0, 0],
          [0, 1, 0],
        ],
        r: 0.1,
        open: true,
      }),
    ).toBe(864);
    // One that goes round has round ends as well, although nobody sees them in there.
    const loop = [
      [1, 0, 0],
      [0, 0, 1],
      [-1, 0, 0],
      [0, 0, -1],
    ];
    const hoop = { shape: 'sweep', path: loop, r: 0.1, fine: 10, rows: 20, closed: true };
    expect([weight(hoop), weight({ ...hoop, open: true })]).toEqual([600, 400]);
    expect(weight({ shape: 'group', parts: [ball, ball] })).toBe(2 * weight(ball));
    // The outline of a flat shape is counted from its path, and never too low.
    expect(weight({ shape: 'plate', path: 'M0,0 L1,0 1,1 0,1 Z', thick: 1 })).toBeGreaterThanOrEqual(12);
    expect(weight({ shape: 'plate', path: 'M0,0 C0,1 1,1 1,0 2,0 2,-1 1,-1 Z', thick: 1 })).toBeGreaterThanOrEqual(
      12 * 20,
    );
  });

  it('weighs more where a tone ends, and never less than the game makes of it', () => {
    const weight = (part: object) => weightOf(partSchema.parse(part));
    const slab = { shape: 'slab', size: [0.5, 0.5, 0.5], round: 0.05, edge: 0.02, tone: 'red' };
    const cone = {
      shape: 'turned',
      profile: [
        [0.25, -0.25],
        [0.2, 0.25],
      ],
      tone: 'red',
    };
    // Pots inside each other: every stripe goes round all of their walls.
    const pots = {
      shape: 'turned',
      profile: [
        [0.1, -0.25],
        [0.3, -0.25],
        [0.3, 0.25],
        [0.25, 0.25],
        [0.25, -0.22],
        [0.2, -0.22],
        [0.2, 0.25],
        [0.15, 0.25],
        [0.15, -0.22],
        [0.1, -0.22],
        [0.1, 0.25],
      ],
      tone: 'red',
    };
    const stripes = { along: 'y', tones: ['red', 'wood', 'red', 'wood', 'red', 'wood'], at: [-0.2, -0.1, 0, 0.1, 0.2] };
    const checks = (size: number) => ({ checks: ['red', 'wood'], size });
    // Counted on what the kit of the game really makes of these.
    for (const [part, tone, real] of [
      [slab, stripes, 996],
      [slab, checks(0.1), 2192],
      [slab, checks(0.03), 8976],
      [cone, stripes, 704],
      [pots, stripes, 3840],
      [{ ...ball, r: 0.28 }, stripes, 1512],
      [{ ...ball, r: 0.28, fine: 10 }, checks(0.05), 2624],
    ] as [object, object, number][]) {
      const counted = weight({ ...part, tone });
      expect(counted).toBeGreaterThanOrEqual(real);
      expect(counted).toBeLessThan(real * 3);
    }
    // Checks as fine as dust are found to be too much by counting alone, and nobody has to cut a million of them.
    expect(weight({ ...slab, size: [200, 200, 0.5], tone: checks(0.0005) })).toBeGreaterThan(1e9);
  });
});
