/*
 * What helps while one builds, in the picture and on top of it: a round plus wherever a room fits, the
 * outline of that room, the arrow that turns a piece of furniture, a frame around what is picked, and a
 * small sign beside the pointer. The site comes from builder.js and knows what is picked and what is held.
 */
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';
import { field, N, parse } from '../house/plan.js';
import { H, R, spot, T } from '../house/shape.js';
import { purposeOf, sizeOf, THINGS, TILE } from '../house/things.js';
import { Kit, limb, toon } from '../kit.js';
import { calm } from '../stage.js';
import { floorAt } from './interior.js';
import { nameOf } from './workbench.js';

const BERRY = ['#E0527B', '#C63E68', 0, 1];
const [RED, GREEN, GOLD] = ['#E0527B', '#27BFB0', '#FFD24A'].map((c) => new THREE.Color(c));
const REASONS = {
  outside: 'Da ist die Wand',
  taken: 'Da steht schon etwas',
  stair: 'Da ist die Treppe',
  way: 'Da muss noch jemand durch',
};
/** Half the room that a finger needs. */
const THUMB = 28;

export function aids(game, site, { add, turn }) {
  const { stage } = game;
  const canvas = document.getElementById('view');
  const box = document.createElement('div');
  box.id = 'site';
  box.hidden = true;
  box.innerHTML = '<div id="pluses"></div><p id="tag" class="tag" aria-hidden="true" hidden></p>';
  canvas.after(box);
  const [plusBox, tag] = box.children;
  const plus = (kind, label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `plus ${kind}`;
    b.hidden = true;
    b.innerHTML = `<svg viewBox="${label ? '0 0 24 24' : '0 0 20 20'}" aria-hidden="true">${label ? '<path d="M19 12a7 7 0 1 1-2.3-5.2"/><path d="m17.5 2.5-.3 4.8-4.8-.4"/>' : '<path d="M10 2.5v15M2.5 10h15"/>'}</svg>`;
    plusBox.append(b);
    return b;
  };

  /* ---------------------------------------------------------------- one plus for each field */

  let shownFor = null;
  const pluses = [];
  for (let k = 0; k < N; k += 1)
    for (let i = 0; i < N; i += 1) {
      const b = plus('');
      b.addEventListener('click', () => {
        game.sound.unlock();
        shownFor = null;
        add(i, k);
      });
      const show = () => (shownFor = [i, k]);
      const hide = () => (shownFor = null);
      b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show());
      b.addEventListener('pointerleave', hide);
      b.addEventListener('focus', () => b.matches(':focus-visible') && show());
      b.addEventListener('blur', hide);
      pluses.push({ b, i, k });
    }

  /* ---------------------------------------------------------------- shapes in the scene */

  const cloth = toon();
  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  mark.renderOrder = 3;
  /** The outline of the room that a plus would add. */
  const ghost = new THREE.Group();
  {
    const kit = new Kit();
    const half = R / 2 + 0.02;
    const corners = [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ];
    for (const [n, [x, z]] of corners.entries()) {
      const [x2, z2] = corners[(n + 1) % 4];
      kit
        .add(limb([x, 0.05, z], [x, H, z], 0.045, 0.045, 6), BERRY)
        .add(limb([x, 0.05, z], [x2, 0.05, z2], 0.045, 0.045, 6), BERRY)
        .add(limb([x, H, z], [x2, H, z2], 0.045, 0.045, 6), BERRY);
    }
    const wire = kit.mesh();
    wire.castShadow = false;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(R, H, R),
      new THREE.MeshBasicMaterial({ color: '#FFF8EC', transparent: true, opacity: 0.42, depthWrite: false }),
    );
    glass.position.y = H / 2;
    ghost.add(wire, glass);
  }
  /** A dashed square on the meadow for every field without a room. */
  function lot(i, k) {
    const kit = new Kit();
    const [x, z] = spot(i, k);
    const half = R / 2 - 0.16;
    const at = (u, v) => [x + u * half, site.home.ground(x + u * half, z + v * half) + 0.05, z + v * half];
    for (const [a, b] of [
      [
        [-1, -1],
        [1, -1],
      ],
      [
        [1, -1],
        [1, 1],
      ],
      [
        [1, 1],
        [-1, 1],
      ],
      [
        [-1, 1],
        [-1, -1],
      ],
    ])
      for (let n = 0; n < 5; n += 1) {
        const on = [(n + 0.14) / 5, (n + 0.76) / 5].map((t) => at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
        kit.add(limb(...on, 0.055, 0.055, 6), ['#FFFFFF', '#E9F6E0', 0, 0.55]);
      }
    const mesh = kit.mesh();
    mesh.castShadow = false;
    return mesh;
  }
  let lots = [];

  /** How high the meadow lies in the middle of a field, seen from the floor of the house. */
  const lawn = (i, k) => site.home.ground(...spot(i, k));
  const anchor = new THREE.Vector3();
  function placePluses() {
    const { plan, house, mode, level, grab } = site;
    const [w, hh] = stage.size;
    const [right, bottom] = site.covered();
    const shown = [];
    for (const one of pluses) {
      const { b, i, k } = one;
      const h = plan.high[field(i, k)];
      let on = mode === 'bauen' && !grab && plan.canAdd(i, k) && (level === null || h === level);
      if (on) {
        const [x, z] = spot(i, k);
        const roof = house.roofs.find((r) => r.isIn(i, k));
        // On a roof it sits on the tiles, on the ground in the middle of its field.
        const y = !h ? lawn(i, k) + 0.35 : h * H + (level === null ? (roof?.middle(i, k) ?? 0.2) + 0.3 : 0.7);
        const p = site.onScreen(x, y, z);
        // Behind the house it would seem to belong to a wall.
        const ray = site.rayAt(p.x, p.y);
        const hit = house.hit(ray);
        on =
          !p.behind &&
          !(hit && hit.far < ray.origin.distanceTo(anchor.set(x, y, z)) - 0.5) &&
          p.x > 24 &&
          p.x < w - right - 24 &&
          p.y > 70 &&
          p.y < hh - bottom - 20;
        if (on) shown.push(Object.assign(one, { x: p.x, y: p.y }));
      }
      if (!h) lots[field(i, k)].visible = on;
      if (b.hidden === !on) continue;
      b.hidden = !on;
      if (on)
        b.setAttribute(
          'aria-label',
          `${h ? 'Noch ein Zimmer obendrauf' : 'Zimmer ansetzen'}, ${['hinten', 'Mitte', 'vorn'][k]} ${['links', 'Mitte', 'rechts'][i]}`,
        );
    }
    // A thumb needs room: neighbours move apart.
    for (let n = 0; n < 4; n += 1)
      for (const p of shown)
        for (const q of shown) {
          if (p === q) continue;
          const [dx, dy] = [q.x - p.x, q.y - p.y];
          const far = Math.hypot(dx, dy) || 1;
          if (far >= 44) continue;
          const push = (44 - far) / 2 / far;
          p.x -= dx * push;
          p.y -= dy * push;
          q.x += dx * push;
          q.y += dy * push;
        }
    for (const { b, x, y } of shown) b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    ghost.visible = Boolean(shownFor) && !pluses[field(...shownFor)].b.hidden;
    if (!ghost.visible) return;
    const [x, z] = spot(...shownFor);
    ghost.position.set(x, plan.high[field(...shownFor)] * H, z);
  }

  /* ---------------------------------------------------------------- the arrow above a piece of furniture */

  const spin = plus('is-spin', 'drehen');
  let spun = 0;
  /** Where the arrow was tapped last. It waits there a moment, in case the thing had to step aside while it turned. */
  let held = null;
  let slip = [0, 0];
  let at = null;
  spin.addEventListener('click', () => {
    game.sound.unlock();
    if (at) held = { id: site.pick?.thing, at, until: game.clock + 0.9 };
    if (turn()) {
      spun += 90;
      spin.firstElementChild.style.rotate = `${spun}deg`;
      return;
    }
    spin.classList.remove('is-stuck');
    void spin.offsetWidth;
    spin.classList.add('is-stuck');
  });
  const above = new THREE.Vector3();
  function placeSpin(dt) {
    const { pick, mode, level, grab, interior } = site;
    const entry =
      pick?.thing && mode === 'moebel' && level !== null && !grab?.moved ? interior.things.get(pick.thing) : null;
    spin.hidden = !entry;
    if (!entry) {
      [held, slip, at] = [null, [0, 0], null];
      return;
    }
    const { mesh, thing } = entry;
    const name = `${THINGS[thing.what].name} drehen`;
    if (spin.title !== name) {
      spin.title = name;
      spin.setAttribute('aria-label', name);
    }
    // Over the edge that lies farthest from the camera. A circle has the same one for all four sides, so
    // the arrow stays under the thumb while the thing turns below it.
    const { max } = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
    const far = Math.max(...sizeOf(thing)) * TILE * 0.32;
    const yaw = game.eye.now.yaw - (site.home.lot.turn ?? 0);
    above.copy(mesh.position);
    above.y += max.y;
    let { x } = site.onScreen(above.x, above.y, above.z);
    let y = site.onScreen(above.x - Math.sin(yaw) * far, above.y, above.z - Math.cos(yaw) * far).y - 26;
    // Never under the buttons of the page, and always in the picture.
    const [w, h] = stage.size;
    const [right, bottom] = site.covered();
    const lowest = h - bottom - THUMB;
    const highest = document.querySelector('.top').getBoundingClientRect().bottom + THUMB;
    for (const { width, left, right: end, top, bottom: low } of site.panes().map((e) => e.getBoundingClientRect())) {
      if (!width || x + THUMB <= left || x - THUMB >= end || y + THUMB <= top || y - THUMB >= low) continue;
      const ways = [
        [end + THUMB - x, 0],
        [0, top - THUMB - y],
        [0, low + THUMB - y],
      ];
      const [dx, dy] =
        ways
          .filter((way) => y + way[1] > highest && y + way[1] < lowest)
          .sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0] ?? ways[0];
      x += dx;
      y += dy;
    }
    x = clamp(x, THUMB, w - right - THUMB);
    y = clamp(y, highest, lowest);
    if (held && (held.id !== pick.thing || game.clock > held.until || site.gripped)) held = null;
    if (held) slip = [held.at[0] - x, held.at[1] - y];
    else slip = slip.map((v) => (calm || Math.abs(v) < 0.5 ? 0 : v * (1 - ease(9, dt))));
    at = [x + slip[0], y + slip[1]];
    spin.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
  }

  /* ---------------------------------------------------------------- signs and frames */

  /** A roof over several rooms is one piece, and so it lights up as one. */
  function lightOf(key) {
    const { house } = site;
    if (!key) return null;
    if (house.byKey.has(key)) return key;
    const { axis, i, k } = parse(key);
    return axis === 'y' ? (house.pieces.find((p) => p.kind === 'roof' && p.roof.isIn(i, k))?.key ?? null) : null;
  }
  /** What a tap would pick, or why something cannot stand there. */
  function placeTag() {
    const { plan, house, pick, mode, level, grab, hover, gripped } = site;
    let words = '';
    let place = null;
    let lit = [pick?.key, 0.45];
    if (grab?.moved && grab.no) {
      words = REASONS[grab.no];
      const [x, y, z] = floorAt(grab.at);
      place = site.onScreen(x, y + 1.6, z);
    } else if (hover && !gripped) {
      const found = site.under(hover.x, hover.y, false);
      canvas.style.cursor = found ? 'pointer' : 'grab';
      if (found?.key && mode !== 'moebel') {
        if (found.key !== pick?.key) lit = [found.key, 0.7];
        words = nameOf(plan, found.key).state;
      } else if (found?.thing) words = THINGS[plan.things.find((t) => t.id === found.thing).what].name;
      else if (found?.room)
        words = purposeOf(plan, ...found.room) ?? (level === null ? 'Hineingehen' : 'Leeres Zimmer');
      place = { x: hover.x + 14, y: hover.y + 40 };
    }
    house.light(lightOf(lit[0]), lit[1]);
    tag.hidden = !words;
    if (!words) return;
    if (tag.textContent !== words) tag.textContent = words;
    tag.classList.toggle('is-no', Boolean(grab?.no));
    const [w] = stage.size;
    tag.style.transform = `translate(${clamp(place.x - (grab ? tag.offsetWidth / 2 : 0), 8, w - tag.offsetWidth - 8).toFixed(0)}px, ${place.y.toFixed(0)}px)`;
  }

  let frame = null;
  let framed = '';
  /** A frame around what is picked, as high as the wall stands at the moment. */
  function placeFrame() {
    const { house, pick, level } = site;
    const bars = [];
    const bar = (...numbers) => bars.push(numbers);
    if (pick?.key) {
      const { axis, i, k, j } = parse(pick.key);
      const piece = house.byKey.get(lightOf(pick.key));
      if (axis === 'y') {
        const [x, z] = spot(i, k);
        const y = (j + 1) * H + 0.02;
        const out = R / 2 + 0.42;
        if (level === null)
          for (const s of [-1, 1]) {
            bar(out * 2 + 0.09, 0.09, 0.09, x, y, z + s * out);
            bar(0.09, 0.09, out * 2 + 0.09, x + s * out, y, z);
          }
      } else if (piece) {
        const top = Math.min((j + 1) * H - 0.06, house.plane(piece) + 0.05);
        const low = j * H + 0.05;
        const [x, z] = axis === 'x' ? [(i - N / 2) * R, spot(0, k)[1]] : [spot(i, 0)[0], (k - N / 2) * R];
        const half = R / 2 - 0.13;
        const deep = T + 0.12;
        const across = (w, h, u, y) => (axis === 'x' ? bar(deep, h, w, x, y, z + u) : bar(w, h, deep, x + u, y, z));
        for (const y of [low, top]) across(half * 2 + 0.08, 0.08, 0, y);
        for (const u of [-half, half]) across(0.08, top - low, u, (top + low) / 2);
      }
    } else if (pick?.room) {
      const [x, z] = spot(pick.room[0], pick.room[1]);
      const y = pick.room[2] * H + 0.03;
      const half = R / 2 - T / 2 - 0.12;
      for (const s of [-1, 1]) {
        bar(half * 2 + 0.08, 0.05, 0.08, x, y, z + s * half);
        bar(0.08, 0.05, half * 2 + 0.08, x + s * half, y, z);
      }
    }
    const sign = bars.map((b) => b.map((v) => v.toFixed(2)).join()).join('|');
    if (sign === framed) return;
    framed = sign;
    frame?.removeFromParent();
    frame?.geometry.dispose();
    frame = null;
    if (!bars.length) return;
    const kit = new Kit();
    for (const [w, h, d, x, y, z] of bars)
      kit.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), ['#E0527B', '#E0527B', 0, 1]);
    frame = kit.mesh([0, 0, 0], cloth);
    frame.castShadow = false;
    site.home.group.add(frame);
  }
  /** The tiles under a picked piece of furniture: green where it may stand, red where not. */
  function placeMark() {
    const { plan, pick, level, grab } = site;
    const chosen = pick?.thing ? plan.things.find((t) => t.id === pick.thing) : null;
    mark.visible = Boolean(chosen) && level !== null;
    if (!mark.visible) return;
    const there = grab?.id === chosen.id ? grab.at : chosen;
    const [w, d] = sizeOf(there);
    const [x, y, z] = floorAt(there);
    mark.position.set(x, y + 0.02, z);
    mark.scale.set(w * TILE, 1, d * TILE);
    mark.material.color.copy(grab?.moved ? (grab.no ? RED : GREEN) : GOLD);
  }

  return {
    enter() {
      box.hidden = false;
      lots = [];
      for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) lots.push(lot(i, k));
      site.home.group.add(mark, ghost, ...lots);
      framed = '';
    },
    leave() {
      box.hidden = true;
      for (const one of [mark, ghost, frame, ...lots]) one?.removeFromParent();
      for (const one of lots) one.geometry.dispose();
      frame = null;
      shownFor = null;
      site.house.light(null);
      canvas.style.cursor = '';
    },
    move(dt) {
      placePluses();
      placeSpin(dt);
      placeTag();
      placeMark();
      placeFrame();
    },
  };
}
