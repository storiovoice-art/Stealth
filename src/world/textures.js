import * as THREE from 'three';
import { seeded } from './geometry.js';

// Kleine prozedurale Bodentexturen (Canvas) – alles lokal, keine Downloads.
const cache = new Map();

function make(name, size, draw) {
  if (cache.has(name)) return cache.get(name);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  draw(g, size, seeded(name.length * 977 + size));
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(name, tex);
  return tex;
}

function noise(g, s, r, base, vari, n = 1400, sz = 2) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    const v = (r() - 0.5) * vari;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(r() * s, r() * s, sz + r() * sz, sz + r() * sz);
  }
}

export const FLOORS = {
  // [Textur, Meter pro Kachel]
  grass: () => [make('grass', 128, (g, s, r) => noise(g, s, r, '#4d7a3c', 0.18, 900, 3)), 4],
  gravel: () => [make('gravel', 128, (g, s, r) => noise(g, s, r, '#a59a86', 0.25, 2200, 2)), 3],
  concrete: () => [make('concrete', 128, (g, s, r) => {
    noise(g, s, r, '#8f8e8a', 0.08, 700, 3);
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2);
  }), 3],
  tile: () => [make('tile', 128, (g, s) => {
    const n = 4, t = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? '#d9d4c7' : '#b9c3c4'; g.fillRect(x * t, y * t, t, t);
    }
    g.strokeStyle = 'rgba(60,60,60,0.35)'; g.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, s); g.stroke(); g.beginPath(); g.moveTo(0, i * t); g.lineTo(s, i * t); g.stroke(); }
  }), 2],
  wood: () => [make('wood', 128, (g, s, r) => {
    const n = 6, t = s / n;
    for (let i = 0; i < n; i++) {
      const v = 0.85 + r() * 0.2;
      g.fillStyle = `rgb(${Math.floor(160 * v)},${Math.floor(112 * v)},${Math.floor(70 * v)})`;
      g.fillRect(0, i * t, s, t);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, i * t, s, 2);
      g.fillRect(Math.floor(r() * s), i * t, 2, t);
    }
  }), 3],
  woodDark: () => [make('woodDark', 128, (g, s, r) => {
    const n = 6, t = s / n;
    for (let i = 0; i < n; i++) {
      const v = 0.85 + r() * 0.2;
      g.fillStyle = `rgb(${Math.floor(105 * v)},${Math.floor(70 * v)},${Math.floor(45 * v)})`;
      g.fillRect(i * t, 0, t, s);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(i * t, 0, 2, s);
      g.fillRect(i * t, Math.floor(r() * s), t, 2);
    }
  }), 3],
  carpet: () => [make('carpet', 64, (g, s, r) => noise(g, s, r, '#5c4a6a', 0.08, 400, 2)), 2],
  marble: () => [make('marble', 128, (g, s, r) => {
    const t = s / 2;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#ece8df' : '#3a3d44'; g.fillRect(x * t, y * t, t, t);
    }
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(128,128,128,${0.1 + r() * 0.15})`; g.lineWidth = 1;
      g.beginPath(); g.moveTo(r() * s, r() * s); g.lineTo(r() * s, r() * s); g.stroke();
    }
  }), 2]
};

export function floorMaterial(kind, w, d) {
  const f = FLOORS[kind] ?? FLOORS.concrete;
  const [tex, m] = f();
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(w / m, d / m);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0 });
}
