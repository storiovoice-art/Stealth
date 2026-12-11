import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Sammelt viele kleine Low-Poly-Teile mit Vertexfarben und verschmilzt sie zu einem Mesh.
// Spart Draw-Calls – wichtig für flüssige Bildrate auf dem Handy.
const tmpMat = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();

export class StaticBatch {
  constructor() { this.parts = []; }

  add(geo, color, x = 0, y = 0, z = 0, rotY = 0, sx = 1, sy = 1, sz = 1, rotX = 0, rotZ = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    tmpE.set(rotX, rotY, rotZ);
    tmpQ.setFromEuler(tmpE);
    tmpS.set(sx, sy, sz); tmpP.set(x, y, z);
    tmpMat.compose(tmpP, tmpQ, tmpS);
    g.applyMatrix4(tmpMat);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
    this.parts.push(g);
    return g;
  }

  // Box mit Unterkante auf y (praktisch für Möbel)
  box(w, h, d, color, x, y, z, rotY = 0) {
    return this.add(UNIT_BOX, color, x, y + h / 2, z, rotY, w, h, d);
  }

  cyl(rTop, rBot, h, seg, color, x, y, z, rotY = 0) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1);
    return this.add(g, color, x, y + h / 2, z, rotY);
  }

  build(material) {
    if (!this.parts.length) return null;
    const merged = mergeGeometries(this.parts, false);
    merged.computeVertexNormals();
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.parts.length = 0;
    return mesh;
  }
}

export const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

// Lokale Box relativ zu einem gedrehten Objekt hinzufügen
export function localBox(batch, ox, oz, rot, lx, lz, w, h, d, y, color) {
  const c = Math.cos(rot), s = Math.sin(rot);
  // Drehung um y: lokales (lx,lz) -> Welt
  const wx = ox + lx * c + lz * s;
  const wz = oz - lx * s + lz * c;
  batch.box(w, h, d, color, wx, y, wz, rot);
}
