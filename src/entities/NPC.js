import * as THREE from 'three';
import { CharacterModel } from './CharacterModel.js';
import { OUTFITS, outfitAllows } from '../data/outfits.js';
import { angleDiff, dist, headingTo, resolveCircle } from '../world/geometry.js';
import { sfx } from '../core/Audio.js';

// Zustände und die daraus abgeleitete Alarmstufe (0 ruhig, 1 misstrauisch, 2 Suche, 3 Alarm)
export const STATE_LEVEL = { routine: 0, watch: 1, investigate: 1, bodyCheck: 2, search: 2, alarm: 3, down: 0 };

const SPEED = { routine: 1.35, investigate: 1.8, search: 2.2, alarm: 4.4, bodyCheck: 2.6, watch: 1.2 };
const FOV_HALF = 0.92;          // ~53° je Seite
const CONE_RAYS = 22;

let gradTex = null;
function coneGradient() {
  if (gradTex) return gradTex;
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 4;
  const c = cv.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.75, '#a0a0a0'); gr.addColorStop(1, '#505050');
  c.fillStyle = gr; c.fillRect(0, 0, 64, 4);
  gradTex = new THREE.CanvasTexture(cv);
  return gradTex;
}

export class NPC {
  constructor(game, def) {
    this.game = game;
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.role = def.role ?? '';
    this.outfit = def.outfit;
    this.outfitTaken = false;
    this.seesThrough = def.seesThrough ?? [];
    this.range = def.vision?.range ?? 12;
    this.routine = def.routine ?? [];
    this.ri = 0;
    const start = def.start ?? this.routine[0]?.to ?? [5, 5];
    this.x = start[0]; this.z = start[1];
    this.heading = this.routine[0]?.look ?? 0;
    this.radius = 0.32;
    this.state = 'routine';
    this.path = null; this.pi = 0; this.pathTarget = null;
    this.waitT = 0; this.arrived = false;
    this.susp = 0;
    this.stateT = 0;
    this.lastSeen = null;
    this.lostT = 0;
    this.lookYaw = 0;
    this.turnTo = null; this.turnT = 0;
    this.searchCenter = null; this.searchT = 0; this.searchPause = 0;
    this.down = false; this.downType = null; this.hidden = false; this.carried = false; this.found = false;
    this.checkBody = null;
    this.seesPlayer = false;
    this.repathT = 0;

    this.model = new CharacterModel(OUTFITS[this.outfit].look);
    game.scene.add(this.model.root);
    this.buildCone();
    this.buildIndicator();
    this.goToRoutine(0);
  }

  get level() { return STATE_LEVEL[this.state] ?? 0; }

  // ---------- Darstellung ----------
  buildCone() {
    const n = CONE_RAYS;
    const pos = new Float32Array((n + 2) * 3);
    const uv = new Float32Array((n + 2) * 2);
    for (let i = 1; i < n + 2; i++) uv[i * 2] = 1;   // Mitte u=0, Rand u=1 → Verlauf über alphaMap
    const idx = [];
    for (let i = 0; i < n; i++) idx.push(0, i + 1, i + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color: '#fff0a0', alphaMap: coneGradient(), transparent: true, opacity: 0.5,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.cone = new THREE.Mesh(g, m);
    this.cone.frustumCulled = false;
    this.cone.renderOrder = 2;
    this.game.scene.add(this.cone);
  }

  updateCone() {
    const lv = this.game.level;
    const g = this.cone.geometry;
    const pos = g.attributes.position.array;
    const m = this.cone.material;
    if (this.state === 'alarm') { m.color.set('#ff3030'); m.opacity = 0.8; }
    else if (this.level >= 1 || this.susp > 0.1) { m.color.set('#ffb020'); m.opacity = 0.7 + this.susp * 0.1; }
    else { m.color.set('#fff3b0'); m.opacity = 0.62; }
    pos[0] = this.x; pos[1] = 0.06; pos[2] = this.z;
    const h = this.heading + this.lookYaw;
    for (let i = 0; i <= CONE_RAYS; i++) {
      const a = h - FOV_HALF + (2 * FOV_HALF * i) / CONE_RAYS;
      const dx = Math.sin(a), dz = Math.cos(a);
      const len = lv.rayLength(this.x, this.z, dx, dz, this.range);
      const k = (i + 1) * 3;
      pos[k] = this.x + dx * len; pos[k + 1] = 0.06; pos[k + 2] = this.z + dz * len;
    }
    g.attributes.position.needsUpdate = true;
  }

  buildIndicator() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    this.indCanvas = cv;
    this.indTex = new THREE.CanvasTexture(cv);
    this.indTex.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.SpriteMaterial({ map: this.indTex, depthTest: false, transparent: true });
    this.indicator = new THREE.Sprite(sm);
    this.indicator.scale.set(0.75, 0.75, 1);
    this.indicator.renderOrder = 10;
    this.game.scene.add(this.indicator);
    this.indKey = '';
  }

  updateIndicator() {
    let sym = '', fill = 0, color = '#ffc23d';
    if (this.down) sym = '';
    else if (this.state === 'alarm') { sym = '!'; fill = 1; color = '#ff3b3b'; }
    else if (this.state === 'search' || this.state === 'bodyCheck') { sym = '?'; fill = 1; color = '#ff8a2b'; }
    else if (this.susp > 0.02 || this.state === 'investigate' || this.state === 'watch') { sym = '?'; fill = Math.max(this.susp, this.state === 'investigate' ? 0.5 : 0); }
    const key = sym + Math.round(fill * 16) + color;
    this.indicator.visible = !!sym;
    this.indicator.position.set(this.x, 2.35, this.z);
    if (key === this.indKey) return;
    this.indKey = key;
    const g = this.indCanvas.getContext('2d');
    g.clearRect(0, 0, 64, 64);
    if (!sym) { this.indTex.needsUpdate = true; return; }
    g.fillStyle = 'rgba(10,12,18,0.75)';
    g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.fill();
    g.strokeStyle = color; g.lineWidth = 6;
    g.beginPath(); g.arc(32, 32, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, fill)); g.stroke();
    g.fillStyle = color; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(sym, 32, 34);
    this.indTex.needsUpdate = true;
  }

  // ---------- Bewegung ----------
  setPath(tx, tz) {
    this.path = this.game.level.nav.findPath(this.x, this.z, tx, tz);
    this.pi = 0;
    this.pathTarget = [tx, tz];
    this.arrived = !this.path || this.path.length === 0;
  }

  followPath(dt, speed) {
    if (!this.path || this.pi >= this.path.length) { this.arrived = true; return 0; }
    const [tx, tz] = this.path[this.pi];
    const d = dist(this.x, this.z, tx, tz);
    if (d < 0.25) {
      this.pi++;
      if (this.pi >= this.path.length) { this.arrived = true; return 0; }
      return speed;
    }
    const h = headingTo(this.x, this.z, tx, tz);
    this.heading += angleDiff(this.heading, h) * Math.min(1, dt * 7);
    const step = Math.min(d, speed * dt);
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    // Richtungsabweichung bremst
    const align = Math.max(0.2, Math.cos(angleDiff(this.heading, h)));
    const r = resolveCircle(this.x + fx * step * align, this.z + fz * step * align, this.radius, this.game.level.boxes);
    this.x = r.x; this.z = r.z;
    return speed * align;
  }

  faceTowards(h, dt, rate = 5) { this.heading += angleDiff(this.heading, h) * Math.min(1, dt * rate); }

  goToRoutine(i) {
    if (!this.routine.length) return;
    this.ri = i % this.routine.length;
    const t = this.routine[this.ri].to;
    this.setPath(t[0], t[1]);
    this.waitT = this.routine[this.ri].wait ?? 0;
  }

  setState(s) {
    if (this.state === s) return;
    const prev = this.state;
    this.state = s;
    this.stateT = 0;
    this.game.onNpcState(this, s, prev);
  }

  // ---------- Wahrnehmung ----------
  canSee(tx, tz, targetH) {
    const d = dist(this.x, this.z, tx, tz);
    if (d > this.range) return false;
    const h = this.heading + this.lookYaw;
    const a = Math.abs(angleDiff(h, headingTo(this.x, this.z, tx, tz)));
    const close = targetH > 1.2 ? 1.6 : 0.8;
    if (a > FOV_HALF && d > close) return false;
    return this.game.level.lineOfSight(this.x, this.z, tx, tz, targetH);
  }

  perceive(dt) {
    const g = this.game, p = g.player;
    this.seesPlayer = false;
    if (g.playerHidden) { this.decay(dt); return; }
    const d = dist(this.x, this.z, p.x, p.z);
    const visible = this.canSee(p.x, p.z, p.height);
    this.seesPlayer = visible;
    if (visible) {
      const zone = g.level.zoneAt(p.x, p.z);
      const trespass = !outfitAllows(p.outfit, zone);
      const illegal = p.illegal > 0;
      const odd = p.suspicious > 0;       // auffällig, aber nicht eindeutig verboten (z. B. Werfen)
      const compromised = p.compromised.has(p.outfit);
      const unmasked = this.seesThrough.includes(p.outfit) && d < 5.5;
      const reasons = [];
      if (illegal) reasons.push('illegal');
      if (trespass) reasons.push('trespass');
      if (compromised) reasons.push('compromised');
      if (unmasked) reasons.push('unmasked');
      const minorOnly = !reasons.length && odd;
      if (minorOnly) reasons.push('odd');
      if (reasons.length) {
        const near = Math.max(0.25, 1.35 - d / this.range);
        let rate = near * (illegal ? 3.2 : compromised ? 2.2 : unmasked ? 1.5 : 1.0);
        if (p.crouch && !illegal) rate *= 0.75;
        if (this.state === 'search' || this.state === 'alarm') rate *= 2.2;
        if (this.state === 'investigate' || this.state === 'watch') rate *= 1.4;
        if (minorOnly) rate *= 1.4;
        this.susp = Math.min(minorOnly ? Math.max(this.susp, 0.85) : 1, this.susp + rate * dt * 0.75);
        this.lastSeen = [p.x, p.z];
        this.lastReason = reasons[0];
        if (this.susp >= 1) this.spot();
        else if (this.susp > 0.12 && (this.state === 'routine' || this.state === 'investigate')) this.setState('watch');
      } else if (p.running && d < 5 && this.state === 'routine') {
        // Rennen fällt auf, ist aber nicht verboten: kurz hinsehen
        this.turnTo = headingTo(this.x, this.z, p.x, p.z); this.turnT = 1.2;
        this.decay(dt);
      } else this.decay(dt);
    } else this.decay(dt);

    // Körper entdecken
    if (this.state !== 'alarm' && this.state !== 'bodyCheck') {
      for (const b of g.npcs) {
        if (b === this || !b.down || b.hidden || b.carried || b.found) continue;
        if (dist(this.x, this.z, b.x, b.z) > 13) continue;
        if (this.canSee(b.x, b.z, 0.6)) {
          this.checkBody = b;
          this.setPath(b.x, b.z);
          this.setState('bodyCheck');
          sfx.play('search');
          break;
        }
      }
    }
  }

  decay(dt) {
    const k = this.state === 'routine' ? 0.22 : 0.12;
    this.susp = Math.max(0, this.susp - k * dt);
  }

  spot() {
    const p = this.game.player;
    p.compromised.add(p.outfit);
    this.lastSeen = [p.x, p.z];
    this.enterAlarm(true);
  }

  enterAlarm(sawPlayer) {
    const first = this.state !== 'alarm';
    this.susp = 1;
    this.lostT = 0;
    this.setState('alarm');
    if (first) {
      this.model.play('alert', 0.6);
      sfx.play('alarm');
      if (sawPlayer) this.game.stats.spotted++;
      this.game.emitNoise({ x: this.x, z: this.z, radius: 17, type: 'alarm', source: this, pos: this.lastSeen });
    }
    if (this.lastSeen) this.setPath(this.lastSeen[0], this.lastSeen[1]);
  }

  startSearch(cx, cz, time = 20) {
    this.searchCenter = [cx, cz];
    this.searchT = time;
    this.searchPause = 0;
    this.setPath(cx, cz);
    this.setState('search');
  }

  hear(n) {
    if (this.down) return;
    const st = this.state;
    switch (n.type) {
      case 'alarm':
        if (st !== 'alarm' && n.source !== this) {
          if (n.pos) { this.lastSeen = n.pos.slice(); this.enterAlarm(false); }
        }
        break;
      case 'searchCall':
        if (st === 'routine' || st === 'investigate' || st === 'watch') this.startSearch(n.x, n.z, 18);
        break;
      case 'glass': case 'impact': case 'thud':
        if (st === 'routine' || st === 'watch' || st === 'investigate') {
          this.investigatePos = [n.x, n.z];
          this.setPath(n.x, n.z);
          this.lookAround = 0;
          this.setState('investigate');
          sfx.play('suspicious');
        } else if (st === 'search') { this.searchCenter = [n.x, n.z]; this.setPath(n.x, n.z); }
        break;
      case 'step':
        if (st === 'routine' || st === 'investigate') {
          this.turnTo = headingTo(this.x, this.z, n.x, n.z); this.turnT = 1.6;
        }
        break;
    }
  }

  // ---------- Hauptlogik ----------
  update(dt) {
    const g = this.game;
    if (this.down) {
      this.cone.visible = false;
      this.updateIndicator();
      if (!this.carried) {
        this.model.root.position.set(this.x, 0, this.z);
        this.model.root.rotation.y = this.heading;
      }
      this.model.update(dt, { speed: 0, mode: this.carried ? 'carried' : 'down' });
      return;
    }
    this.stateT += dt;
    this.perceive(dt);
    let speed = 0;
    let look = 0;
    const p = g.player;

    switch (this.state) {
      case 'routine': {
        if (!this.arrived) speed = this.followPath(dt, SPEED.routine);
        else {
          const step = this.routine[this.ri];
          if (step?.look !== undefined) this.faceTowards(step.look, dt, 3);
          this.waitT -= dt;
          look = Math.sin(this.stateT * 0.8) * 0.5;
          if (this.waitT <= 0) this.goToRoutine(this.ri + 1);
        }
        if (this.turnT > 0) {
          this.turnT -= dt;
          look = angleDiff(this.heading, this.turnTo);
          look = Math.max(-1.2, Math.min(1.2, look));
        }
        break;
      }
      case 'watch': {
        // stehen bleiben und hinsehen
        if (this.lastSeen) this.faceTowards(headingTo(this.x, this.z, this.lastSeen[0], this.lastSeen[1]), dt, 4);
        if (this.susp > 0.55 && this.lastSeen) {
          // langsam nähern
          if (!this.path || this.repathT <= 0) { this.setPath(this.lastSeen[0], this.lastSeen[1]); this.repathT = 0.6; }
          this.repathT -= dt;
          speed = this.followPath(dt, SPEED.watch);
        }
        if (!this.seesPlayer && this.stateT > 1.5) {
          if (this.susp > 0.4 && this.lastSeen) {
            this.investigatePos = this.lastSeen.slice();
            this.setPath(this.lastSeen[0], this.lastSeen[1]);
            this.lookAround = 0;
            this.setState('investigate');
          } else if (this.susp <= 0.05) this.returnToRoutine();
        }
        if (this.seesPlayer) this.stateT = Math.min(this.stateT, 1.0);
        break;
      }
      case 'investigate': {
        if (!this.arrived) speed = this.followPath(dt, SPEED.investigate);
        else {
          this.lookAround = (this.lookAround ?? 0) + dt;
          look = Math.sin(this.lookAround * 2.2) * 1.1;
          if (this.lookAround > 4) this.returnToRoutine();
        }
        if (this.stateT > 25) this.returnToRoutine();
        break;
      }
      case 'bodyCheck': {
        const b = this.checkBody;
        if (!b || b.hidden || b.carried) { this.startSearch(this.x, this.z, 12); break; }
        if (dist(this.x, this.z, b.x, b.z) > 1.3) {
          if (this.arrived) this.setPath(b.x, b.z);
          speed = this.followPath(dt, SPEED.bodyCheck);
        } else {
          if (!this.kneel) { this.kneel = 0; this.model.play('search', 2); }
          this.kneel += dt;
          this.faceTowards(headingTo(this.x, this.z, b.x, b.z), dt);
          if (this.kneel > 2) {
            this.kneel = null;
            if (!b.found) { b.found = true; g.onBodyFound(b, this); }
            g.emitNoise({ x: this.x, z: this.z, radius: 16, type: 'searchCall', source: this });
            this.startSearch(b.x, b.z, 22);
          }
        }
        break;
      }
      case 'search': {
        this.searchT -= dt;
        if (!this.arrived) speed = this.followPath(dt, SPEED.search);
        else {
          this.searchPause += dt;
          look = Math.sin(this.searchPause * 2.5) * 1.2;
          if (this.searchPause > 1.6) {
            this.searchPause = 0;
            const [cx, cz] = this.searchCenter;
            const [nx, nz] = g.level.nav.randomFreeNear(cx, cz, 7);
            this.setPath(nx, nz);
          }
        }
        if (this.searchT <= 0) this.returnToRoutine();
        break;
      }
      case 'alarm': {
        if (this.seesPlayer) {
          this.lastSeen = [p.x, p.z];
          this.lostT = 0;
          this.repathT -= dt;
          if (this.repathT <= 0) { this.setPath(p.x, p.z); this.repathT = 0.35; }
        } else this.lostT += dt;
        speed = this.followPath(dt, SPEED.alarm);
        if (this.seesPlayer && dist(this.x, this.z, p.x, p.z) < 1.05) g.onCaught(this);
        if (!this.seesPlayer && (this.arrived || this.lostT > 6)) {
          const [lx, lz] = this.lastSeen ?? [this.x, this.z];
          this.susp = 0.6;
          this.startSearch(lx, lz, 24);
        }
        break;
      }
    }
    this.lookYaw += (look - this.lookYaw) * Math.min(1, dt * 5);

    // NPCs nicht ineinander laufen lassen
    for (const o of g.npcs) {
      if (o === this || o.down) continue;
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz);
      if (d < 0.6 && d > 1e-4) { this.x += dx / d * (0.6 - d) * 0.5; this.z += dz / d * (0.6 - d) * 0.5; }
    }

    this.model.root.position.set(this.x, 0, this.z);
    this.model.root.rotation.y = this.heading;
    this.model.update(dt, { speed, run: this.state === 'alarm' && speed > 3, crouch: false, mode: 'normal', look: this.lookYaw });
    this.updateCone();
    this.cone.visible = g.showCones;
    this.updateIndicator();
  }

  returnToRoutine() {
    this.investigatePos = null;
    this.setState('routine');
    // nächstgelegenen Routinepunkt fortsetzen
    this.goToRoutine(this.ri);
  }

  knockOut(type) {
    this.down = true;
    this.downType = type;   // 'ko' | 'dead'
    this.state = 'down';
    this.susp = 0;
    this.cone.visible = false;
    this.game.onNpcState(this, 'down', 'routine');
  }

  removeOutfit() {
    this.outfitTaken = true;
    this.outfit = 'unterwaesche';
    this.model.applyLook(OUTFITS.unterwaesche.look);
  }

  dispose() {
    this.game.scene.remove(this.model.root, this.cone, this.indicator);
    this.model.dispose();
    this.cone.geometry.dispose(); this.cone.material.dispose();
    this.indTex.dispose(); this.indicator.material.dispose();
  }
}
