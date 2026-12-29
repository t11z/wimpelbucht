import { describe, expect, it } from 'vitest';
import { draw, drawingSchema, type Kit, partSchema, shapeOf, tonesSchema, weightOf } from '../src/index.ts';

const tones = tonesSchema.parse({
  wood: { light: '#DDA56A', shade: '#C98A52' },
  red: { light: '#E2574C', shade: '#C03A38', shine: 0.4 },
  lamp: { light: '#FFE9A8', shade: '#FFC95C', lamp: 0.9 },
});
/** A kit that builds nothing and writes down what it was asked for. */
type Note = { shape: string; args: unknown[]; places: unknown[]; tone?: unknown };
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

  it('has several tones one above the other', () => {
    const { parts } = drawingSchema.parse({
      parts: [{ ...ball, tone: { along: 'y', tones: ['red', 'wood'], at: [0.5] } }],
    });
    const [shape] = draw(kit, { parts }, tones).shapes.get('plain') ?? [];
    const tone = shape?.tone as (x: number, y: number, z: number) => unknown[];
    expect([tone(0, 0.4, 0)[0], tone(0, 0.6, 0)[0]]).toEqual(['#E2574C', '#DDA56A']);
    const wrong = { ...ball, tone: { along: 'y', tones: ['red', 'wood', 'red'], at: [1, 0] } };
    expect(partSchema.safeParse(wrong).success).toBe(false);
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
    expect(weight({ shape: 'group', parts: [ball, ball] })).toBe(2 * weight(ball));
    // The outline of a flat shape is counted from its path, and never too low.
    expect(weight({ shape: 'plate', path: 'M0,0 L1,0 1,1 0,1 Z', thick: 1 })).toBeGreaterThanOrEqual(12);
    expect(weight({ shape: 'plate', path: 'M0,0 C1,0 1,1 0,1 1,2 3,4 5,6 Z', thick: 1 })).toBeGreaterThanOrEqual(
      12 * 20,
    );
  });
});
