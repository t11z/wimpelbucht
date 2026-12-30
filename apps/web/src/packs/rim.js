import { clamp } from '../actors.js';

/** The same corners, one after the other against the clock as one sees them on a map. A pack may count them either way. */
export function inOrder(corners) {
  const twice = corners.reduce((sum, [ax, az], n) => {
    const [bx, bz] = corners[(n + 1) % corners.length];
    return sum + ax * bz - bx * az;
  }, 0);
  return twice > 0 ? corners.toReversed() : corners;
}

/** Metres from a place to a rim made of corners, positive within it. */
export function toRim(corners) {
  const sides = corners.map((a, n) => [a, corners[(n + 1) % corners.length]]);
  return (x, z) => {
    let near = 1e9;
    let on = false;
    for (const [[ax, az], [bx, bz]] of sides) {
      const [dx, dz] = [bx - ax, bz - az];
      const k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      near = Math.min(near, Math.hypot(x - ax - dx * k, z - az - dz * k));
      if (az > z !== bz > z && x < ax + ((z - az) / dz) * dx) on = !on;
    }
    return on ? near : -near;
  };
}
