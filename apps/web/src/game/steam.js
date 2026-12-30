/*
 * Steam: little white puffs that rise from something hot, from a pot as well as from a fire.
 */
import * as THREE from 'three';
import { ball, Kit, VEIL } from '../kit.js';

export class Steam {
  constructor(count = 8) {
    this.group = new THREE.Group();
    const puff = new Kit().add(ball(0.05, 0.044, 0.05, 12), ['#FFFFFF', '#EDEAF8', 0, 0.35]).geometry();
    this.puffs = Array.from({ length: count }, (_, i) => {
      const mesh = new THREE.Mesh(puff, VEIL);
      this.group.add(mesh);
      return { mesh, phase: i / count, turn: i * 2.4 };
    });
  }
  /** heat: from 0 to 1, how much it steams. some: how much of it is to be seen. */
  move(t, wind, heat, some = 1) {
    for (const { mesh, phase, turn } of this.puffs) {
      const k = (t * (0.22 + heat * 0.16) + phase) % 1;
      const wide = 0.05 + k * (0.07 + heat * 0.09);
      const a = turn + k * 1.6;
      mesh.position.set(Math.sin(a) * wide + k * k * 0.12 * wind, k * (0.3 + heat * 0.42), Math.cos(a) * wide);
      mesh.scale.setScalar(Math.max(0.001, some * Math.sin(Math.PI * k) * (0.28 + heat * 0.62)));
    }
  }
}
