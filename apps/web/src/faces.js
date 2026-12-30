/*
 * Faces stay drawings. The eyes, brows and mouths are taken from the unchanged SVG files of
 * Plauderkiste, painted into a canvas and laid onto the 3D head. All twenty rigs name these
 * parts alike, so what works here for three works for the others.
 */
import * as THREE from 'three';

const SVG_NS = 'http://www.w3.org/2000/svg';

export async function loadDrawing(id) {
  const [art, defs] = await Promise.all(
    [id, 'defs'].map((name) => fetch(`drawings/${name}.svg`).then((response) => response.text())),
  );
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="${SVG_NS}"><defs id="shared">${defs}</defs><g id="rig">${art}</g></svg>`,
    'image/svg+xml',
  );
  return { id, doc, rig: doc.getElementById('rig'), defs: doc.getElementById('shared').innerHTML, art };
}

/** Paints parts of a drawing into a canvas. The region is [x0, y0, x1, y1] in the drawing's own units. */
export async function rasterise(drawing, nodes, [x0, y0, x1, y1], scale) {
  const width = Math.round((x1 - x0) * scale);
  const height = Math.round((y1 - y0) * scale);
  const inner = nodes
    .map((node) => {
      if (typeof node === 'string') return node;
      let markup = new XMLSerializer().serializeToString(node);
      // What a part inherits from the groups around it (transforms, strokes) goes along.
      for (let up = node.parentElement; up && up.id !== 'rig'; up = up.parentElement) {
        const own = [...up.attributes].filter(({ name }) => name !== 'class' && name !== 'xmlns');
        if (own.length) markup = `<g ${own.map((a) => `${a.name}="${a.value}"`).join(' ')}>${markup}</g>`;
      }
      return markup;
    })
    .join('');
  const svg = `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}"><defs>${drawing.defs}</defs>${inner}</svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(image, 0, 0, width, height);
  return canvas;
}

/** A texture from parts of a drawing, for cloth and other things that never change. */
export async function drawnTexture(drawing, nodes, region, scale = 3) {
  const texture = new THREE.CanvasTexture(await rasterise(drawing, nodes, region, scale));
  return finish(texture);
}

/** The happy head of a character as a picture, for a pennant or a letter. */
export async function headOfDrawing(drawing, region = [-160, -612, 160, -292]) {
  const head = drawing.rig.querySelector('.rig-head').cloneNode(true);
  for (const part of head.querySelectorAll('.mo:not(.mo-grin), .m:not(.m-happy), .lid, .lens-eye')) part.remove();
  return rasterise(drawing, [head], region, 1.6);
}

function finish(texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

/* What the moods do to a face, copied from room.css. */
const MOUTH = {
  neutral: 'mo-smile',
  happy: 'mo-grin',
  amazed: 'mo-o',
  thinking: 'mo-hm',
  caring: 'mo-soft',
  asleep: 'mo-soft',
};
const BROWS = {
  neutral: [
    [0, 0],
    [0, 0],
  ],
  happy: [
    [-5, 0],
    [-5, 0],
  ],
  amazed: [
    [-13, 0],
    [-13, 0],
  ],
  thinking: [
    [-10, -8],
    [4, -7],
  ],
  caring: [
    [-4, -15],
    [-4, 15],
  ],
  asleep: [
    [0, 0],
    [0, 0],
  ],
};
const LIDS = { caring: [0.3, 0.3], thinking: [0, 0.32], asleep: [1, 1] };

const boxOf = (ellipse) => {
  const [cx, cy, rx, ry] = ['cx', 'cy', 'rx', 'ry'].map((name) => Number(ellipse.getAttribute(name)));
  return { cx, cy, rx, ry };
};

/** The living face of a character with eyes, lids, brows and mouths. */
export class Face {
  state = { mood: 'neutral', mouth: null, blink: 0, gx: 0, gy: 3 };
  key = '';
  /** How far the lids hang when nothing is going on. */
  drowsy = 0;

  static async of(drawing, region, { still = [], scale = 3, skip = [] } = {}) {
    const face = new Face();
    const { rig } = drawing;
    face.region = region;
    face.scale = scale;
    const layer = (nodes) => rasterise(drawing, nodes, region, scale);
    const head = rig.querySelector('.rig-head');
    face.still = still.length ? await layer(still) : null;
    face.blush = await layer([...head.querySelectorAll('.blush')]);
    face.eyes = await Promise.all(
      ['l', 'r'].map(async (side) => {
        const eye = head.querySelector(`.eye-${side}`);
        const white = eye.querySelector(':scope > ellipse:not(.lid)');
        const rest = [...eye.children].filter((node) => node !== white && !node.matches('.pupil, .m, .lid'));
        return {
          ...boxOf(white),
          lid: boxOf(eye.querySelector('.lid')),
          lidColor: eye.querySelector('.lid').getAttribute('fill'),
          white: await layer([white]),
          pupil: await layer([eye.querySelector('.pupil')]),
          happy: await layer([eye.querySelector('.m-happy')]),
          lashes: rest.length ? await layer(rest) : null,
        };
      }),
    );
    face.brows = await Promise.all(
      ['l', 'r'].map(async (side) => {
        const node = head.querySelector(`.brow-${side}`);
        const numbers = node
          .getAttribute('d')
          .match(/-?[\d.]+/g)
          .map(Number);
        return { image: await layer([node]), cx: (numbers[0] + numbers[4]) / 2, cy: (numbers[1] + numbers[5]) / 2 };
      }),
    );
    const mouth = head.querySelector('.mouth');
    const always = [...mouth.children].filter((node) => !node.classList.contains('mo') && !skip.includes(node));
    face.mouths = {};
    for (const name of ['mo-smile', 'mo-grin', 'mo-o', 'mo-hm', 'mo-soft', 'mo-a', 'mo-b'])
      face.mouths[name] = await layer([...always, mouth.querySelector(`.${name}`)]);

    face.canvas = document.createElement('canvas');
    face.canvas.width = face.blush.width;
    face.canvas.height = face.blush.height;
    face.texture = finish(new THREE.CanvasTexture(face.canvas));
    face.draw();
    return face;
  }

  set(change) {
    Object.assign(this.state, change);
    this.draw();
  }

  draw() {
    const { mood, mouth, blink, gx, gy } = this.state;
    const key = [mood, mouth, blink.toFixed(1), Math.round(gx), Math.round(gy)].join();
    if (key === this.key) return;
    this.key = key;
    const ctx = this.canvas.getContext('2d');
    const [x0, y0] = this.region;
    const s = this.scale;
    const px = (x) => (x - x0) * s;
    const py = (y) => (y - y0) * s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.still) ctx.drawImage(this.still, 0, 0);
    ctx.globalAlpha = mood === 'happy' ? 1 : 0.85;
    ctx.drawImage(this.blush, 0, 0);
    ctx.globalAlpha = 1;

    const wide = mood === 'amazed' ? 1.14 : 1;
    // The eyes get a sheet of their own: a lid takes away the eye and never what lies below it.
    const main = ctx;
    this.sheet ??= Object.assign(document.createElement('canvas'), {
      width: this.canvas.width,
      height: this.canvas.height,
    });
    const sheet = this.sheet.getContext('2d');
    sheet.setTransform(1, 0, 0, 1, 0, 0);
    sheet.clearRect(0, 0, this.sheet.width, this.sheet.height);
    this.eyes.forEach((eye, i) => {
      const ctx = sheet;
      ctx.save();
      ctx.translate(px(eye.cx), py(eye.cy));
      ctx.scale(wide, wide);
      ctx.translate(-px(eye.cx), -py(eye.cy));
      ctx.drawImage(eye.white, 0, 0);
      // The pupil stays inside the white of the eye.
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(px(eye.cx), py(eye.cy), eye.rx * s, eye.ry * s, 0, 0, Math.PI * 2);
      ctx.clip();
      const ps = mood === 'amazed' ? 0.84 : 1;
      ctx.translate(px(eye.cx) + gx * s, py(eye.cy) + (gy - 2) * s);
      ctx.scale(ps, ps);
      ctx.translate(-px(eye.cx), -py(eye.cy));
      ctx.drawImage(eye.pupil, 0, 0);
      ctx.restore();
      if (mood === 'happy') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(eye.happy, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
      }
      const closed = Math.max(blink, LIDS[mood]?.[i] ?? 0, mood === 'amazed' || mood === 'happy' ? 0 : this.drowsy);
      if (closed > 0) {
        // The lid takes the eye away from above, so that the fur of the head shows in its own light.
        const { cx, cy, rx, ry } = eye.lid;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.ellipse(px(cx), py(cy - ry + ry * closed), rx * s, ry * closed * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        if (this.drowsy && closed < 0.95) {
          // A heavy lid shows its edge.
          const [ly, lx] = [cy - ry + 2 * ry * closed, rx * Math.sqrt(Math.max(0, 1 - (2 * closed - 1) ** 2))];
          ctx.strokeStyle = 'rgba(60, 34, 20, .8)';
          ctx.lineWidth = 3.6 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px(cx - lx), py(ly - 3));
          ctx.quadraticCurveTo(px(cx), py(ly + 3), px(cx + lx), py(ly - 3));
          ctx.stroke();
        }
        if (closed > 0.95) {
          ctx.strokeStyle = 'rgba(60, 34, 20, .62)';
          ctx.lineWidth = 3.4 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.ellipse(px(cx), py(cy + 2), rx * 0.86 * s, ry * 0.42 * s, 0, 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.stroke();
        }
      }
      if (eye.lashes && closed < 0.95) ctx.drawImage(eye.lashes, 0, 0);
      ctx.restore();
    });
    main.drawImage(this.sheet, 0, 0);

    this.brows.forEach((brow, i) => {
      const [dy, turn] = (BROWS[mood] ?? BROWS.neutral)[i];
      ctx.save();
      ctx.translate(px(brow.cx), py(brow.cy) + dy * s);
      ctx.rotate((turn * Math.PI) / 180);
      ctx.translate(-px(brow.cx), -py(brow.cy));
      ctx.drawImage(brow.image, 0, 0);
      ctx.restore();
    });
    ctx.drawImage(this.mouths[mouth ?? MOUTH[mood] ?? 'mo-smile'], 0, 0);
    this.texture.needsUpdate = true;
  }
}

/** Pixel's face is a picture on a screen. Its states are whole groups that are shown or hidden. */
export class ScreenFace {
  state = { mood: 'neutral', mouth: null, blink: 0, gx: 0, gy: 3 };
  key = '';
  bars = 0;

  static async of(drawing, region, scale = 4) {
    const face = new ScreenFace();
    const { rig } = drawing;
    face.region = region;
    face.scale = scale;
    const layer = (nodes) => rasterise(drawing, nodes, region, scale);
    const head = rig.querySelector('.rig-head');
    const screen = head.querySelector('g[clip-path]');
    face.glass = await layer([...screen.children]);
    face.eyes = {};
    for (const mood of ['neutral', 'happy', 'amazed', 'thinking'])
      face.eyes[mood] = await layer([head.querySelector(`.eyes .m-${mood}`)]);
    face.eyes.caring = await layer([...head.querySelectorAll('.eyes .m-caring')]);
    face.mouths = {};
    for (const name of ['mo-smile', 'mo-grin', 'mo-o', 'mo-hm', 'mo-soft'])
      face.mouths[name] = await layer([head.querySelector(`.${name}`)]);
    face.canvas = document.createElement('canvas');
    face.canvas.width = face.glass.width;
    face.canvas.height = face.glass.height;
    face.texture = finish(new THREE.CanvasTexture(face.canvas));
    face.draw();
    return face;
  }

  set(change) {
    Object.assign(this.state, change);
    this.draw();
  }

  draw() {
    const { mood, mouth, blink, gx, gy } = this.state;
    if (mouth) this.bars += 1;
    const key = [mood, mouth ? this.bars : '', blink.toFixed(1), Math.round(gx), Math.round(gy)].join();
    if (key === this.key) return;
    this.key = key;
    const ctx = this.canvas.getContext('2d');
    const s = this.scale;
    const [x0, y0] = this.region;
    ctx.fillStyle = '#16224D';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.glass, 0, 0);
    // The glow around everything on the screen.
    ctx.save();
    ctx.shadowColor = 'rgba(140, 255, 236, .75)';
    ctx.shadowBlur = 9 * s * 0.6;
    const asleep = mood === 'asleep';
    const eyes = this.eyes[mood] ?? this.eyes.neutral;
    const open = asleep ? 0.12 : 1 - blink * 0.9;
    const line = (-256.5 - y0) * s;
    ctx.save();
    ctx.translate(gx * s * 0.9, line + (gy - 3) * s * 0.6);
    ctx.scale(1, open);
    ctx.drawImage(eyes, 0, -line);
    ctx.restore();
    if (mouth) {
      ctx.fillStyle = '#8CFFEC';
      for (let i = 0; i < 5; i += 1) {
        const h = 16 * (0.3 + 1.05 * Math.abs(Math.sin(this.bars * (1.1 + i * 0.37) + i * 1.7)));
        ctx.beginPath();
        ctx.roundRect((-25 + i * 11 - x0) * s, (-226 - h / 2 - y0) * s, 7 * s, h * s, 3.5 * s);
        ctx.fill();
      }
    } else ctx.drawImage(this.mouths[MOUTH[mood] ?? 'mo-smile'], 0, 0);
    ctx.restore();
    this.texture.needsUpdate = true;
  }
}
