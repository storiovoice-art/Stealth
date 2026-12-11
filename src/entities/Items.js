import * as THREE from 'three';
import { dist } from '../world/geometry.js';
import { sfx } from '../core/Audio.js';

// Gegenstandstypen. Neue Typen hier ergänzen (Modell + Eigenschaften).
export const ITEM_TYPES = {
  bottle: { name: 'Flasche', icon: '🍾', throwable: true, noise: 10, build: buildBottle },
  document: { name: 'Dokument', icon: '📄', throwable: false, key: true, build: buildDocument }
};

function buildBottle() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#2f7a4a', roughness: 0.25, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.2, 7), mat);
  body.position.y = 0.1;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.05, 0.1, 7), mat);
  neck.position.y = 0.25;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.067, 0.08, 7), new THREE.MeshStandardMaterial({ color: '#e8dcc0', flatShading: true }));
  label.position.y = 0.1;
  g.add(body, neck, label);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function buildDocument() {
  const g = new THREE.Group();
  const folder = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.26), new THREE.MeshStandardMaterial({ color: '#b8322f', roughness: 0.7 }));
  folder.position.y = 0.013;
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.01, 0.22), new THREE.MeshStandardMaterial({ color: '#f4efe2' }));
  paper.position.y = 0.03;
  g.add(folder, paper);
  folder.castShadow = true;
  return g;
}

export class WorldItem {
  constructor(game, def) {
    this.game = game;
    this.id = def.id;
    this.type = def.type;
    const t = ITEM_TYPES[def.type];
    this.name = def.name ?? t.name;
    this.icon = t.icon;
    this.throwable = !!t.throwable;
    this.key = !!t.key;
    this.x = def.x; this.z = def.z; this.y = def.y ?? 0;
    this.mesh = t.build();
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = Math.random() * Math.PI;
    game.scene.add(this.mesh);
    // Schimmer-Markierung, damit Gegenstände auffindbar sind
    this.glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.85 }));
    game.scene.add(this.glint);
    this.taken = false;
    this.t = Math.random() * 6;
  }

  update(dt) {
    if (this.taken) return;
    this.t += dt;
    this.glint.position.set(this.x, this.y + 0.55 + Math.sin(this.t * 3) * 0.06, this.z);
    this.glint.rotation.y += dt * 2;
  }

  take() {
    this.taken = true;
    this.game.scene.remove(this.mesh, this.glint);
  }

  dropAt(x, z) {
    this.taken = false;
    this.x = x; this.z = z; this.y = 0;
    this.mesh.position.set(x, 0, z);
    this.game.scene.add(this.mesh, this.glint);
  }
}

// Geworfene Flasche
export class Projectile {
  constructor(game, item, x, y, z, vx, vy, vz) {
    this.game = game;
    this.item = item;
    this.p = new THREE.Vector3(x, y, z);
    this.v = new THREE.Vector3(vx, vy, vz);
    this.mesh = item.mesh;
    this.mesh.position.copy(this.p);
    game.scene.add(this.mesh);
    this.dead = false;
    this.age = 0;
  }

  update(dt) {
    if (this.dead) return;
    this.age += dt;
    const g = this.game;
    const steps = 3;
    for (let s = 0; s < steps; s++) {
      const h = dt / steps;
      const prev = this.p.clone();
      this.v.y -= 9.81 * h;
      this.p.addScaledVector(this.v, h);
      // Treffer an Kopf/Körper einer Figur → bewusstlos
      for (const n of g.npcs) {
        if (n.down) continue;
        if (dist(this.p.x, this.p.z, n.x, n.z) < 0.38 && this.p.y > 0.9 && this.p.y < 1.9 && this.age > 0.05) {
          g.onBottleHit(n, this);
          this.shatter(prev, false);
          return;
        }
      }
      if (this.p.y <= 0.03) { this.shatter(this.p, true); return; }
      for (const b of g.level.boxes) {
        if (this.p.x > b.minX && this.p.x < b.maxX && this.p.z > b.minZ && this.p.z < b.maxZ && this.p.y < b.y1 && this.p.y > b.y0) {
          this.shatter(prev, true);
          return;
        }
      }
    }
    this.mesh.position.copy(this.p);
    this.mesh.rotation.x += dt * 12;
  }

  shatter(at, noise) {
    this.dead = true;
    const g = this.game;
    g.scene.remove(this.mesh);
    g.spawnShards(at.x, Math.max(0.05, at.y), at.z);
    sfx.play('glass');
    if (noise) g.emitNoise({ x: at.x, z: at.z, radius: ITEM_TYPES[this.item.type].noise ?? 8, type: 'glass', source: this });
  }
}

// Vorhersage der Flugbahn (für die Zielhilfe)
export function throwVelocity(heading, distance) {
  const angle = 0.62;
  const v = Math.sqrt((distance * 9.81) / Math.sin(2 * angle)) * 0.93;
  const hv = Math.cos(angle) * v;
  return [Math.sin(heading) * hv, Math.sin(angle) * v, Math.cos(heading) * hv];
}

export function predictLanding(level, x, y, z, vx, vy, vz) {
  const pts = [];
  let px = x, py = y, pz = z;
  const dt = 1 / 30;
  for (let i = 0; i < 120; i++) {
    pts.push([px, py, pz]);
    vy -= 9.81 * dt;
    const nx = px + vx * dt, ny = py + vy * dt, nz = pz + vz * dt;
    if (ny <= 0.03) { pts.push([nx, 0.03, nz]); return { pts, x: nx, z: nz }; }
    for (const b of level.boxes) {
      if (nx > b.minX && nx < b.maxX && nz > b.minZ && nz < b.maxZ && ny < b.y1 && ny > b.y0) {
        return { pts, x: px, z: pz };
      }
    }
    px = nx; py = ny; pz = nz;
  }
  return { pts, x: px, z: pz };
}
