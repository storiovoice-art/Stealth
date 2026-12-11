import * as THREE from 'three';

// Prozedurale Low-Poly-Figur mit Gelenk-Hierarchie und prozeduralen Animationen.
// Austauschbar: Später kann hier ein GLTF-Modell (z. B. CC0 von Quaternius) mit gleicher Schnittstelle stehen.
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export class CharacterModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.pose = new THREE.Group();     // für Liegen/Fallen
    this.root.add(this.pose);
    this.mats = {};
    this.meshes = [];
    this.phase = Math.random() * 10;
    this.t = Math.random() * 10;
    this.crouchBlend = 0;
    this.lie = 0;          // 0 stehend, 1 liegend
    this.action = null;    // { type, t, dur }
    this.headYaw = 0;
    this.build(look);
  }

  mat(key, color) {
    if (!this.mats[key]) this.mats[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true });
    else this.mats[key].color.set(color);
    return this.mats[key];
  }

  part(parent, geo, matKey, x, y, z) {
    const m = new THREE.Mesh(geo, this.mats[matKey]);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = false;
    parent.add(m);
    this.meshes.push(m);
    return m;
  }

  build(look) {
    this.look = look;
    const L = look;
    this.mat('skin', L.skin); this.mat('shirt', L.shirt); this.mat('pants', L.pants);
    this.mat('shoes', L.shoes); this.mat('hair', L.hair); this.mat('hat', L.hatColor ?? L.hair);
    this.mat('vest', L.vest ?? L.shirt); this.mat('accent', L.accent ?? L.shirt); this.mat('eye', '#16181c');

    const hips = this.hips = new THREE.Group();
    hips.position.y = 0.95;
    this.pose.add(hips);
    this.part(hips, box(0.34, 0.18, 0.2), 'pants', 0, 0, 0);

    const spine = this.spine = new THREE.Group();
    spine.position.y = 0.07;
    hips.add(spine);
    this.part(spine, box(0.4, 0.5, 0.23), 'shirt', 0, 0.27, 0);
    this.vest = this.part(spine, box(0.42, 0.3, 0.25), 'vest', 0, 0.32, 0);
    this.badge = this.part(spine, box(0.07, 0.07, 0.02), 'accent', 0.1, 0.4, 0.13);
    this.part(spine, new THREE.CylinderGeometry(0.06, 0.07, 0.1, 6), 'skin', 0, 0.55, 0);

    const head = this.head = new THREE.Group();
    head.position.y = 0.6;
    spine.add(head);
    this.part(head, box(0.24, 0.27, 0.25), 'skin', 0, 0.13, 0);
    this.part(head, box(0.26, 0.09, 0.27), 'hair', 0, 0.255, -0.01);
    this.part(head, box(0.26, 0.16, 0.06), 'hair', 0, 0.17, -0.11);
    this.part(head, box(0.04, 0.035, 0.01), 'eye', -0.055, 0.15, 0.126);
    this.part(head, box(0.04, 0.035, 0.01), 'eye', 0.055, 0.15, 0.126);
    this.part(head, box(0.05, 0.06, 0.04), 'skin', 0, 0.1, 0.13);
    this.hatGroup = new THREE.Group();
    head.add(this.hatGroup);
    this.buildHat(L.hat);

    this.arms = [];
    for (const side of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(side * 0.255, 0.47, 0);
      spine.add(sh);
      this.part(sh, box(0.11, 0.3, 0.12), 'shirt', 0, -0.13, 0);
      const el = new THREE.Group();
      el.position.y = -0.28;
      sh.add(el);
      this.part(el, box(0.1, 0.26, 0.11), 'shirt', 0, -0.12, 0);
      this.part(el, box(0.09, 0.1, 0.1), 'skin', 0, -0.29, 0.01);
      sh.rotation.z = side * 0.08;
      this.arms.push({ sh, el, side });
    }

    this.legs = [];
    for (const side of [-1, 1]) {
      const hp = new THREE.Group();
      hp.position.set(side * 0.1, -0.05, 0);
      hips.add(hp);
      this.part(hp, box(0.15, 0.44, 0.16), 'pants', 0, -0.21, 0);
      const kn = new THREE.Group();
      kn.position.y = -0.43;
      hp.add(kn);
      this.part(kn, box(0.13, 0.42, 0.14), 'pants', 0, -0.2, 0);
      this.part(kn, box(0.14, 0.08, 0.26), 'shoes', 0, -0.43, 0.05);
      this.legs.push({ hp, kn, side });
    }
    this.applyLook(L);
  }

  buildHat(type) {
    for (const c of [...this.hatGroup.children]) this.hatGroup.remove(c);
    if (type === 'cap') {
      this.part(this.hatGroup, new THREE.CylinderGeometry(0.14, 0.145, 0.09, 8), 'hat', 0, 0.3, 0);
      this.part(this.hatGroup, box(0.24, 0.025, 0.13), 'hat', 0, 0.265, 0.15);
    } else if (type === 'beret') {
      const m = this.part(this.hatGroup, new THREE.CylinderGeometry(0.16, 0.15, 0.07, 8), 'hat', 0.02, 0.3, 0);
      m.rotation.z = -0.15;
    }
  }

  applyLook(L) {
    this.look = L;
    this.mat('skin', L.skin); this.mat('shirt', L.shirt); this.mat('pants', L.pants);
    this.mat('shoes', L.shoes); this.mat('hair', L.hair); this.mat('hat', L.hatColor ?? L.hair);
    this.mat('vest', L.vest ?? L.shirt); this.mat('accent', L.accent ?? L.shirt);
    this.vest.visible = !!L.vest;
    this.badge.visible = !!L.vest;
    this.buildHat(L.hat);
  }

  play(type, dur) { this.action = { type, t: 0, dur }; }

  // state: { speed, run, crouch, mode: 'normal'|'down'|'carry'|'carried'|'climb', look }
  update(dt, s) {
    this.t += dt;
    const target = s.crouch ? 1 : 0;
    this.crouchBlend += (target - this.crouchBlend) * Math.min(1, dt * 10);
    const cb = this.crouchBlend;
    const lieT = s.mode === 'down' ? 1 : 0;
    this.lie += (lieT - this.lie) * Math.min(1, dt * (lieT ? 4 : 8));

    const sp = s.speed;
    const moving = sp > 0.15 && this.lie < 0.5;
    const freq = s.run ? 9.5 : cb > 0.5 ? 6.5 : 7;
    if (moving) this.phase += dt * freq * Math.min(1.3, 0.55 + sp * 0.22);
    const amp = moving ? Math.min(1, sp / 2.4) * (s.run ? 0.9 : cb > 0.5 ? 0.45 : 0.6) : 0;
    const ph = this.phase;

    // Grundhaltung
    let hipY = 0.95 - cb * 0.33 + (moving ? Math.abs(Math.sin(ph)) * 0.04 * (s.run ? 1.5 : 1) : Math.sin(this.t * 2) * 0.004);
    let spineX = cb * 0.38 + (s.run ? 0.15 : 0);
    let legs = [0, 0], knees = [0, 0], shoulders = [0, 0], elbows = [-0.15, -0.15];
    for (let i = 0; i < 2; i++) {
      const p = ph + (i ? Math.PI : 0);
      legs[i] = -cb * 0.95 + Math.sin(p) * amp;
      knees[i] = cb * 1.55 + Math.max(0, Math.sin(p + 1.4)) * amp * 1.3;
      shoulders[i] = -Math.sin(p) * amp * 0.9 + cb * -0.2;
      elbows[i] = -0.25 - (moving ? amp * 0.6 : 0) - cb * 0.4;
    }
    if (!moving) shoulders = shoulders.map((v) => v + Math.sin(this.t * 1.8) * 0.02);

    if (s.mode === 'carry') {
      // rechter Arm hält die Beine des Getragenen
      shoulders[1] = -1.35; elbows[1] = -1.2;
    }
    // Aktionen überschreiben Teile der Haltung
    const a = this.action;
    if (a) {
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      if (a.type === 'throw') {
        const sw = k < 0.4 ? -2.9 * (k / 0.4) : -2.9 + (k - 0.4) / 0.6 * 2.4;
        shoulders[1] = sw; elbows[1] = -0.4;
      } else if (a.type === 'takedown') {
        shoulders = [-1.5, -1.5]; elbows = [-0.9, -0.9]; spineX += 0.25;
      } else if (a.type === 'pickup' || a.type === 'search') {
        spineX += Math.sin(k * Math.PI) * 0.9; hipY -= Math.sin(k * Math.PI) * 0.25;
        shoulders = shoulders.map((v) => v - Math.sin(k * Math.PI) * 0.8);
        knees = knees.map((v) => v + Math.sin(k * Math.PI) * 0.6);
        legs = legs.map((v) => v - Math.sin(k * Math.PI) * 0.4);
      } else if (a.type === 'change') {
        shoulders = [-1.2 - Math.sin(a.t * 12) * 0.5, -1.2 + Math.sin(a.t * 12) * 0.5]; elbows = [-1.5, -1.5];
      } else if (a.type === 'alert') {
        shoulders[1] = -2.0; elbows[1] = -0.2;
      }
      if (k >= 1) this.action = null;
    }

    // Liegen
    if (this.lie > 0.01) {
      const l = this.lie;
      hipY = hipY * (1 - l) + 0.14 * l;
      spineX *= 1 - l;
      legs = legs.map((v) => v * (1 - l));
      knees = knees.map((v) => v * (1 - l) + 0.15 * l);
      shoulders = shoulders.map((v, i) => v * (1 - l) - 0.3 * l);
      elbows = elbows.map((v) => v * (1 - l) - 0.3 * l);
      this.pose.rotation.x = -Math.PI / 2 * l;
      this.pose.position.y = 0.14 * l;
      this.pose.position.z = 0.15 * l;
    } else {
      this.pose.rotation.x = 0; this.pose.position.z = 0; this.pose.position.y = 0;
    }
    // Über der Schulter getragen: Bauch nach unten, Oberkörper hängt hinten herab, Beine vorne
    const carried = s.mode === 'carried';
    if (carried) {
      this.lie = 0;
      hipY = 0; spineX = 1.35;
      legs = [-1.25, -1.15]; knees = [0.35, 0.45];
      shoulders = [0.25, 0.1]; elbows = [-0.2, -0.3];
      this.pose.rotation.x = Math.PI / 2;
      this.pose.position.set(0, 0, 0);
    }

    this.hips.position.y = hipY;
    this.spine.rotation.x = spineX;
    for (let i = 0; i < 2; i++) {
      this.legs[i].hp.rotation.x = legs[i];
      this.legs[i].kn.rotation.x = knees[i];
      this.arms[i].sh.rotation.x = shoulders[i];
      this.arms[i].el.rotation.x = elbows[i];
    }
    // Arme beim Liegen etwas abspreizen
    this.arms[0].sh.rotation.z = -0.08 - this.lie * 0.22;
    this.arms[1].sh.rotation.z = 0.08 + this.lie * 0.22;
    const hy = s.look ?? 0;
    this.headYaw += (hy - this.headYaw) * Math.min(1, dt * 6);
    this.head.rotation.y = this.headYaw * (1 - this.lie) + this.lie * 0.7;
    this.head.rotation.x = -cb * 0.25 * (1 - this.lie);
  }

  setVisible(v) { this.root.visible = v; }

  dispose() {
    for (const m of this.meshes) m.geometry.dispose();
    for (const k in this.mats) this.mats[k].dispose();
  }
}
