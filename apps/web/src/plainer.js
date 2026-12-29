/*
 * Figures further away do with plainer shapes, and so do the shadows of all of them. The plainer figure is the
 * same one, built once more from fewer pieces, so every part of it fits exactly where the fine one was.
 */
import { quality } from './kit.js';

const PLAIN = 0.55;
/** From here on nobody sees a difference, in metres. There are two, so that nothing changes to and fro. */
const NEAR = [6.4, 7.2];

const size = (geometry) => (geometry.index ?? geometry.attributes.position).count;
const partsOf = (root) => {
  const list = [];
  root.traverse((o) => o.geometry && list.push(o));
  return list;
};

/** make(): builds the figure anew. */
export async function plainer(figure, make) {
  const fine = partsOf(figure.root);
  const { detail } = quality;
  quality.detail = detail * PLAIN;
  const other = await make().finally(() => {
    quality.detail = detail;
  });
  const plain = partsOf(other.root);
  const used = new Set(fine.map(({ material }) => material));
  figure.parts = [];
  for (const [n, { geometry, material }] of plain.entries()) {
    // Its faces are not needed: they hold large pictures.
    if (!used.has(material)) {
      material.map?.dispose();
      material.dispose();
    }
    const mesh = fine[n];
    if (mesh && !mesh.userData.fine && size(geometry) < size(mesh.geometry) * 0.85)
      figure.parts.push({ mesh, shapes: [mesh.geometry, geometry] });
  }
  figure.plain = 0;
}
const wear = ({ parts }, n) => {
  for (const { mesh, shapes } of parts) mesh.geometry = shapes[n];
};

/** Picks the shapes for everybody in the picture. at: where the camera stands. */
export function pick(figures, at) {
  for (const figure of figures) {
    if (!figure.parts || !figure.root.visible) continue;
    const e = figure.root.matrixWorld.elements;
    const plain = Math.hypot(e[12] - at.x, e[13] + 0.8 - at.y, e[14] - at.z) > NEAR[1 - figure.plain] ? 1 : 0;
    if (plain === figure.plain) continue;
    figure.plain = plain;
    wear(figure, plain);
  }
}
/** Shadows are drawn between looking for what is in the picture and drawing it: just then everybody gets the plainer shapes. */
export function shadows(stage, figures) {
  const { shadow } = stage.sun;
  const update = shadow.updateMatrices.bind(shadow);
  let changed = [];
  shadow.updateMatrices = (...args) => {
    update(...args);
    changed = figures().filter((figure) => figure.parts && !figure.plain && figure.root.visible);
    for (const figure of changed) wear(figure, 1);
  };
  const draw = stage.draw.bind(stage);
  stage.draw = (dt) => {
    draw(dt);
    for (const figure of changed) wear(figure, 0);
    changed = [];
  };
}
