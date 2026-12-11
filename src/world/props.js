import * as THREE from 'three';
import { localBox } from './StaticBatch.js';
import { makeBox, seeded } from './geometry.js';

// Low-Poly-Möbel und -Deko, prozedural aus Grundkörpern gebaut (einheitlicher Stil, keine externen Dateien).
// Jede Prop-Funktion: (batch, p, ctx) => Kollisionsboxen[]
// Neue Typen: einfach eine Funktion in PROPS ergänzen.

const C = {
  wood: '#8a5a3b', woodDark: '#5d3b26', woodLight: '#b98a5e', metal: '#7c8590', metalDark: '#3d434b',
  white: '#e9e5dc', fabric: '#4c6a8a', fabricRed: '#8f3434', leaf: '#3f7a3a', leafDark: '#2f5f2e',
  trunk: '#6b4a2f', stone: '#a39e93', stoneDark: '#7d786e', water: '#4f8fb5', black: '#1d1f24', crate: '#a8784a'
};

const isSide = (rot) => Math.abs(Math.sin(rot || 0)) > 0.5;

function footprint(x, z, w, d, rot) {
  const sw = isSide(rot) ? d : w, sd = isSide(rot) ? w : d;
  return [x - sw / 2, z - sd / 2, x + sw / 2, z + sd / 2];
}

function solid(x, z, w, d, rot, h, opts = {}) {
  const [a, b, c, e] = footprint(x, z, w, d, rot);
  return makeBox(a, b, c, e, { y1: h, kind: 'prop', ...opts });
}

const ico = new THREE.IcosahedronGeometry(1, 0);
const dodeca = new THREE.DodecahedronGeometry(1, 0);
const cone = new THREE.ConeGeometry(1, 1, 7, 1);

export const PROPS = {
  crate(b, p) {
    const s = p.s ?? 0.9, y = p.y ?? 0;
    b.box(s, s, s, C.crate, p.x, y, p.z, p.rot || 0.2);
    b.box(s * 1.02, s * 0.12, s * 1.02, C.woodDark, p.x, y + s * 0.44, p.z, p.rot || 0.2);
    return y > 0 ? [] : [solid(p.x, p.z, s, s, 0, s + y)];
  },

  shelf(b, p) {
    const w = p.w, d = p.d, h = p.h ?? 2.1, rot = p.rot || 0;
    const [x0, z0, x1, z1] = footprint(p.x, p.z, w, d, rot);
    const W = x1 - x0, D = z1 - z0;
    b.box(W, 0.06, D, C.woodDark, p.x, 0.05, p.z);
    for (let i = 1; i <= 4; i++) b.box(W, 0.05, D, C.woodDark, p.x, i * (h / 4) - 0.05, p.z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.06, h, 0.06, C.metalDark, p.x + sx * (W / 2 - 0.03), 0, p.z + sz * (D / 2 - 0.03));
    const r = seeded(Math.floor(p.x * 13 + p.z * 7));
    const cols = ['#b5523b', '#c9a227', '#5a7fa8', '#7aa35a', '#d8d2c4'];
    for (let lvl = 0; lvl < 4; lvl++) {
      const n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n - 0.5;
        const bw = 0.25 + r() * 0.25, bh = 0.2 + r() * 0.22;
        const bx = W > D ? p.x + t * (W - 0.4) : p.x, bz = W > D ? p.z : p.z + t * (D - 0.4);
        b.box(W > D ? bw : D * 0.7, bh, W > D ? D * 0.7 : bw, cols[Math.floor(r() * cols.length)], bx, lvl * (h / 4) + 0.08, bz);
      }
    }
    return [solid(p.x, p.z, w, d, rot, h)];
  },

  counter(b, p) {
    const h = p.h ?? 0.95;
    b.box(p.w, h - 0.06, p.d, C.white, p.x, 0, p.z);
    b.box(p.w + 0.04, 0.06, p.d + 0.04, '#55585e', p.x, h - 0.06, p.z);
    return [solid(p.x, p.z, p.w, p.d, 0, h)];
  },

  stove(b, p) {
    b.box(1.2, 0.9, 0.8, '#c8ccd2', p.x, 0, p.z);
    b.box(1.2, 0.04, 0.8, C.black, p.x, 0.9, p.z);
    for (const dx of [-0.28, 0.28]) b.cyl(0.16, 0.16, 0.02, 8, '#40444a', p.x + dx, 0.94, p.z);
    return [solid(p.x, p.z, 1.2, 0.8, 0, 0.95)];
  },

  fridge(b, p) {
    b.box(0.75, 2, 0.7, '#dfe3e8', p.x, 0, p.z);
    b.box(0.05, 0.6, 0.05, C.metalDark, p.x + 0.28, 1.1, p.z + 0.36);
    return [solid(p.x, p.z, 0.75, 0.7, 0, 2)];
  },

  table(b, p) {
    const h = 0.78;
    b.box(p.w, 0.06, p.d, C.wood, p.x, h - 0.06, p.z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.07, h - 0.06, 0.07, C.woodDark, p.x + sx * (p.w / 2 - 0.08), 0, p.z + sz * (p.d / 2 - 0.08));
    return [solid(p.x, p.z, p.w, p.d, 0, h, { blocksVision: false })];
  },

  chair(b, p) {
    const rot = p.rot || 0;
    localBox(b, p.x, p.z, rot, 0, 0, 0.45, 0.06, 0.45, 0.45, C.woodDark);
    localBox(b, p.x, p.z, rot, 0, -0.2, 0.45, 0.5, 0.06, 0.48, C.woodDark);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) localBox(b, p.x, p.z, rot, sx * 0.18, sz * 0.18, 0.05, 0.45, 0.05, 0, C.woodDark);
    return [];
  },

  sofa(b, p) {
    const w = p.w ?? 2, rot = p.rot || 0, col = p.color ?? C.fabric;
    localBox(b, p.x, p.z, rot, 0, 0, w, 0.42, 0.85, 0, col);
    localBox(b, p.x, p.z, rot, 0, -0.33, w, 0.45, 0.2, 0.42, col);
    for (const sx of [-1, 1]) localBox(b, p.x, p.z, rot, sx * (w / 2 - 0.1), 0, 0.2, 0.62, 0.85, 0, col);
    return [solid(p.x, p.z, w, 0.85, rot, 0.85, { blocksVision: false })];
  },

  desk(b, p) {
    const h = 0.8;
    b.box(p.w, 0.07, p.d, C.woodDark, p.x, h - 0.07, p.z);
    b.box(0.5, h - 0.07, p.d - 0.1, C.wood, p.x - p.w / 2 + 0.3, 0, p.z);
    b.box(0.5, h - 0.07, p.d - 0.1, C.wood, p.x + p.w / 2 - 0.3, 0, p.z);
    b.box(0.35, 0.25, 0.05, C.black, p.x - 0.5, h, p.z - p.d / 2 + 0.2);
    b.box(0.3, 0.02, 0.22, '#d8d2c4', p.x + 0.4, h, p.z);
    return [solid(p.x, p.z, p.w, p.d, 0, h, { blocksVision: false })];
  },

  monitors(b, p) {
    for (const dx of [-0.9, 0, 0.9]) {
      b.box(0.7, 0.45, 0.06, C.black, p.x + dx, 0.95, p.z);
      b.box(0.62, 0.37, 0.01, '#3d7fb0', p.x + dx, 0.99, p.z - 0.035);
      b.box(0.06, 0.15, 0.06, C.metalDark, p.x + dx, 0.8, p.z);
    }
    return [];
  },

  locker(b, p) {
    const rot = p.rot || 0;
    localBox(b, p.x, p.z, rot, 0, 0, 0.6, 1.95, 0.5, 0, '#5f7a8c');
    localBox(b, p.x, p.z, rot, 0, 0.255, 0.5, 0.06, 0.01, 1.6, C.metalDark);
    localBox(b, p.x, p.z, rot, 0.2, 0.26, 0.03, 0.2, 0.02, 1.0, C.metalDark);
    return [solid(p.x, p.z, 0.6, 0.5, rot, 1.95)];
  },

  cabinet(b, p) {
    const rot = p.rot || 0, w = p.w ?? 1.4;
    localBox(b, p.x, p.z, rot, 0, 0, w, 1.9, 0.45, 0, C.woodDark);
    localBox(b, p.x, p.z, rot, 0, 0.23, w - 0.1, 0.02, 0.01, 1.0, C.wood);
    return [solid(p.x, p.z, w, 0.45, rot, 1.9)];
  },

  reception(b, p) {
    b.box(0.7, 1.05, 2.6, C.woodDark, p.x, 0, p.z);
    b.box(0.85, 0.06, 2.7, '#d8d2c4', p.x, 1.05, p.z);
    b.box(0.3, 0.22, 0.05, C.black, p.x + 0.1, 1.1, p.z + 0.4, Math.PI / 2);
    return [solid(p.x, p.z, 0.7, 2.6, 0, 1.1, { blocksVision: false })];
  },

  plant(b, p) {
    b.cyl(0.22, 0.17, 0.4, 7, '#9a5b3c', p.x, 0, p.z);
    b.add(ico, C.leaf, p.x, 0.75, p.z, 0.3, 0.38, 0.45, 0.38);
    b.add(ico, C.leafDark, p.x + 0.1, 1.0, p.z - 0.05, 0.9, 0.25, 0.3, 0.25);
    return [solid(p.x, p.z, 0.45, 0.45, 0, 1.1, { blocksVision: false })];
  },

  bench(b, p) {
    const rot = p.rot || 0, w = p.w ?? 1.8;
    localBox(b, p.x, p.z, rot, 0, 0, w, 0.06, 0.45, 0.42, C.woodLight);
    localBox(b, p.x, p.z, rot, 0, -0.2, w, 0.4, 0.06, 0.5, C.woodLight);
    for (const sx of [-1, 1]) localBox(b, p.x, p.z, rot, sx * (w / 2 - 0.15), 0, 0.08, 0.42, 0.4, 0, C.metalDark);
    return [solid(p.x, p.z, w, 0.45, rot, 0.5, { blocksVision: false })];
  },

  rug(b, p) {
    b.box(p.w, 0.02, p.d, p.color ?? C.fabricRed, p.x, 0.01, p.z);
    b.box(p.w - 0.3, 0.022, p.d - 0.3, '#c9a96e', p.x, 0.012, p.z);
    b.box(p.w - 0.45, 0.024, p.d - 0.45, p.color ?? C.fabricRed, p.x, 0.013, p.z);
    return [];
  },

  tree(b, p) {
    const s = p.s ?? 1;
    b.cyl(0.14 * s, 0.22 * s, 1.6 * s, 6, C.trunk, p.x, 0, p.z);
    b.add(cone, C.leafDark, p.x, 2.2 * s, p.z, 0.2, 1.5 * s, 1.8 * s, 1.5 * s);
    b.add(cone, C.leaf, p.x, 3.1 * s, p.z, 0.7, 1.1 * s, 1.5 * s, 1.1 * s);
    b.add(cone, '#4f8f45', p.x, 3.8 * s, p.z, 1.2, 0.7 * s, 1.1 * s, 0.7 * s);
    return [makeBox(p.x - 0.3 * s, p.z - 0.3 * s, p.x + 0.3 * s, p.z + 0.3 * s, { y1: 4, kind: 'prop' })];
  },

  bush(b, p) {
    const s = p.s ?? 1;
    b.add(dodeca, C.leafDark, p.x, 0.55 * s, p.z, 0.4, 0.8 * s, 0.6 * s, 0.75 * s);
    b.add(dodeca, C.leaf, p.x + 0.25, 0.75 * s, p.z - 0.15, 1.1, 0.5 * s, 0.45 * s, 0.5 * s);
    return [solid(p.x, p.z, 1.4 * s, 1.3 * s, 0, 1.15 * s)];
  },

  hedge(b, p) {
    const h = p.h ?? 1.2;
    b.box(p.w, h, p.d, C.leafDark, p.x, 0, p.z);
    b.box(p.w - 0.1, 0.12, p.d - 0.1, C.leaf, p.x, h, p.z);
    return [solid(p.x, p.z, p.w, p.d, 0, h)];
  },

  planter(b, p) {
    b.box(1.2, 0.5, 0.7, C.stone, p.x, 0, p.z);
    b.add(dodeca, C.leaf, p.x, 0.7, p.z, 0, 0.55, 0.35, 0.35);
    return [solid(p.x, p.z, 1.2, 0.7, 0, 0.9, { blocksVision: false })];
  },

  fountain(b, p) {
    const r = p.r ?? 1.5;
    b.cyl(r, r + 0.1, 0.35, 10, C.stoneDark, p.x, 0, p.z);
    b.cyl(r - 0.12, r - 0.12, 0.07, 10, C.water, p.x, 0.35, p.z);
    const rim = new THREE.TorusGeometry(r - 0.06, 0.12, 4, 10);
    b.add(rim, C.stone, p.x, 0.45, p.z, 0, 1, 1, 1, Math.PI / 2);
    b.cyl(0.22, 0.32, 1.1, 7, C.stone, p.x, 0.35, p.z);
    b.cyl(0.65, 0.3, 0.22, 8, C.stone, p.x, 1.4, p.z);
    b.cyl(0.5, 0.5, 0.04, 8, C.water, p.x, 1.6, p.z);
    return [makeBox(p.x - r * 0.85, p.z - r * 0.85, p.x + r * 0.85, p.z + r * 0.85, { y1: 0.7, kind: 'prop', blocksVision: false })];
  },

  lamppost(b, p) {
    b.cyl(0.06, 0.09, 2.6, 6, C.metalDark, p.x, 0, p.z);
    b.add(ico, '#ffe7a8', p.x, 2.75, p.z, 0, 0.2, 0.2, 0.2);
    return [makeBox(p.x - 0.12, p.z - 0.12, p.x + 0.12, p.z + 0.12, { y1: 3, kind: 'prop', blocksVision: false })];
  },

  van(b, p) {
    const rot = p.rot || 0;
    localBox(b, p.x, p.z, rot, 0, 0.3, 2.0, 1.9, 3.2, 0.35, '#f2efe6');
    localBox(b, p.x, p.z, rot, 0, -1.75, 2.0, 1.2, 1.2, 0.35, '#f2efe6');
    localBox(b, p.x, p.z, rot, 0, -2.05, 1.8, 0.5, 0.6, 1.3, '#3b5568');
    localBox(b, p.x, p.z, rot, 1.01, 0.4, 0.02, 0.5, 2.6, 1.2, '#d9822b');
    localBox(b, p.x, p.z, rot, -1.01, 0.4, 0.02, 0.5, 2.6, 1.2, '#d9822b');
    for (const sx of [-1, 1]) for (const sz of [-1.6, 1.1]) localBox(b, p.x, p.z, rot, sx * 0.95, sz, 0.25, 0.6, 0.6, 0.05, C.black);
    return [solid(p.x, p.z, 2.0, 4.6, rot, 2.3)];
  },

  dumpster(b, p) {
    const rot = p.rot || 0;
    localBox(b, p.x, p.z, rot, 0, 0, 1.9, 1.15, 1.05, 0.1, '#2f6b4a');
    localBox(b, p.x, p.z, rot, 0, 0, 1.95, 0.08, 1.1, 1.25, '#24563b');
    for (const sx of [-1, 1]) localBox(b, p.x, p.z, rot, sx * 0.75, 0, 0.12, 0.1, 0.12, 0, C.black);
    return [solid(p.x, p.z, 1.9, 1.05, rot, 1.3)];
  },

  chest(b, p) {
    const rot = p.rot || 0;
    localBox(b, p.x, p.z, rot, 0, 0, 1.3, 0.7, 0.75, 0, C.wood);
    localBox(b, p.x, p.z, rot, 0, 0, 1.36, 0.1, 0.8, 0.7, C.woodDark);
    localBox(b, p.x, p.z, rot, 0, 0.39, 0.16, 0.16, 0.03, 0.5, '#c9a227');
    return [solid(p.x, p.z, 1.3, 0.75, rot, 0.8, { blocksVision: false })];
  }
};
