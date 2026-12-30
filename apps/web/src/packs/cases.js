/*
 * What one sees of the case of the day: a trace at each of three places with a sign beside it that has its number, and on
 * the board what has gone and those who may have it. All that lies there follows the ground, corner by corner.
 */
import { beforeTrace, besideTrace } from '@wimpelbucht/packs/traces';
import * as THREE from 'three';
import { VEIL } from '../kit.js';
import { body } from './draw.js';
import { gone, wanted } from './papers.js';

const DEG = Math.PI / 180;
/** Nobody steps on a trace. So far around its middle one walks past it, unless one is so high above it. Metres. */
const [KEEP, TALL] = [0.42, 0.6];
/** The board has been put up a moment ago, and only then somebody pins something to it. Seconds. */
const SOON = 0.7;

/** So many dots there are to a metre of these sheets: one reads them from close by, and they have pictures on them. */
const PRINT = { fine: 400 };

/**
 * one: the drawing of the island. spot: from there into the world. sheetAt(sheet, draw, more): a sheet of paper that hangs
 * there, see pinned() in papers.js.
 */
export function cluesOf(one, { group, ground, terrain, spot, sheetAt }) {
  const { signs, traces, spots, board } = one.cases;
  const sheets = [sheetAt(board.sheet, gone, PRINT), ...board.pictures.map((sheet) => sheetAt(sheet, wanted, PRINT))];
  /** What is there right now, one after the other: { n, at, y, turn, stand, parts }. */
  let all = [];
  let lies = '';
  /** Whatever has to be pinned to the board yet. A picture takes a moment, so there is only one of them at a time. */
  let pins = [];
  let wait = SOON;

  /** A thing that lies at a place of the island. Every corner is as high above the ground as it has been drawn. */
  function lay(name, [x, z], turn) {
    const made = body({ ...one, ...one.things[name] }, { material: VEIL }).group;
    const holder = new THREE.Group();
    const meshes = [];
    made.updateMatrixWorld(true);
    made.traverse((o) => {
      if (o.geometry) meshes.push(o);
    });
    for (const mesh of meshes) {
      const { geometry } = mesh;
      geometry.applyMatrix4(mesh.matrixWorld).rotateY(turn).translate(x, 0, z);
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i += 1)
        position.setY(i, position.getY(i) + ground.level(position.getX(i), position.getZ(i)));
      geometry.boundingSphere = null;
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.setScalar(1);
      holder.add(mesh);
    }
    group.add(holder);
    return holder;
  }
  function remove() {
    for (const { parts } of all)
      for (const part of parts) {
        part.removeFromParent();
        part.traverse((o) => {
          o.geometry?.dispose();
          o.material?.map?.dispose?.();
        });
      }
    all = [];
  }

  return {
    /** The traces that lie there: { n, at, y, turn, stand }, places in the world and radians. */
    get all() {
      return all;
    },
    /**
     * today: { spot, trait } for every trace that is to lie there. papers: what hangs on the board, the thing first and then
     * those who may have it, as papers.js wants it, or null for whatever is not to hang there.
     */
    refresh({ today, papers }) {
      pins = sheets.map((pin, n) => () => pin(papers[n] ?? null));
      const sign = JSON.stringify(today);
      if (sign === lies) return false;
      lies = sign;
      remove();
      all = today.map(({ spot: name, trait }, n) => {
        const place = spots[name];
        const turn = (place.turn ?? 0) * DEG;
        const [x, z] = place.at;
        return {
          n,
          at: spot(place.at),
          y: ground.level(x, z),
          turn,
          stand: spot(beforeTrace(place)),
          parts: [lay(traces[trait], place.at, turn), lay(signs[n], besideTrace(place), turn)],
        };
      });
      terrain.put('clues', { circles: all.map(({ at, y }) => ({ ...at, r: KEEP, high: y + TALL })), boxes: [] });
      return true;
    },
    move(dt) {
      if (!pins.length) return;
      wait -= dt;
      if (wait <= 0) pins.shift()();
    },
  };
}
