/*
 * Eight knotholes in the trunk, one after the other up the stairs, and somebody lives in each of them but the last. Who that
 * is one reads on the sign above it, and what goes on in there is in knots.mjs.
 */
import { barkAt } from '@wimpelbucht/packs/ground';
import { CLOSE } from '@wimpelbucht/packs/scene';
import { near } from './shapes.mjs';

const RAD = Math.PI / 180;
/** The middle of a hole is so high above the tread in front of it, and so large it is. */
export const [UP, HOLE] = [1.02, 0.27];
/** turn: where it is around the trunk. eyes: as shares of the hole. */
export const HOLES = [
  {
    id: 'earwig',
    turn: -8,
    eyes: [
      [-0.24, -0.12, 0.17],
      [0.2, -0.12, 0.17],
    ],
  },
  {
    id: 'moth',
    turn: 18,
    eyes: [
      [-0.3, 0.1, 0.25],
      [0.28, 0.1, 0.25],
    ],
  },
  {
    id: 'woodworm',
    turn: 44,
    eyes: [
      [-0.16, -0.3, 0.15],
      [0.18, -0.3, 0.15],
    ],
  },
  {
    id: 'bat',
    turn: 69,
    eyes: [
      [-0.22, 0.42, 0.18],
      [0.22, 0.42, 0.18],
    ],
    tips: 180,
    // Nobody is in at night, so nobody looks out either.
    scenes: [{ scene: 'bat-out', when: { phases: ['night'] }, eyes: [] }, { scene: 'bat' }],
  },
  {
    id: 'ants',
    turn: 105,
    eyes: [
      [-0.5, -0.42, 0.08],
      [-0.32, -0.42, 0.08],
      [-0.06, -0.42, 0.08],
      [0.12, -0.42, 0.08],
      [0.38, -0.42, 0.08],
      [0.56, -0.42, 0.08],
    ],
  },
  {
    id: 'glowworm',
    turn: 145,
    eyes: [
      [-0.2, 0, 0.2],
      [0.24, 0, 0.2],
    ],
  },
  {
    id: 'snail',
    turn: 185,
    eyes: [
      [-0.32, 0.2, 0.13],
      [0.3, 0.32, 0.13],
    ],
    scenes: [{ scene: 'snail-home', when: { days: { every: 28, from: 25, to: 27 } } }, { scene: 'snail' }],
  },
  {
    id: 'empty',
    turn: 225,
    eyes: [],
    // Whoever has met all the others lives here, too.
    scenes: [
      {
        scene: 'own',
        when: { seen: true },
        own: true,
        eyes: [
          { at: [-0.19, 0.06], r: 0.15 },
          { at: [0.19, 0.06], r: 0.15 },
        ],
      },
      { scene: 'empty' },
    ],
  },
];
/** Where on the trunk something is, and which way the bark looks there. */
export function onBark(trunk, turn, y) {
  const at = (degrees) => {
    const far = barkAt(trunk, degrees, y);
    return [Math.sin(degrees * RAD) * far, Math.cos(degrees * RAD) * far];
  };
  const [[x, z], [ax, az], [bx, bz]] = [at(turn), at(turn - 1.5), at(turn + 1.5)];
  // Along the bark from one side to the other, and a quarter turn from that is away from the trunk.
  const faces = Math.atan2(-(bz - az), bx - ax) / RAD;
  return { at: [near(x), near(y), near(z)], turn: near(faces, 1) };
}
/** All of them as the island wants them. high: how high one stands at a place. */
export function peeps(trunk, high) {
  return Object.fromEntries(
    HOLES.map(({ id, turn, eyes, tips, scenes }) => {
      // The tread in front of it is not the one below it, so this is worked out twice.
      let y = 5;
      let there = null;
      for (let n = 0; n < 4; n += 1) {
        there = onBark(trunk, turn, y);
        const [x, , z] = there.at;
        const spot = [x + Math.sin(there.turn * RAD) * CLOSE, z + Math.cos(there.turn * RAD) * CLOSE];
        y = near(high(spot) + UP);
      }
      return [
        id,
        {
          thing: `knot-${id}`,
          ...onBark(trunk, turn, y),
          eyes: eyes.map(([u, v, r]) => ({ at: [u, v], r })),
          ...(tips ? { tips } : {}),
          scenes: scenes ?? [{ scene: id }],
        },
      ];
    }),
  );
}
