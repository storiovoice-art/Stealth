import * as THREE from 'three';
import { Level } from '../world/Level.js';
import { Player } from '../entities/Player.js';
import { NPC } from '../entities/NPC.js';
import { WorldItem, Projectile, throwVelocity, predictLanding } from '../entities/Items.js';
import { OUTFITS, ZONES, outfitAllows } from '../data/outfits.js';
import { MAPS } from '../data/registry.js';
import { dist, headingTo, angleDiff } from '../world/geometry.js';
import { CameraRig } from '../core/CameraRig.js';
import { sfx } from '../core/Audio.js';

export const ALERT_NAMES = ['Ruhig', 'Misstrauisch', 'Suche', 'Alarm'];
const REACH = 1.45;

// Eine laufende Mission: verbindet Karte, Figuren, KI, Gegenstände, Ziele und HUD.
export class Game {
  constructor(engine, mission, callbacks) {
    this.engine = engine;
    this.scene = engine.scene;
    this.mission = mission;
    this.cb = callbacks;
    this.mapDef = MAPS[mission.map];
    this.level = new Level(this.mapDef, this.scene);
    engine.applyAmbience(this.mapDef);
    this.rig = new CameraRig(engine.camera);
    this.showCones = true;
    this.playerHidden = false;
    this.time = 0;
    this.over = false;
    this.alert = 0;
    this.stats = { spotted: 0, bodiesFound: 0, kills: 0, kos: 0, disguises: 0, distractions: 0, climbs: 0 };
    this.flags = new Set();
    this.objectives = mission.objectives.map((o) => ({ ...o, done: false }));
    this.dynamic = new THREE.Group();
    this.scene.add(this.dynamic);

    this.player = new Player(this, this.mapDef.playerStart, mission.start.outfit);
    this.npcs = (this.mapDef.npcs ?? []).map((d) => new NPC(this, d));
    this.items = (this.mapDef.items ?? []).map((d) => new WorldItem(this, d));
    this.containers = (this.mapDef.containers ?? []).map((c) => ({ ...c, bodies: [] }));
    this.wardrobes = (this.mapDef.wardrobes ?? []).map((w) => ({ ...w, fixed: true }));
    this.exits = this.mapDef.exits ?? [];
    this.windows = this.level.windows;
    this.projectiles = [];
    this.shards = [];
    this.wardrobeMarkers();
    this.buildAimHelpers();
    this.buildHighlight();
    this.interaction = { primary: null, secondary: null };
    this.lastZone = null;
  }

  // ---------- Hilfsobjekte ----------
  buildAimHelpers() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(130 * 3), 3));
    this.aimLine = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffe27a', size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
    this.aimLine.frustumCulled = false;
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 20), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimLine.visible = this.aimRing.visible = false;
    this.dynamic.add(this.aimLine, this.aimRing);
  }

  buildHighlight() {
    this.hl = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 24), new THREE.MeshBasicMaterial({ color: '#5fd3ff', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    this.hl.rotation.x = -Math.PI / 2;
    this.hl.visible = false;
    this.dynamic.add(this.hl);
  }

  wardrobeMarkers() {
    for (const w of this.wardrobes) this.addWardrobeVisual(w);
  }

  addWardrobeVisual(w) {
    if (w.mesh) this.dynamic.remove(w.mesh);
    if (w.fixed) {
      // Spind mit farbiger Markierung des Inhalts
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.95, 0.5), new THREE.MeshStandardMaterial({ color: '#4d6b80', flatShading: true }));
      body.position.y = 0.975; body.castShadow = true;
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: OUTFITS[w.outfit].look.shirt, emissive: OUTFITS[w.outfit].look.shirt, emissiveIntensity: 0.3 }));
      tag.position.set(0, 1.5, 0.26);
      g.add(body, tag);
      g.position.set(w.x, 0, w.z); g.rotation.y = w.rot ?? 0;
      w.mesh = g;
      if (!w.collider) {
        w.collider = { minX: w.x - 0.3, maxX: w.x + 0.3, minZ: w.z - 0.25, maxZ: w.z + 0.25, y0: 0, y1: 1.95, blocksMove: true, blocksVision: true, kind: 'prop' };
        this.level.boxes.push(w.collider);
      }
    } else {
      // Kleiderhaufen
      const look = OUTFITS[w.outfit].look;
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.4), new THREE.MeshStandardMaterial({ color: look.shirt, flatShading: true }));
      a.position.y = 0.06; a.rotation.y = 0.4;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: look.pants, flatShading: true }));
      b.position.set(0.1, 0.15, 0.05); b.rotation.y = -0.3;
      g.add(a, b);
      a.castShadow = true;
      g.position.set(w.x, 0, w.z);
      w.mesh = g;
    }
    this.dynamic.add(w.mesh);
  }

  spawnShards(x, y, z) {
    const mat = new THREE.MeshStandardMaterial({ color: '#3f9a5f', roughness: 0.2, transparent: true, flatShading: true });
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.035 + Math.random() * 0.03, 0), mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2.2;
      this.dynamic.add(m);
      this.shards.push({ m, v: new THREE.Vector3(Math.sin(a) * s, 1.5 + Math.random() * 2, Math.cos(a) * s), t: 0 });
    }
  }

  // ---------- Ereignisse ----------
  emitNoise(n) {
    for (const npc of this.npcs) {
      if (npc.down || npc === n.source) continue;
      const d = dist(npc.x, npc.z, n.x, n.z);
      if (d > n.radius) continue;
      const walls = this.level.wallsBetween(npc.x, npc.z, n.x, n.z);
      const eff = n.radius * Math.pow(0.6, walls);
      if (d <= eff) {
        const before = npc.state;
        npc.hear(n);
        if (n.type === 'glass' && npc.state === 'investigate' && before !== 'investigate') {
          this.stats.distractions++;
          this.flags.add('ablenkung');
        }
      }
    }
  }

  onNpcState(npc, s) {
    if (s === 'alarm') this.hud?.toast(`${npc.name} hat dich entdeckt!`, 'danger');
  }

  onBodyFound(body, finder) {
    this.stats.bodiesFound++;
    this.hud?.toast(`${finder.name} hat einen Körper gefunden!`, 'warn');
  }

  onCaught(npc) {
    if (this.over) return;
    this.over = true;
    sfx.play('fail');
    this.cb.onFail?.({ reason: `${npc.name} hat dich gestellt.`, game: this });
  }

  onBottleHit(npc, proj) {
    this.knockOut(npc, 'ko', false);
    this.hud?.toast(`${npc.name} wurde von der Flasche getroffen`, 'info');
    this.emitNoise({ x: npc.x, z: npc.z, radius: 4, type: 'thud', source: npc });
  }

  knockOut(npc, type, fromPlayer = true) {
    if (this.player.carrying === npc) return;
    npc.knockOut(type);
    if (type === 'dead') this.stats.kills++; else this.stats.kos++;
  }

  // ---------- Interaktionen ----------
  computeInteractions() {
    const p = this.player;
    const out = { primary: null, secondary: null, target: null };
    if (p.busy > 0 || p.busyMove || this.over) return out;
    const cands = [];
    const push = (d, pos, primary, secondary = null) => cands.push({ d, pos, primary, secondary });

    if (p.carrying) {
      let best = null, bd = 1.9;
      for (const c of this.containers) {
        const d = dist(p.x, p.z, c.x, c.z);
        if (d < bd && c.bodies.length < c.capacity) { best = c; bd = d; }
      }
      if (best) push(0, [best.x, best.z], { label: `Verstecken: ${best.name}`, run: () => this.hideBody(best) }, { label: 'Ablegen', run: () => this.dropBody() });
      else push(0, null, { label: 'Ablegen', run: () => this.dropBody() });
    } else {
      for (const n of this.npcs) {
        const d = dist(p.x, p.z, n.x, n.z);
        if (n.down) {
          if (n.carried || n.hidden || d > REACH) continue;
          const sec = !n.outfitTaken && OUTFITS[n.outfit].takeable !== false && n.outfit !== p.outfit
            ? { label: `Verkleiden: ${OUTFITS[n.outfit].name}`, run: () => this.takeOutfitFromBody(n) } : null;
          push(d - 0.35, [n.x, n.z], { label: 'Körper tragen', run: () => this.pickUpBody(n) }, sec);
        } else if (d < REACH && n.state !== 'alarm') {
          push(d - 0.2, [n.x, n.z], { label: 'Betäuben', kind: 'takedown', run: () => this.takedown(n, 'ko') }, { label: 'Ausschalten', kind: 'lethal', run: () => this.takedown(n, 'dead') });
        }
      }
      for (const it of this.items) {
        if (it.taken) continue;
        const d = dist(p.x, p.z, it.x, it.z);
        if (d < 1.3) push(d, [it.x, it.z], { label: it.key ? `Nehmen: ${it.name}` : `Aufheben: ${it.name}`, run: () => this.pickUpItem(it) });
      }
      for (const w of this.wardrobes) {
        const d = dist(p.x, p.z, w.x, w.z);
        if (d < 1.25 && w.outfit !== p.outfit) push(d + (w.fixed ? 0 : 0.3), [w.x, w.z], { label: `Verkleiden: ${OUTFITS[w.outfit].name}`, run: () => this.takeOutfitFromWardrobe(w) });
      }
      for (const win of this.windows) {
        const da = dist(p.x, p.z, win.a[0], win.a[1]), db = dist(p.x, p.z, win.b[0], win.b[1]);
        const d = Math.min(da, db);
        if (d < 0.95) push(d + 0.1, win.center, { label: 'Durchs Fenster klettern', run: () => this.climb(win, da < db) });
      }
      for (const ex of this.exits) {
        const d = dist(p.x, p.z, ex.x, ex.z);
        if (d < 1.7) {
          const ok = this.canExit();
          push(d + 0.2, [ex.x, ex.z], ok
            ? { label: ex.label, kind: 'exit', run: () => this.complete(ex) }
            : { label: 'Erst das Ziel erfüllen', disabled: true, run: () => this.hud?.toast('Du hast den Sicherheitsplan noch nicht.', 'info') });
        }
      }
    }
    if (!cands.length) return out;
    cands.sort((a, b) => a.d - b.d);
    const c = cands[0];
    out.primary = c.primary; out.secondary = c.secondary; out.target = c.pos;
    return out;
  }

  takedown(n, type) {
    const p = this.player;
    const facing = Math.abs(angleDiff(n.heading, headingTo(n.x, n.z, p.x, p.z))) < 1.2;
    p.heading = headingTo(p.x, p.z, n.x, n.z);
    p.busy = type === 'ko' ? 1.3 : 0.9;
    p.illegal = p.busy + 0.4;
    p.model.play('takedown', p.busy);
    n.heading = p.heading;
    this.knockOut(n, type);
    sfx.play('thud');
    // Von vorne: kurzer Aufschrei
    this.emitNoise({ x: n.x, z: n.z, radius: facing && n.seesPlayer ? 7 : 2.2, type: 'thud', source: n });
    this.hud?.toast(type === 'ko' ? `${n.name} betäubt` : `${n.name} ausgeschaltet`, 'info');
  }

  pickUpBody(n) {
    const p = this.player;
    p.carrying = n; n.carried = true;
    p.crouch = false;
    p.busy = 0.5;
    p.model.play('pickup', 0.5);
  }

  dropBody() {
    const p = this.player, n = p.carrying;
    if (!n) return;
    p.carrying = null; n.carried = false;
    n.x = p.x + Math.sin(p.heading) * 0.6; n.z = p.z + Math.cos(p.heading) * 0.6;
    if (!this.level.nav.isFreeAt(n.x, n.z)) { n.x = p.x; n.z = p.z; }
    n.heading = p.heading + Math.PI / 2;
    sfx.play('thud');
    this.emitNoise({ x: n.x, z: n.z, radius: 2, type: 'thud', source: n });
  }

  hideBody(c) {
    const p = this.player, n = p.carrying;
    if (!n) return;
    p.carrying = null; n.carried = false; n.hidden = true;
    n.x = c.x; n.z = c.z;
    n.model.setVisible(false);
    c.bodies.push(n);
    p.busy = 0.7;
    p.illegal = 1.0;
    p.model.play('pickup', 0.7);
    sfx.play('thud');
    this.hud?.toast(`Körper versteckt: ${c.name}`, 'ok');
  }

  pickUpItem(it) {
    const p = this.player;
    it.take();
    p.addItem(it);
    p.busy = 0.4;
    p.model.play('pickup', 0.45);
    sfx.play('pickup');
    for (const o of this.objectives) {
      if (o.type === 'pickup' && o.item === it.id && !o.done) this.completeObjective(o);
    }
    if (!it.key) this.hud?.toast(`${it.name} aufgehoben`, 'info');
  }

  changeOutfit(newId) {
    const p = this.player;
    const old = p.outfit;
    p.setOutfit(newId);
    p.busy = 1.4; p.illegal = 1.6;
    p.crouch = false;
    p.model.play('change', 1.4);
    sfx.play('change');
    this.stats.disguises++;
    if (newId === 'wache' || newId === 'schichtleiter') this.flags.add('uniform');
    this.hud?.toast(`Verkleidung: ${OUTFITS[newId].name}`, 'ok');
    return old;
  }

  takeOutfitFromBody(n) {
    const old = this.changeOutfit(n.outfit);
    n.removeOutfit();
    this.dropClothes(old, this.player.x + Math.sin(this.player.heading + 1.4) * 0.6, this.player.z + Math.cos(this.player.heading + 1.4) * 0.6);
  }

  takeOutfitFromWardrobe(w) {
    const old = this.changeOutfit(w.outfit);
    w.outfit = old;
    this.addWardrobeVisual(w);
  }

  dropClothes(outfit, x, z) {
    const w = { id: `kleider_${this.wardrobes.length}`, x, z, outfit, fixed: false };
    this.wardrobes.push(w);
    this.addWardrobeVisual(w);
  }

  climb(win, fromA) {
    const p = this.player;
    const [fx, fz] = fromA ? win.a : win.b;
    const [tx, tz] = fromA ? win.b : win.a;
    p.busyMove = { fx, fz, tx, tz, t: 0, dur: 1.1, heading: headingTo(fx, fz, tx, tz) };
    p.illegal = 1.5;
    p.crouch = true;
    p.model.play('pickup', 1.0);
    this.stats.climbs++;
    this.flags.add('kletterer');
  }

  throwSelected() {
    const p = this.player;
    const it = p.selectedItem();
    if (!it?.throwable) return;
    const [vx, vy, vz] = throwVelocity(p.heading, 9);
    p.removeItem(it);
    const hx = p.x + Math.sin(p.heading) * 0.35, hz = p.z + Math.cos(p.heading) * 0.35;
    this.projectiles.push(new Projectile(this, it, hx, 1.55, hz, vx, vy, vz));
    p.model.play('throw', 0.4);
    p.suspicious = Math.max(p.suspicious, 0.7);
    sfx.play('throw');
  }

  // ---------- Ziele ----------
  completeObjective(o) {
    o.done = true;
    sfx.play('objective');
    this.hud?.toast(`Ziel erfüllt: ${o.text}`, 'ok');
    for (const q of this.objectives) {
      if (q.hidden && q.requires?.every((id) => this.objectives.find((x) => x.id === id)?.done)) q.hidden = false;
    }
  }

  canExit() {
    return this.objectives.filter((o) => o.type !== 'exit').every((o) => o.done);
  }

  complete(exit) {
    if (this.over) return;
    for (const o of this.objectives) if (o.type === 'exit') o.done = true;
    this.over = true;
    sfx.play('objective');
    this.cb.onComplete?.({ game: this, exit, result: this.evaluate(exit) });
  }

  evaluate(exit) {
    const s = this.stats;
    const ch = this.mission.challenges.map((c) => {
      let done = false;
      if (c.id === 'phantom') done = s.spotted === 0;
      else if (c.id === 'friedlich') done = s.kills === 0;
      else if (c.id === 'unsichtbar') done = s.bodiesFound === 0;
      else done = this.flags.has(c.id);
      return { ...c, done };
    });
    let score = 10000 - s.spotted * 1500 - s.bodiesFound * 1000 - s.kills * 2000 - s.kos * 150;
    score += Math.max(0, Math.round((300 - this.time) * 6));
    score += ch.filter((c) => c.done).length * 250;
    score = Math.max(0, score);
    let rank, stars;
    if (s.spotted === 0 && s.bodiesFound === 0 && s.kills === 0) { rank = 'Phantom'; stars = 5; }
    else if (s.spotted === 0 && s.kills === 0) { rank = 'Schatten'; stars = 4; }
    else if (s.kills === 0 && s.spotted <= 1) { rank = 'Profi'; stars = 3; }
    else if (s.kills <= 1) { rank = 'Auffällig'; stars = 2; }
    else { rank = 'Abrissbirne'; stars = 1; }
    return { score, rank, stars, challenges: ch, time: this.time, stats: { ...s }, exit: exit.label };
  }

  // ---------- Schleife ----------
  update(dt, input) {
    if (this.over) return;
    this.time += dt;
    const p = this.player;

    if (input.consume('crouch') && !p.carrying) p.crouch = !p.crouch;
    if (input.consume('cycle')) this.cycleItem();

    // Werfen: halten = zielen, loslassen = werfen
    const canThrow = p.selectedItem()?.throwable && !p.carrying && p.busy <= 0 && !p.busyMove;
    if (canThrow && input.held.has('throw')) p.aiming = true;
    if (input.consume('throw:up')) {
      if (p.aiming && canThrow) this.throwSelected();
      p.aiming = false;
    }
    if (!canThrow) p.aiming = false;

    this.interaction = this.computeInteractions();
    if (input.consume('action')) {
      const a = this.interaction.primary;
      if (a) a.run();
    }
    if (input.consume('action2')) {
      const a = this.interaction.secondary;
      if (a) a.run();
    }

    p.update(dt, input, this.rig);
    if (p.carrying) {
      const n = p.carrying;
      n.x = p.x; n.z = p.z;
      const r = n.model.root;
      // auf die Schulter legen (Seite des haltenden Arms)
      const rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
      r.position.set(p.x + rx * 0.16, 1.52, p.z + rz * 0.16);
      r.rotation.y = p.heading + Math.PI;
    }
    for (const n of this.npcs) n.update(dt);
    for (const it of this.items) it.update(dt);
    for (const pr of this.projectiles) pr.update(dt);
    this.projectiles = this.projectiles.filter((x) => !x.dead);
    this.updateShards(dt);

    this.alert = this.npcs.reduce((m, n) => Math.max(m, n.down ? 0 : n.level), 0);
    this.updateAim();
    this.updateHighlight(dt);
    this.rig.update(dt, p.x, p.z, input);
    this.rig.updateOcclusion(this.level, p.x, p.z, dt);

    const zone = this.level.zoneAt(p.x, p.z);
    if (zone !== this.lastZone) {
      this.lastZone = zone;
      if (!outfitAllows(p.outfit, zone)) this.hud?.toast(`Unbefugt: ${ZONES[zone]?.name ?? zone}`, 'warn');
    }
  }

  cycleItem() {
    const p = this.player;
    const throwables = p.inventory.map((it, i) => (it.throwable ? i : -1)).filter((i) => i >= 0);
    if (!throwables.length) return;
    const k = throwables.indexOf(p.selected);
    p.selected = throwables[(k + 1) % throwables.length];
  }

  updateAim() {
    const p = this.player;
    if (!p.aiming) { this.aimLine.visible = this.aimRing.visible = false; return; }
    const [vx, vy, vz] = throwVelocity(p.heading, 9);
    const hx = p.x + Math.sin(p.heading) * 0.35, hz = p.z + Math.cos(p.heading) * 0.35;
    const res = predictLanding(this.level, hx, 1.55, hz, vx, vy, vz);
    const arr = this.aimLine.geometry.attributes.position.array;
    const n = Math.min(res.pts.length, 130);
    for (let i = 0; i < 130; i++) {
      const q = res.pts[Math.min(i, n - 1)];
      arr[i * 3] = q[0]; arr[i * 3 + 1] = q[1]; arr[i * 3 + 2] = q[2];
    }
    this.aimLine.geometry.attributes.position.needsUpdate = true;
    this.aimLine.geometry.setDrawRange(0, n);
    this.aimRing.position.set(res.x, 0.06, res.z);
    this.aimLine.visible = this.aimRing.visible = true;
  }

  updateHighlight(dt) {
    const t = this.interaction.target;
    if (!t) { this.hl.visible = false; return; }
    this.hl.visible = true;
    this.hl.position.set(t[0], 0.07, t[1]);
    const lethal = this.interaction.primary?.kind === 'takedown';
    this.hl.material.color.set(this.interaction.primary?.disabled ? '#888888' : lethal ? '#ffb02e' : '#5fd3ff');
    const s = 1 + Math.sin(this.time * 6) * 0.06;
    this.hl.scale.set(s, s, s);
  }

  updateShards(dt) {
    for (const s of this.shards) {
      s.t += dt;
      if (s.m.position.y > 0.02) {
        s.v.y -= 9.81 * dt;
        s.m.position.addScaledVector(s.v, dt);
        s.m.rotation.x += dt * 8;
        if (s.m.position.y < 0.02) { s.m.position.y = 0.02; s.v.set(0, 0, 0); }
      }
      if (s.t > 6) { s.m.material.opacity = Math.max(0, 1 - (s.t - 6)); }
    }
    const dead = this.shards.filter((s) => s.t > 7);
    for (const s of dead) { this.dynamic.remove(s.m); s.m.geometry.dispose(); }
    if (dead.length) this.shards = this.shards.filter((s) => s.t <= 7);
  }

  dispose() {
    for (const n of this.npcs) n.dispose();
    this.scene.remove(this.player.model.root);
    this.player.model.dispose();
    for (const it of this.items) this.scene.remove(it.mesh, it.glint);
    for (const pr of this.projectiles) this.scene.remove(pr.mesh);
    this.scene.remove(this.dynamic);
    this.dynamic.traverse((o) => { o.geometry?.dispose(); });
    this.level.dispose();
  }
}
