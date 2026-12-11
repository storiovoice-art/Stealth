import * as THREE from 'three';
import { clamp } from '../world/geometry.js';

// Schräg-von-oben-Kamera, folgt der Spielfigur. Wischen dreht, Pinch zoomt.
// Wände zwischen Kamera und Figur werden durchsichtig.
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0.35;
    this.pitch = 0.95;     // rad über Horizont
    this.dist = 12.5;
    this.minDist = 7; this.maxDist = 19;
    this.target = new THREE.Vector3();
    this.smoothed = new THREE.Vector3();
    this.first = true;
  }

  forward() { return [-Math.sin(this.yaw), -Math.cos(this.yaw)]; }
  right() { return [Math.cos(this.yaw), -Math.sin(this.yaw)]; }

  update(dt, tx, tz, input) {
    if (input) {
      this.yaw -= input.camDrag * 0.006;
      this.dist = clamp(this.dist + input.pinch, this.minDist, this.maxDist);
      if (input.keys.has('arrowleft') && input.keys.has('alt')) this.yaw += dt;
    }
    this.target.set(tx, 1.0, tz);
    if (this.first) { this.smoothed.copy(this.target); this.first = false; }
    this.smoothed.lerp(this.target, 1 - Math.exp(-dt * 8));
    const h = Math.sin(this.pitch) * this.dist, flat = Math.cos(this.pitch) * this.dist;
    this.camera.position.set(
      this.smoothed.x + Math.sin(this.yaw) * flat,
      this.smoothed.y + h,
      this.smoothed.z + Math.cos(this.yaw) * flat
    );
    this.camera.lookAt(this.smoothed);
  }

  // Wände, die Sicht auf die Figur verdecken, ausblenden
  updateOcclusion(level, px, pz, dt) {
    const cx = this.camera.position.x, cz = this.camera.position.z;
    const [rx, rz] = this.right();
    const samples = [[px, pz], [px + rx * 0.6, pz + rz * 0.6], [px - rx * 0.6, pz - rz * 0.6]];
    const [fx, fz] = this.forward();
    // Punkt etwas vor der Figur (Richtung Kamera) → Wände direkt vor der Figur auch ausblenden
    samples.push([px - fx * 0.8, pz - fz * 0.8]);
    for (const f of level.fadeables) {
      const b = f.box;
      let hit = false;
      // nur Wände, die hoch genug sind, um zu verdecken
      if (b.y1 > 1.2) {
        for (const [sx, sz] of samples) {
          if (segHits(cx, cz, sx, sz, b)) { hit = true; break; }
        }
      }
      f.target = hit ? 0.18 : 1;
      if (Math.abs(f.opacity - f.target) > 0.001) {
        f.opacity += (f.target - f.opacity) * Math.min(1, dt * 9);
        if (Math.abs(f.opacity - f.target) < 0.01) f.opacity = f.target;
        for (let i = 0; i < f.materials.length; i++) {
          const m = f.materials[i];
          const o = f.base[i] * f.opacity;
          m.opacity = o;
          const tr = o < 0.999;
          if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
          m.depthWrite = !tr;
        }
      }
    }
  }
}

function segHits(x1, z1, x2, z2, b) {
  const dx = x2 - x1, dz = z2 - z1;
  let tmin = 0, tmax = 1;
  const pad = 0.05;
  if (Math.abs(dx) > 1e-9) {
    let t1 = (b.minX - pad - x1) / dx, t2 = (b.maxX + pad - x1) / dx;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
  } else if (x1 < b.minX || x1 > b.maxX) return false;
  if (Math.abs(dz) > 1e-9) {
    let t1 = (b.minZ - pad - z1) / dz, t2 = (b.maxZ + pad - z1) / dz;
    if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
  } else if (z1 < b.minZ || z1 > b.maxZ) return false;
  return tmin <= tmax && tmax > 0 && tmin < 0.999;
}
