/*
 * The face of the player, drawn from the recipe. It has the same parts under the same names as the
 * faces of Plauderkiste, so that moods, blinking and talking work without another line.
 */
import { blushOn, deep, lightness, mix } from './dye.js';

const n = (v) => Math.round(v * 100) / 100;
const INK = '#3E2317';

function pupil(shape, x, y, r, iris) {
  const dark = '#22140D';
  const ringOf = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${iris}"/><path d="M${n(x - r * 0.86)},${n(y + r * 0.26)} A${n(r * 0.93)},${n(r * 0.93)} 0 0 0 ${n(x + r * 0.86)},${n(y + r * 0.26)} A${n(r * 1.2)},${n(r * 0.93)} 0 0 1 ${n(x - r * 0.86)},${n(y + r * 0.26)} Z" fill="${mix(iris, '#FFFFFF', 0.42)}"/>`;
  let core = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.6)}" fill="${dark}"/>`;
  if (shape === 'schlitz')
    core = `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * 0.27)}" ry="${n(r * 0.82)}" fill="${dark}"/>`;
  if (shape === 'stern') {
    const points = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const q = r * (i % 2 ? 0.36 : 0.86);
      return `${n(x + Math.cos(a) * q)},${n(y + Math.sin(a) * q)}`;
    });
    core = `<polygon points="${points.join(' ')}" fill="${dark}" stroke="${dark}" stroke-width="${n(r * 0.12)}" stroke-linejoin="round"/>`;
  }
  if (shape === 'herz')
    core = `<path d="M${n(x)},${n(y + r * 0.68)} C${n(x - r * 1.15)},${n(y - r * 0.1)} ${n(x - r * 0.5)},${n(y - r * 0.92)} ${n(x)},${n(y - r * 0.28)} C${n(x + r * 0.5)},${n(y - r * 0.92)} ${n(x + r * 1.15)},${n(y - r * 0.1)} ${n(x)},${n(y + r * 0.68)} Z" fill="${dark}"/>`;
  return `${ringOf}${core}<circle cx="${n(x - r * 0.34)}" cy="${n(y - r * 0.42)}" r="${n(r * 0.33)}" fill="#FFFFFF"/><circle cx="${n(x + r * 0.38)}" cy="${n(y + r * 0.4)}" r="${n(r * 0.15)}" fill="#FFFFFF" opacity=".85"/>`;
}

const EYES = {
  rund: { rx: 17.5, ry: 20.5, r: 13.4 },
  gross: { rx: 22.5, ry: 26, r: 17.4 },
  katze: { rx: 21.5, ry: 17, r: 13.2 },
  mandel: { rx: 20.5, ry: 15.6, r: 12.8 },
  knopf: { rx: 10.5, ry: 12, r: 0 },
  muede: { rx: 18.5, ry: 20, r: 13.4 },
};
export const eyeSize = (r) => {
  const kind = EYES[r.eyes] ?? EYES.rund;
  const s = r.eyeSize ?? 1;
  return { rx: kind.rx * s, ry: kind.ry * s, r: kind.r * s };
};

/**
 * "at" holds where the features sit: eyes at (±ex, ey), the mouth at my, y pointing up. eye: how large the eyes are, if not as
 * large as the recipe makes them. Whoever comes with a pack says more about their colours than a child does: line, bead and
 * freckles.
 */
export function drawFace(r, at) {
  const { rx, ry, r: ir } = at.eye ?? eyeSize(r);
  const ey = -at.ey;
  const fur = r.colours.fur;
  const dark = lightness(fur) < 0.42;
  const inkOf = r.colours.line ?? (dark ? '#120B08' : INK);
  const bead = r.colours.bead ?? (dark ? '#F6EFE6' : '#22140D');
  const eye = (side) => {
    const x = side * at.ex;
    const s = side;
    const line = inkOf;
    const parts = [];
    if (r.eyes === 'knopf') {
      parts.push(`<ellipse cx="${n(x)}" cy="${n(ey)}" rx="${n(rx)}" ry="${n(ry)}" fill="${bead}"/>`);
      parts.push(
        `<g class="pupil"><circle cx="${n(x - rx * 0.32)}" cy="${n(ey - ry * 0.36)}" r="${n(rx * 0.34)}" fill="${lightness(bead) < 0.75 ? '#FFFFFF' : '#22140D'}"/></g>`,
      );
    } else {
      parts.push(`<ellipse cx="${n(x)}" cy="${n(ey)}" rx="${n(rx)}" ry="${n(ry)}" fill="#FFFFFF"/>`);
      parts.push(`<g class="pupil">${pupil(r.pupils, x, ey + 1.5, ir, r.colours.iris)}</g>`);
    }
    parts.push(
      `<path class="m m-happy" d="M${n(x - rx - 3)},${n(ey + ry * 0.72)} Q${n(x)},${n(ey - ry * 0.1)} ${n(x + rx + 3)},${n(ey + ry * 0.72)} L${n(x + rx + 3)},${n(ey + ry * 1.24)} L${n(x - rx - 3)},${n(ey + ry * 1.24)} Z" fill="${fur}"/>`,
    );
    parts.push(`<ellipse class="lid" cx="${n(x)}" cy="${n(ey)}" rx="${n(rx + 2)}" ry="${n(ry + 2)}" fill="${fur}"/>`);
    if (r.eyes === 'katze')
      parts.push(
        `<path d="M${n(x + s * (rx + 7))},${n(ey - ry * 0.62)} Q${n(x + s * rx * 0.2)},${n(ey - ry * 1.42)} ${n(x - s * (rx + 1))},${n(ey + ry * 0.16)}" fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round"/>`,
      );
    if (r.eyes === 'mandel')
      parts.push(
        `<path d="M${n(x + s * (rx + 5))},${n(ey - ry * 0.4)} Q${n(x + s * rx * 0.3)},${n(ey - ry * 1.5)} ${n(x - s * (rx + 0.5))},${n(ey + ry * 0.12)}" fill="none" stroke="${line}" stroke-width="3.6" stroke-linecap="round"/>`,
      );
    if (r.lashes) {
      const w = 3;
      if (r.eyes !== 'katze' && r.eyes !== 'mandel')
        parts.push(
          `<path d="M${n(x + s * (rx + 1.5))},${n(ey - ry * 0.18)} Q${n(x + s * 2)},${n(ey - ry * 1.44)} ${n(x - s * (rx - 0.5))},${n(ey - ry * 0.42)}" fill="none" stroke="${line}" stroke-width="3.6" stroke-linecap="round"/>`,
        );
      parts.push(
        `<path d="M${n(x + s * rx)},${n(ey - ry * 0.3)} l${s * 9},-5 M${n(x + s * rx * 0.8)},${n(ey - ry * 0.64)} l${s * 7.5},-8.500 M${n(x + s * rx * 0.44)},${n(ey - ry * 0.92)} l${s * 3.6},-9" stroke="${line}" stroke-width="${w}" stroke-linecap="round"/>`,
      );
    }
    return `<g class="eye eye-${side < 0 ? 'l' : 'r'}">${parts.join('')}</g>`;
  };

  const browInk = r.colours.brows ?? deep(r.hair === 'keine' ? fur : r.colours.hair, 3);
  const brow = (side) => {
    const y = ey - ry - (r.lashes ? 14 : 9);
    const [a, b] = [side * (at.ex + rx * 0.95), side * (at.ex - rx * 0.8)];
    const width = r.brows === 'dick' ? 10 : r.brows === 'keine' ? 0 : 5.2;
    return `<path class="brow brow-${side < 0 ? 'l' : 'r'}" d="M${n(a)},${n(y + 5)} Q${n(side * (at.ex + rx * 0.05))},${n(y - 6)} ${n(b)},${n(y + 1)}" fill="none" stroke="${browInk}" stroke-width="${width}" stroke-linecap="round" ${width ? '' : 'opacity="0"'}/>`;
  };

  /* the mouth: under a snout it hangs in two bows, on a flat face it is one */
  const my = -at.my;
  const w = at.mouth;
  const line = at.pale ? '#5A2418' : inkOf;
  const inside = '#6B2230';
  const tongue = '#F2808C';
  const y = (v) => n(my + v);
  const smile = at.bows
    ? `M${-w},${y(-3)} Q${n(-w * 0.47)},${y(w * 0.6)} 0,${y(-4)} Q${n(w * 0.47)},${y(w * 0.6)} ${w},${y(-3)}`
    : `M${-w - 3},${y(-6)} Q${-w},${y(-5)} ${n(-w * 0.9)},${y(-2)} Q0,${y(w * 0.62)} ${n(w * 0.9)},${y(-2)} Q${w},${y(-5)} ${w + 3},${y(-6)}`;
  const low = at.bows ? 1 : w * 0.27;
  const tooth = {
    keine: () => '',
    hase: (top) =>
      `<path d="M-7,${y(top)} L-0.400,${y(top + 0.8)} L-0.400,${y(top + 9.5)} Q-7,${y(top + 11)} -7,${y(top + 7)} Z M0.400,${y(top + 0.8)} L7,${y(top)} L7,${y(top + 7)} Q7,${y(top + 11)} 0.400,${y(top + 9.5)} Z" fill="#FFFFFF" stroke="#C9BFD6" stroke-width="1"/>`,
    zahn: (top) =>
      `<path d="M${n(w * 0.34)},${y(top)} l8,-1.600 l-2.600,9.600 Z" fill="#FFFFFF" stroke="#C9BFD6" stroke-width=".8" stroke-linejoin="round"/>`,
    luecke: () => '',
    spange: () => '',
  }[r.teeth ?? 'keine'];
  const wires = `<path d="M${n(-w * 0.86)},${y(-2.4)} Q0,${y(4.4)} ${n(w * 0.86)},${y(-2.4)}" fill="none" stroke="#7F93B2" stroke-width="1.500"/>${[-0.6, -0.2, 0.2, 0.6].map((k) => `<rect x="${n(w * k - 2)}" y="${y(0.4 - 5 * k * k)}" width="4" height="4" rx="1" fill="${r.colours.mark}" stroke="#7F93B2" stroke-width=".6"/>`).join('')}`;
  const row =
    r.teeth === 'spange'
      ? `<path d="M${n(-w * 0.88)},${y(-6)} Q0,${y(1)} ${n(w * 0.88)},${y(-6)} L${n(w * 0.7)},${y(2.6)} Q0,${y(8.5)} ${n(-w * 0.7)},${y(2.6)} Z" fill="#FFFFFF"/>${wires}`
      : r.teeth === 'luecke'
        ? `<path d="M${n(-w * 0.88)},${y(-6)} Q0,${y(1)} ${n(w * 0.88)},${y(-6)} L${n(w * 0.7)},${y(2.6)} Q0,${y(8.5)} ${n(-w * 0.7)},${y(2.6)} Z" fill="#FFFFFF"/><path d="M1,${y(-3)} l8,-.4 l-.6,9.400 l-6.600,.4 Z" fill="${inside}"/>`
        : '';
  const g = Math.max(w, 17);
  const mouth = at.hidden
    ? ['mo-smile', 'mo-grin', 'mo-o', 'mo-hm', 'mo-soft', 'mo-a', 'mo-b']
        .map((c) => `<path class="mo ${c}" d="M0,${y(0)} l0.010,0" stroke="none"/>`)
        .join('')
    : `
    <g class="mo mo-smile">${tooth(low - 1)}<path d="${smile}" fill="none" stroke="${line}" stroke-width="3.7"/></g>
    <g class="mo mo-grin"><path d="M${-g},${y(-6)} Q0,${y(0)} ${g},${y(-6)} Q${n(g * 0.78)},${y(g * 0.94)} 0,${y(g)} Q${n(-g * 0.78)},${y(g * 0.94)} ${-g},${y(-6)} Z" fill="${inside}"/>
      <path d="M${n(-g * 0.5)},${y(g * 0.68)} Q0,${y(g * 0.36)} ${n(g * 0.5)},${y(g * 0.68)} Q${n(g * 0.26)},${y(g * 0.98)} 0,${y(g)} Q${n(-g * 0.26)},${y(g * 0.98)} ${n(-g * 0.5)},${y(g * 0.68)} Z" fill="${tongue}"/>${row || tooth(-3.5)}</g>
    <ellipse class="mo mo-o" cx="0" cy="${y(5)}" rx="7.500" ry="9" fill="${inside}"/>
    <path class="mo mo-hm" d="M${n(-w * 0.62)},${y(1)} Q${n(w * 0.1)},${y(-5)} ${n(w * 0.8)},${y(4)}" fill="none" stroke="${line}" stroke-width="3.700"/>
    <g class="mo mo-soft">${tooth(low - 2)}<path d="M${n(-w * 0.72)},${y(-3)} Q0,${y(w * 0.4)} ${n(w * 0.72)},${y(-3)}" fill="none" stroke="${line}" stroke-width="3.700"/></g>
    <g class="mo mo-a"><ellipse cx="0" cy="${y(3)}" rx="${n(g * 0.56)}" ry="6.500" fill="${inside}"/>${r.teeth === 'hase' ? tooth(-2.6) : ''}</g>
    <g class="mo mo-b"><path d="M${n(-g * 0.72)},${y(-5)} Q0,${y(-8)} ${n(g * 0.72)},${y(-5)} Q${n(g * 0.62)},${y(12)} 0,${y(14)} Q${n(-g * 0.62)},${y(12)} ${n(-g * 0.72)},${y(-5)} Z" fill="${inside}"/>
      <path d="M${n(-g * 0.36)},${y(9)} Q0,${y(3.5)} ${n(g * 0.36)},${y(9)} Q${n(g * 0.2)},${y(13.5)} 0,${y(14)} Q${n(-g * 0.2)},${y(13.5)} ${n(-g * 0.36)},${y(9)} Z" fill="${tongue}"/>${r.teeth === 'hase' || r.teeth === 'zahn' ? tooth(-5.4) : ''}</g>`;

  const cy = ey + ry + 12;
  const cx = at.ex + rx * 0.95;
  const [blush, dense] = r.colours.blush ? [r.colours.blush, 0.6] : blushOn(fur);
  const cheek = {
    rot: `<ellipse class="blush" cx="${n(-cx)}" cy="${n(cy)}" rx="15" ry="9.500" fill="${blush}" opacity="${dense}"/><ellipse class="blush" cx="${n(cx)}" cy="${n(cy)}" rx="15" ry="9.500" fill="${blush}" opacity="${dense}"/>`,
    kreise: `<circle class="blush" cx="${n(-cx)}" cy="${n(cy)}" r="12" fill="${blush}" opacity=".9"/><circle class="blush" cx="${n(cx)}" cy="${n(cy)}" r="12" fill="${blush}" opacity=".9"/>`,
    keine: '',
    // A plaster on one cheek; the other one stays red.
    pflaster: `<ellipse class="blush" cx="${n(-cx)}" cy="${n(cy)}" rx="15" ry="9.500" fill="${blush}" opacity="${dense}"/><g class="blush" transform="translate(${n(cx)} ${n(cy)}) rotate(-20)"><rect x="-17" y="-6.500" width="34" height="13" rx="6.500" fill="${r.colours.mark}"/><rect x="-6" y="-5" width="12" height="10" rx="2" fill="#FFFFFF" opacity=".62"/><g fill="#FFFFFF" opacity=".75"><circle cx="-11.500" cy="0" r="1.200"/><circle cx="11.500" cy="0" r="1.200"/></g></g>`,
    punkte: [-1, 1]
      .map(
        (s) =>
          `<g class="blush" fill="${r.colours.freckles ?? deep(fur, 2)}" opacity=".8">${[
            [-9, -3],
            [0, 2],
            [9, -3],
            [-4.5, 7],
            [5, 8],
          ]
            .map(([dx, dy]) => `<circle cx="${n(s * cx + dx)}" cy="${n(cy + dy)}" r="2.300"/>`)
            .join('')}</g>`,
      )
      .join(''),
  }[r.cheeks ?? 'rot'];
  const nostrils = at.nostrils
    ? `<g class="nostrils" fill="${deep(fur, 3)}">${[-1, 1].map((s) => `<ellipse cx="${s * at.nostrils[0]}" cy="${-at.nostrils[1]}" rx="${at.nostrils[2] ?? 3}" ry="${at.nostrils[3] ?? 2.3}"/>`).join('')}</g>`
    : '';

  const art = `<g class="rig-head">${nostrils}${cheek}<g class="mouth" stroke-linecap="round" stroke-linejoin="round">${mouth}</g>${eye(-1)}${eye(1)}${brow(-1)}${brow(1)}</g>`;
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg"><g id="rig">${art}</g></svg>`,
    'image/svg+xml',
  );
  return { id: 'you', doc, rig: doc.getElementById('rig'), defs: '', art };
}
