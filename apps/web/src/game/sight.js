/* How well one would see from somewhere in a room: what hides the things that matter, and what fills the picture from close by. */
import * as THREE from 'three';

const caster = new THREE.Raycaster();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Where the camera stands when it looks this way. */
export const standOf = ({ at, yaw, pitch, dist }) =>
  V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    .multiplyScalar(dist)
    .add(at);

/**
 * home: the dwelling one is in, opened. view: { at, yaw, pitch, dist }. points: what has to be seen. own: the mesh all this
 * is about. fov: height of the picture in degrees, wide: how much wider than high it is.
 * Returns how many of the points are hidden, and how much of the picture is taken by what stands before them, from 0 to 1.
 */
export function sight(home, view, points, { own = null, fov = 40, wide = 1.4 } = {}) {
  const eye = standOf(view);
  const inner = home.near;
  const from = home.group.worldToLocal(eye.clone());
  const things = [...home.inside.things.values()].map(({ mesh }) => mesh).filter((mesh) => mesh.visible);
  home.group.updateWorldMatrix(true, true);
  const turned = home.group.matrixWorld.clone().invert();
  /** How far one sees in this direction. */
  const reach = (way, { also = true } = {}) => {
    caster.set(eye, way);
    const wall = inner.hit(caster.ray.clone().applyMatrix4(turned), { eye: from })?.far ?? 99;
    const [first] = caster.intersectObjects(also ? things : things.filter((mesh) => mesh !== own), false);
    return Math.min(wall, first?.distance ?? 99);
  };
  const hidden = points.filter((point) => {
    const way = point.clone().sub(eye);
    const far = way.length();
    return reach(way.normalize()) < far - 0.14;
  }).length;
  const ahead = view.at.clone().sub(eye).normalize();
  const right = V()
    .crossVectors(ahead, V(0, 1, 0))
    .normalize();
  const up = V().crossVectors(right, ahead);
  const half = Math.tan((fov * Math.PI) / 360);
  let [near, all] = [0, 0];
  for (let i = -3; i <= 3; i += 1)
    for (let j = -2; j <= 2; j += 1) {
      const way = ahead
        .clone()
        .addScaledVector(right, (i / 3.4) * half * wide)
        .addScaledVector(up, (j / 2.5) * half)
        .normalize();
      all += 1;
      if (reach(way, { also: false }) < view.dist * 0.62) near += 1;
    }
  return { hidden, near: near / all };
}

/**
 * The best place for the camera, of several. house: the dwelling one is in. ways: [side, tilt] of each, in angles.
 * look(side, tilt): turns the camera there, as it would really look. points: what has to be seen. own: the mesh this is
 * about. brow: the middle of the head of whoever stands there, which must not hide them either.
 */
export function vantage(game, house, { ways, look, points, own = null, brow = null }) {
  const { eye, stage } = game;
  const [w, h] = stage.size;
  const [right, bottom] = game.covered();
  const from = eye.now.yaw;
  const best = { cost: 1e9 };
  /** Does the head, or what is below it, stand between this place and a point? */
  const blocks = (stand, point) => {
    const line = new THREE.Line3(stand, point);
    return [
      [0, 0.37],
      [-0.42, 0.25],
      [-0.7, 0.2],
    ].some(([down, r]) => {
      const part = brow.clone().setY(brow.y + down);
      return line.closestPointToPoint(part, true, V()).distanceTo(part) < r;
    });
  };
  ways.forEach(([side, tilt], n) => {
    look(side, tilt);
    const { want } = eye;
    const { hidden, near } = sight(house, want, points, {
      own,
      fov: stage.camera.fov,
      wide: (w - right) / (h - bottom),
    });
    const stand = standOf(want);
    const over = brow ? points.filter((point) => blocks(stand, point)).length : 0;
    const turn = Math.abs(Math.atan2(Math.sin(want.yaw - from), Math.cos(want.yaw - from)));
    // Those named first are liked best, as long as one sees as much from there.
    const cost = ((hidden + over) * 3.2) / points.length + near * 5 + n * 0.06 + turn * 0.12;
    if (cost < best.cost) Object.assign(best, { side, tilt, cost });
  });
  look(best.side, best.tilt);
  return best;
}
