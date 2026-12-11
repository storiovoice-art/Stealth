import * as THREE from 'three';
import { makeBox, pointInRect, seeded } from './geometry.js';
import { NavGrid } from './NavGrid.js';
import { StaticBatch } from './StaticBatch.js';
import { PROPS } from './props.js';
import { floorMaterial } from './textures.js';

const WALL_T = 0.25;
const WALL_COLOR = '#e4d9c6';
const WALL_TOP = '#5b4a3e';
const FENCE_COLOR = '#a8a196';

// Baut eine Karte aus Daten (siehe data/maps/*) und stellt Kollision, Sicht, Zonen und Navigation bereit.
export class Level {
  constructor(def, scene) {
    this.def = def;
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'level';
    scene.add(this.group);
    this.boxes = [];        // alle Kollisions-/Sichtboxen
    this.fadeables = [];    // { box, materials[], baseOpacity[], opacity }
    this.windows = [];      // Kletterstellen
    this.wallH = def.wallHeight ?? 3;

    this.vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0.05 });
    this.buildGround();
    this.buildFloors();
    for (const w of def.walls) this.buildWall(w);
    if (def.perimeter) this.buildPerimeter(def.perimeter);
    this.buildProps();

    this.nav = new NavGrid(def.size.w, def.size.h, 0.5);
    this.nav.build(this.boxes, 0.3);
  }

  buildGround() {
    const { w, h } = this.def.size;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w + 80, h + 80), floorMaterial('grass', w + 80, h + 80));
    g.rotation.x = -Math.PI / 2;
    g.position.set(w / 2, -0.02, h / 2);
    g.receiveShadow = true;
    this.group.add(g);
    // Low-Poly-Bäume außerhalb der Mauer als Kulisse
    const b = new StaticBatch();
    const r = seeded(42);
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.max(w, h) * 0.62 + r() * 18;
      const x = w / 2 + Math.sin(a) * rad * (w / Math.max(w, h)) * 1.15, z = h / 2 + Math.cos(a) * rad;
      if (x > -2 && x < w + 2 && z > -2 && z < h + 2) continue;
      PROPS.tree(b, { x, z, s: 0.9 + r() * 0.8 });
    }
    const m = b.build(this.vertexMat);
    if (m) { m.receiveShadow = false; this.group.add(m); }
  }

  buildFloors() {
    for (const room of this.def.rooms) {
      if (room.floor === 'grass') continue;
      const [x0, z0, x1, z1] = room.rect;
      const w = x1 - x0, d = z1 - z0;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), floorMaterial(room.floor, w, d));
      mesh.position.set(x0 + w / 2, room.outdoor ? -0.045 : -0.04, z0 + d / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  addWallPiece(minX, minZ, maxX, maxZ, y0, y1, opts = {}) {
    const w = maxX - minX, d = maxZ - minZ, h = y1 - y0;
    if (w <= 0.001 || d <= 0.001 || h <= 0.001) return null;
    const side = new THREE.MeshStandardMaterial({ color: opts.color ?? WALL_COLOR, roughness: 0.95, flatShading: true });
    const top = new THREE.MeshStandardMaterial({ color: opts.top ?? WALL_TOP, roughness: 0.9 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]);
    mesh.position.set(minX + w / 2, y0 + h / 2, minZ + d / 2);
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.group.add(mesh);
    const box = makeBox(minX, minZ, maxX, maxZ, { y0, y1, kind: opts.kind ?? 'wall', blocksMove: opts.blocksMove ?? true, blocksVision: opts.blocksVision ?? true });
    if (opts.collide !== false) this.boxes.push(box);
    this.fadeables.push({ box, mesh, materials: [side, top], base: [1, 1], opacity: 1, target: 1 });
    return box;
  }

  buildWall([x1, z1, x2, z2, opts = {}]) {
    const H = this.wallH, t = WALL_T;
    const horizontal = Math.abs(z2 - z1) < 1e-6;
    const a0 = horizontal ? Math.min(x1, x2) : Math.min(z1, z2);
    const a1 = horizontal ? Math.max(x1, x2) : Math.max(z1, z2);
    const c = horizontal ? z1 : x1;
    const gaps = (opts.gaps ?? []).slice().sort((p, q) => p[0] - q[0]);
    const seg = (s0, s1, y0, y1, o = {}) => horizontal
      ? this.addWallPiece(s0, c - t / 2, s1, c + t / 2, y0, y1, o)
      : this.addWallPiece(c - t / 2, s0, c + t / 2, s1, y0, y1, o);
    let cur = a0 - t / 2;
    for (const [g0, g1, kind] of gaps) {
      seg(cur, g0, 0, H);
      if (kind === 'window') {
        seg(g0, g1, 0, 0.9, { blocksVision: false, kind: 'sill' });
        seg(g0, g1, 2.2, H, { collide: false });
        // Glas
        const glassMat = new THREE.MeshStandardMaterial({ color: '#9ec9e6', transparent: true, opacity: 0.25, roughness: 0.1, depthWrite: false });
        const gw = g1 - g0;
        const glass = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? gw : 0.04, 1.3, horizontal ? 0.04 : gw), glassMat);
        glass.position.set(horizontal ? g0 + gw / 2 : c, 1.55, horizontal ? c : g0 + gw / 2);
        this.group.add(glass);
        const box = makeBox(horizontal ? g0 : c - t / 2, horizontal ? c - t / 2 : g0, horizontal ? g1 : c + t / 2, horizontal ? c + t / 2 : g1, { y1: H, kind: 'window', blocksVision: false });
        this.boxes.push(box);
        this.fadeables.push({ box, mesh: glass, materials: [glassMat], base: [0.25], opacity: 1, target: 1 });
        const mid = (g0 + g1) / 2, off = 0.75;
        this.windows.push({
          id: `fenster_${this.windows.length}`,
          a: horizontal ? [mid, c - off] : [c - off, mid],
          b: horizontal ? [mid, c + off] : [c + off, mid],
          center: horizontal ? [mid, c] : [c, mid]
        });
      } else {
        // Türsturz
        seg(g0, g1, 2.35, H, { collide: false });
      }
      cur = g1;
    }
    seg(cur, a1 + t / 2, 0, H);
  }

  buildPerimeter({ height, gate }) {
    const { w, h } = this.def.size;
    const t = 0.4, o = { color: FENCE_COLOR, top: '#7b756b', kind: 'fence' };
    this.addWallPiece(0, 0, w, t, 0, height, o);
    this.addWallPiece(0, 0, t, h, 0, height, o);
    this.addWallPiece(w - t, 0, w, h, 0, height, o);
    this.addWallPiece(0, h - t, gate[0], h, 0, height, o);
    this.addWallPiece(gate[1], h - t, w, h, 0, height, o);
    // Tor (Gitterstäbe: blockiert Bewegung, nicht die Sicht)
    const b = new StaticBatch();
    for (let x = gate[0] + 0.15; x < gate[1]; x += 0.25) b.box(0.05, 2.1, 0.05, '#2b2f36', x, 0, h - t / 2);
    b.box(gate[1] - gate[0], 0.08, 0.08, '#2b2f36', (gate[0] + gate[1]) / 2, 1.9, h - t / 2);
    b.box(gate[1] - gate[0], 0.08, 0.08, '#2b2f36', (gate[0] + gate[1]) / 2, 0.3, h - t / 2);
    for (const gx of gate) b.box(0.5, 2.6, 0.5, '#8d877c', gx, 0, h - t / 2);
    this.group.add(b.build(this.vertexMat));
    this.boxes.push(makeBox(gate[0], h - t, gate[1], h, { y1: 2.2, kind: 'gate', blocksVision: false }));
  }

  buildProps() {
    const batch = new StaticBatch();
    const all = [...this.def.props];
    for (const c of this.def.containers ?? []) all.push({ ...c, type: c.type });
    for (const p of all) {
      const fn = PROPS[p.type];
      if (!fn) { console.warn('Unbekannter Prop-Typ', p.type); continue; }
      const cols = fn(batch, p, this) ?? [];
      for (const c of cols) this.boxes.push(c);
    }
    const mesh = batch.build(this.vertexMat);
    if (mesh) this.group.add(mesh);
  }

  roomAt(x, z) {
    for (const r of this.def.rooms) if (pointInRect(x, z, r.rect)) return r;
    return null;
  }

  zoneAt(x, z) { return this.roomAt(x, z)?.zone ?? 'public'; }

  // Sichtlinie: true wenn frei. targetH = Höhe des Ziels (geduckt kleiner)
  lineOfSight(x1, z1, x2, z2, targetH = 1.6, ignore = null) {
    const bx = this.boxes;
    for (let i = 0; i < bx.length; i++) {
      const b = bx[i];
      if (!b.blocksVision || b === ignore) continue;
      if (b.y1 < targetH * 0.92) continue;
      const t = bxSeg(x1, z1, x2, z2, b);
      if (t >= 0 && t < 0.999) return false;
    }
    return true;
  }

  // Strahl auf Bodenebene bis zur ersten Sichtblockade (für Sichtkegel)
  rayLength(x, z, dx, dz, maxLen, minH = 1.8) {
    let best = maxLen;
    const ex = x + dx * maxLen, ez = z + dz * maxLen;
    for (const b of this.boxes) {
      if (!b.blocksVision || b.y1 < minH) continue;
      const t = bxSeg(x, z, ex, ez, b);
      if (t >= 0 && t * maxLen < best) best = t * maxLen;
    }
    return best;
  }

  // Anzahl Wände zwischen zwei Punkten (für Gehör)
  wallsBetween(x1, z1, x2, z2) {
    let n = 0;
    for (const b of this.boxes) {
      if (b.kind !== 'wall' && b.kind !== 'window') continue;
      const t = bxSeg(x1, z1, x2, z2, b);
      if (t > 0 && t < 1) n++;
    }
    return n;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map?.dispose(); m.dispose(); });
    });
  }
}

function bxSeg(x1, z1, x2, z2, b) {
  const dx = x2 - x1, dz = z2 - z1;
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-9) { if (x1 < b.minX || x1 > b.maxX) return -1; }
  else {
    let t1 = (b.minX - x1) / dx, t2 = (b.maxX - x1) / dx;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(dz) < 1e-9) { if (z1 < b.minZ || z1 > b.maxZ) return -1; }
  else {
    let t1 = (b.minZ - z1) / dz, t2 = (b.maxZ - z1) / dz;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  return tmin;
}
