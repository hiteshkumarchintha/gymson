/**
 * Draws the app icons: three macro bars in a bowl, with the hard shadow from the design system.
 * Run: node scripts/build-icons.mjs
 */
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const INK = [29, 27, 22];
const LIME = [158, 235, 37];
const WHITE = [255, 255, 255];
const BARS = [
  { x: -25, top: -22, color: [254, 106, 52] },
  { x: -7, top: -38, color: [255, 226, 100] },
  { x: 11, top: -28, color: [218, 207, 255] },
];
const STROKE = 4;

// Shapes use a 100-unit canvas centred on 0,0. `grow` widens a shape to draw its outline.
const rect = (x0, y0, x1, y1) => (x, y, grow) => x >= x0 - grow && x <= x1 + grow && y >= y0 - grow && y <= y1 + grow;
const bowl = (x, y, grow) => y >= 4 - grow && Math.hypot(x, y - 4) <= 32 + grow && y <= 32 + grow;
const shapes = [
  ...BARS.map(({ x, top, color }) => ({ inside: rect(x, top, x + 14, 6), color })),
  { inside: bowl, color: WHITE },
];

/** Colour at a point, or null for transparent. */
function mark(x, y, silhouette) {
  let color = null;
  if (!silhouette && shapes.some(({ inside }) => inside(x - 4, y - 4, STROKE))) color = INK;
  for (const shape of shapes) {
    if (shape.inside(x, y, STROKE)) color = silhouette ?? INK;
    if (shape.inside(x, y, 0)) color = silhouette ?? shape.color;
  }
  return color;
}

function crc32(bytes) {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** `scale` is the share of the canvas the mark's 100 units cover. */
function draw(name, size, { background = null, scale = 1, silhouette = null, empty = false }) {
  const SAMPLES = 4;
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let s = 0; s < SAMPLES * SAMPLES; s++) {
        const u = (px + ((s % SAMPLES) + 0.5) / SAMPLES) / size - 0.5;
        const v = (py + (Math.floor(s / SAMPLES) + 0.5) / SAMPLES) / size - 0.5;
        const color = (empty ? null : mark((u * 100) / scale, (v * 100) / scale, silhouette)) ?? background;
        if (!color) continue;
        hits++;
        color.forEach((value, index) => (sum[index] += value));
      }
      const at = py * (size * 4 + 1) + 1 + px * 4;
      if (hits) sum.forEach((value, index) => (rows[at + index] = Math.round(value / hits)));
      rows[at + 3] = Math.round((hits / SAMPLES ** 2) * 255);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(new URL(`../assets/images/${name}.png`, import.meta.url), png);
}

draw('icon', 1024, { background: LIME, scale: 0.9 });
draw('favicon', 48, { background: LIME, scale: 1.05 });
draw('splash-icon', 512, { scale: 1.1 });
// Android masks the outer third of adaptive icons.
draw('android-icon-foreground', 512, { scale: 0.62 });
draw('android-icon-background', 512, { background: LIME, empty: true });
draw('android-icon-monochrome', 432, { scale: 0.62, silhouette: WHITE });
draw('notification-icon', 96, { scale: 1.1, silhouette: WHITE });
