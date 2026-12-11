import { CharacterModel } from './CharacterModel.js';
import { OUTFITS } from '../data/outfits.js';
import { resolveCircle, angleDiff } from '../world/geometry.js';
import { sfx } from '../core/Audio.js';

export const PLAYER_SPEED = { sneak: 1.7, walk: 2.6, run: 4.9, carry: 1.6 };

export class Player {
  constructor(game, start, outfitId) {
    this.game = game;
    this.x = start.x; this.z = start.z;
    this.heading = start.rot ?? 0;
    this.outfit = outfitId;
    this.model = new CharacterModel(OUTFITS[outfitId].look);
    // Spielfigur leicht abheben: dunkle Haare, eigenes Gesicht
    this.model.root.position.set(this.x, 0, this.z);
    game.scene.add(this.model.root);
    this.radius = 0.32;
    this.crouch = false;
    this.speed = 0;
    this.running = false;
    this.carrying = null;
    this.busy = 0;            // sperrt Bewegung während Aktionen
    this.busyMove = null;     // erzwungene Bewegung (Klettern)
    this.illegal = 0;         // Sekunden, in denen eine sichtbar verbotene Aktion läuft
    this.suspicious = 0;      // Sekunden einer auffälligen, aber harmlosen Aktion
    this.inventory = [];
    this.selected = -1;
    this.compromised = new Set();
    this.stepT = 0;
    this.aiming = false;
  }

  get height() { return this.crouch && !this.carrying ? 1.0 : 1.7; }

  setOutfit(id) {
    this.outfit = id;
    this.model.applyLook(OUTFITS[id].look);
  }

  selectedItem() { return this.inventory[this.selected] ?? null; }

  addItem(item) {
    this.inventory.push(item);
    if (item.throwable && (this.selected < 0 || !this.selectedItem()?.throwable)) this.selected = this.inventory.length - 1;
  }

  removeItem(item) {
    const i = this.inventory.indexOf(item);
    if (i >= 0) this.inventory.splice(i, 1);
    if (this.selected >= this.inventory.length || !this.selectedItem()?.throwable) {
      this.selected = this.inventory.findIndex((it) => it.throwable);
    }
  }

  update(dt, input, cam) {
    const g = this.game;
    this.illegal = Math.max(0, this.illegal - dt);
    this.suspicious = Math.max(0, this.suspicious - dt);
    if (this.carrying) this.illegal = Math.max(this.illegal, 0.2);

    if (this.busyMove) {
      const m = this.busyMove;
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      this.x = m.fx + (m.tx - m.fx) * k;
      this.z = m.fz + (m.tz - m.fz) * k;
      this.heading = m.heading;
      if (k >= 1) this.busyMove = null;
      this.speed = 1;
    } else if (this.busy > 0) {
      this.busy -= dt;
      this.speed = 0;
    } else {
      const mv = input.getMove();
      const [fx, fz] = cam.forward();
      const [rx, rz] = cam.right();
      let wx = rx * mv.x + fx * mv.y, wz = rz * mv.x + fz * mv.y;
      const len = Math.hypot(wx, wz);
      this.running = mv.run && !this.crouch && !this.carrying && !this.aiming;
      let target = 0;
      if (len > 0.01 && !this.aiming) {
        wx /= len; wz /= len;
        const base = this.carrying ? PLAYER_SPEED.carry : this.crouch ? PLAYER_SPEED.sneak : this.running ? PLAYER_SPEED.run : PLAYER_SPEED.walk;
        target = base * Math.min(1, mv.mag / (this.running ? 1 : 0.85));
        const h = Math.atan2(wx, wz);
        this.heading += angleDiff(this.heading, h) * Math.min(1, dt * 14);
      } else if (len > 0.01 && this.aiming) {
        const h = Math.atan2(wx / len, wz / len);
        this.heading += angleDiff(this.heading, h) * Math.min(1, dt * 10);
      }
      this.speed += (target - this.speed) * Math.min(1, dt * 12);
      if (this.speed > 0.02) {
        const nx = this.x + Math.sin(this.heading) * this.speed * dt;
        const nz = this.z + Math.cos(this.heading) * this.speed * dt;
        const r = resolveCircle(nx, nz, this.radius, g.level.boxes);
        this.x = r.x; this.z = r.z;
      }
      // Schritte erzeugen Geräusche
      if (this.speed > 0.4) {
        this.stepT -= dt * this.speed;
        if (this.stepT <= 0) {
          this.stepT = 1.25;
          if (this.running) { g.emitNoise({ x: this.x, z: this.z, radius: 6.5, type: 'step', source: this }); sfx.play('step'); }
          else if (!this.crouch) g.emitNoise({ x: this.x, z: this.z, radius: 2.2, type: 'step', source: this });
        }
      }
    }
    // Nicht in NPCs hineinlaufen
    for (const n of g.npcs) {
      if (n.down) continue;
      const dx = this.x - n.x, dz = this.z - n.z, d = Math.hypot(dx, dz);
      const min = this.radius + n.radius;
      if (d < min && d > 1e-4) { this.x = n.x + dx / d * min; this.z = n.z + dz / d * min; }
    }

    this.model.root.position.set(this.x, 0, this.z);
    this.model.root.rotation.y = this.heading;
    this.model.update(dt, {
      speed: this.speed, run: this.running, crouch: this.crouch && !this.carrying,
      mode: this.carrying ? 'carry' : 'normal'
    });
  }
}
