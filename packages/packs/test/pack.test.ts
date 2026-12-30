import { describe, expect, it } from 'vitest';
import { FORMAT, LIMITS, open } from '../src/index.ts';
import { changed, files, packOf } from './sample.ts';

const problemsOf = (...args: Parameters<typeof changed>) => open(changed(...args)).problems;

describe('a pack', () => {
  it('is opened from its files', () => {
    const { about, content, art } = packOf();
    expect(about).toMatchObject({ id: 'sample', format: FORMAT, version: 1 });
    expect(Object.keys(content.goods)).toEqual(['sample.rope', 'sample.moss', 'sample.mosssoup']);
    expect(content.kitchen.dishes).toHaveLength(1);
    // Pictures go by the id of what they show, things only by their name.
    expect(Object.keys(art.goods)).toContain('sample.rope');
    expect(Object.keys(art.things)).toContain('mailbox');
  });

  it('for a later game says so before anything else', () => {
    const later = changed('pack.json', (about) => Object.assign(about, { format: FORMAT + 1, wings: true }));
    expect(open({ ...later, 'art/models/bird.glb': '' }).problems).toEqual([
      `The pack has format ${FORMAT + 1} and needs an update of the game.`,
    ]);
  });

  it('is refused as a whole if one of its files is wrong, and all of them are named', () => {
    expect(problemsOf('LICENSE.md', null)[0]).toContain('LICENSE.md is missing');
    expect(problemsOf('pack.json', null)[0]).toContain('pack.json is missing');
    expect(open({ ...files, 'goods.json': '[{]' }).problems).toEqual(['goods.json is no JSON']);
    expect(problemsOf('goods.json', (list) => list.push(list[0]))).toEqual([
      'goods.json: "sample.rope" is there twice',
    ]);
    expect(problemsOf('islands/isle.json', (isle) => Object.assign(isle, { id: 'sample.atoll' }))[0]).toContain(
      'the id is "sample.atoll"',
    );
    const two = changed('art/tones.json', (tones) => Object.assign(tones.wood, { light: 'brown' }));
    const both = open(changed('art/goods/rope.json', (rope) => Object.assign(rope.parts[0], { r: -1 }), two)).problems;
    expect(both).toHaveLength(2);
    expect(both.join('\n')).toContain('art/tones.json, wood.light: is no colour');
    expect(both.join('\n')).toContain('art/goods/rope.json, parts.0.r');
  });

  it('holds nothing that nobody knows', () => {
    for (const path of [
      'run.js',
      'goods/rope.json',
      'art/goods/deep/rope.json',
      'art/figures/bird.json',
      'calendar.json',
    ])
      expect(open({ ...files, [path]: '{}' }).problems, path).toEqual([`${path}: nobody knows what this is`]);
    expect(open({ ...files, 'art/things/__proto__.json': files['art/things/bell.json'] ?? '' }).problems).toHaveLength(
      1,
    );
    expect(problemsOf('art/goods/rope.json', (rope) => Object.assign(rope, { script: 'alert(1)' }))).toHaveLength(1);
  });

  it('has a size', () => {
    expect(open({ ...files, 'goods.json': ' '.repeat(LIMITS.file + 1) }).problems).toContain('goods.json is too large');
    const many = Object.fromEntries(Array.from({ length: LIMITS.files }, (_, n) => [`art/things/t${n}.json`, '{}']));
    expect(open({ ...files, ...many }).problems).toEqual(['The pack is too large.']);
  });
});
