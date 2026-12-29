/*
 * From where one sees all the plants that one is about to draw over: every one of them is in the picture, none is behind a
 * tree or a house, and none is too small for a finger. As long as that is so the camera stays where it is.
 */
import * as THREE from 'three';
import { wrap } from '../actors.js';
import { inTree } from './greenery.js';
import { outward } from './terrain.js';

/** So far apart two plants have to be on the page, and so long a metre has to be. Pixels. */
const APART = { touch: 44, mouse: 34 };
const METRE = { touch: 62, mouse: 44 };
/** How steeply it looks down on them, and how steeply along the beds on a narrow page, where they lie one behind the other. */
const [DOWN, ALONG] = [0.68, 0.92];
/** It comes no closer than that. Metres. */
const NEAREST = 9;
/** What it costs to turn by one radian, to have one plant behind a tree, and to have everything too small. */
const [TURN, BEHIND, SMALL] = [0.8, 1.5, 6];
/** A plant is that far away from what stands beside it. Whatever is as close as that to the line of sight is in the way. */
const BESIDE = 0.8;

const step = new THREE.Vector3();
const from = new THREE.Vector3();

/** Does a tree or a house stand between a plant and the camera? */
function isBehind({ x, low, z }, camera, { walk, trees }) {
  const at = { x, y: low + 0.2, z };
  const [dx, dy, dz] = [camera.x - at.x, camera.y - at.y, camera.z - at.z];
  const far = Math.hypot(dx, dy, dz);
  if (walk.hidden(at, Math.atan2(dx, dz), Math.asin(dy / far), far)) return true;
  for (let s = BESIDE; s < far; s += 0.5) {
    step.set(at.x + (dx * s) / far, at.y + (dy * s) / far, at.z + (dz * s) / far);
    if (trees.some(({ tree, floor }) => inTree(tree, step, floor, BESIDE))) return true;
  }
  return false;
}
/** How far the nearest two of them are from each other on the page, or how thick a row looks. Pixels. */
function apart(all, eye) {
  const on = all.map(({ x, low, z }) => eye.project({ x, y: low, z }));
  let least = Infinity;
  for (const [n, { x, low, z, wide, deep }] of all.entries()) {
    if (wide) {
      const across = ([dx, dz]) => {
        const [a, b] = [-1, 1].map((k) => eye.project({ x: x + k * dx, y: low, z: z + k * dz }));
        return [b.x - a.x, b.y - a.y];
      };
      const [[ax, ay], [bx, by]] = [across(wide), across(deep)];
      least = Math.min(least, Math.abs(ax * by - ay * bx) / Math.max(1, Math.hypot(ax, ay)));
      continue;
    }
    for (const other of on.slice(0, n)) least = Math.min(least, Math.hypot(on[n].x - other.x, on[n].y - other.y));
  }
  return least;
}

/** all: the plants, see tending.js. area: { x, y, z, wide, deep, turn } the garden or the field, half of it to each side. */
export function overlook(game, walk, { all, area, touch }) {
  if (!all.length) return;
  const { eye, stage } = game;
  const { x, y, z, wide, deep, turn = 0 } = area;
  const by = touch ? 'touch' : 'mouse';
  const trees = (game.shore.plants?.trees ?? [])
    .filter((tree) => Math.hypot(tree.x - x, tree.z - z) < wide + 9)
    .map((tree) => ({ tree, floor: walk.terrain.floorAt(tree.x, tree.z) }));
  const behind = (camera) => all.filter((one) => isBehind(one, camera, { walk, trees })).length;
  const [right, bottom] = game.covered();
  const bar = document.querySelector('.top').getBoundingClientRect().bottom;
  const inside = ({ x: px, low, z: pz }) => {
    const p = eye.project({ x: px, y: low, z: pz });
    return !p.behind && p.x > 26 && p.x < p.w - right - 26 && p.y > bar && p.y < p.h - bottom - 26;
  };
  if (all.every(inside) && apart(all, eye) > APART[by] && !behind(stage.camera.position)) return;

  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].flatMap(([u, v]) => {
    const [dx, dz] = outward({ turn }, u * wide, v * deep);
    return [0, 0.9].map((up) => [x + dx, y + up, z + dz]);
  });
  const middle = new THREE.Vector3(x, y + 0.4, z);
  const show = (yaw, pitch) =>
    eye.show(corners, middle, { yaw, pitch, margins: [bar + 14, 26, 34], nearest: NEAREST, pace: 4.6 });
  const { yaw, pitch } = eye.want;
  const [best] = [
    ...[0, 0.5, -0.5, 1, -1].map((off) => [yaw + off, DOWN]),
    ...[1, -1].map((side) => [turn + (side * Math.PI) / 2, ALONG]),
  ]
    .map(([to, down], n) => {
      const view = [wrap(to), Math.max(pitch, down)];
      show(...view);
      const { dist } = eye.want;
      const flat = Math.cos(view[1]) * dist;
      from.set(Math.sin(view[0]) * flat, Math.sin(view[1]) * dist, Math.cos(view[0]) * flat).add(middle);
      const metre = stage.size[1] / (2 * Math.tan((stage.camera.fov * Math.PI) / 360) * dist);
      const small = Math.max(0, 1 - metre / METRE[by]);
      return { view, n, cost: SMALL * small + BEHIND * behind(from) + TURN * Math.abs(wrap(to - yaw)) };
    })
    .sort((a, b) => a.cost - b.cost || a.n - b.n);
  show(...best.view);
  // One goes on in the direction in which one looks now, so that nothing swings back afterwards.
  [walk.angle.yaw] = best.view;
}
