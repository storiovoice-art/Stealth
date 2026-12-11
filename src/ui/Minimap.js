import { ZONES, outfitAllows } from '../data/outfits.js';

// Minimap: dreht sich mit der Kamera, zeigt Räume (nach Zone eingefärbt), Wachen, Ziele, Ausgänge.
export class Minimap {
  constructor(canvas, game) {
    this.cv = canvas;
    this.game = game;
    this.size = window.innerHeight <= 430 ? 120 : 150;
    this.scale = 5.2; // Pixel pro Meter
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    canvas.width = this.size * dpr; canvas.height = this.size * dpr;
    canvas.style.width = this.size + 'px'; canvas.style.height = this.size + 'px';
    this.ctx = canvas.getContext('2d');
    this.buildStatic();
  }

  buildStatic() {
    const g = this.game, m = g.mapDef, s = this.scale * this.dpr;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(m.size.w * s); cv.height = Math.ceil(m.size.h * s);
    const c = cv.getContext('2d');
    c.fillStyle = '#1a2a1e'; c.fillRect(0, 0, cv.width, cv.height);
    for (const r of [...m.rooms].reverse()) {
      const [x0, z0, x1, z1] = r.rect;
      c.fillStyle = r.outdoor ? (r.floor === 'gravel' ? '#3c3a34' : '#233a26') : '#3b3f48';
      c.fillRect(x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s);
    }
    this.zoneLayer = document.createElement('canvas');
    this.zoneLayer.width = cv.width; this.zoneLayer.height = cv.height;
    for (const b of g.level.boxes) {
      if (b.kind === 'wall') c.fillStyle = '#d8d2c4';
      else if (b.kind === 'window') c.fillStyle = '#7fb6d9';
      else if (b.kind === 'fence' || b.kind === 'gate') c.fillStyle = '#8d877c';
      else if (b.kind === 'sill') continue;
      else c.fillStyle = 'rgba(160,150,130,0.45)';
      c.fillRect(b.minX * s, b.minZ * s, Math.max(1, (b.maxX - b.minX) * s), Math.max(1, (b.maxZ - b.minZ) * s));
    }
    this.staticCv = cv;
    this.lastOutfit = null;
  }

  // Unbefugte Bereiche für das aktuelle Outfit rot schraffieren
  buildZones(outfit) {
    const m = this.game.mapDef, s = this.scale * this.dpr, c = this.zoneLayer.getContext('2d');
    c.clearRect(0, 0, this.zoneLayer.width, this.zoneLayer.height);
    const seen = [];
    for (const r of m.rooms) {
      const [x0, z0, x1, z1] = r.rect;
      // nur die tatsächlich zu diesem Raum gehörende Fläche (erste passende) – grob: Rechteck abzüglich vorheriger
      if (!outfitAllows(outfit, r.zone)) {
        c.save();
        c.beginPath(); c.rect(x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s);
        for (const p of seen) c.rect(p[2] * s, p[1] * s, -(p[2] - p[0]) * s, (p[3] - p[1]) * s);
        c.clip('evenodd');
        c.fillStyle = 'rgba(211,58,58,0.28)';
        c.fillRect(x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s);
        c.restore();
      }
      seen.push(r.rect);
    }
  }

  draw() {
    const g = this.game, p = g.player, c = this.ctx, S = this.size * this.dpr, s = this.scale * this.dpr;
    if (p.outfit !== this.lastOutfit) { this.buildZones(p.outfit); this.lastOutfit = p.outfit; }
    c.save();
    c.clearRect(0, 0, S, S);
    c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#0d1117'; c.fillRect(0, 0, S, S);
    c.translate(S / 2, S / 2);
    c.rotate(g.rig.yaw);
    c.translate(-p.x * s, -p.z * s);
    c.drawImage(this.staticCv, 0, 0);
    c.drawImage(this.zoneLayer, 0, 0);

    // Container
    for (const k of g.containers) {
      c.fillStyle = '#6f5a3c';
      c.fillRect((k.x - 0.5) * s, (k.z - 0.35) * s, 1 * s, 0.7 * s);
    }
    // Gegenstände
    for (const it of g.items) {
      if (it.taken) continue;
      c.fillStyle = it.key ? '#ffd34d' : '#ffe9a6';
      c.beginPath(); c.arc(it.x * s, it.z * s, (it.key ? 0.45 : 0.3) * s, 0, Math.PI * 2); c.fill();
    }
    // Ziele
    const t = performance.now() / 1000;
    for (const o of g.objectives) {
      if (o.done || o.hidden) continue;
      if (o.type === 'pickup') {
        const it = g.items.find((i) => i.id === o.item && !i.taken);
        if (it) this.marker(c, it.x * s, it.z * s, s, '#ffd34d', t, g.rig.yaw);
      } else if (o.type === 'exit') {
        for (const e of g.exits) this.marker(c, e.x * s, e.z * s, s, '#4cd07a', t, g.rig.yaw);
      }
    }
    // NPCs
    for (const n of g.npcs) {
      if (n.hidden) continue;
      if (n.down) {
        c.strokeStyle = n.found ? '#ff8a2b' : '#9aa3ad'; c.lineWidth = 0.25 * s;
        c.beginPath(); c.moveTo((n.x - 0.4) * s, (n.z - 0.4) * s); c.lineTo((n.x + 0.4) * s, (n.z + 0.4) * s);
        c.moveTo((n.x + 0.4) * s, (n.z - 0.4) * s); c.lineTo((n.x - 0.4) * s, (n.z + 0.4) * s); c.stroke();
        continue;
      }
      const col = n.state === 'alarm' ? '#ff3b3b' : n.level >= 1 ? '#ffb02e' : '#e8e4da';
      const h = n.heading + n.lookYaw;
      c.fillStyle = n.state === 'alarm' ? 'rgba(255,59,59,0.22)' : 'rgba(255,240,200,0.14)';
      c.beginPath(); c.moveTo(n.x * s, n.z * s);
      const R = Math.min(n.range, 9) * s;
      for (let a = -0.92; a <= 0.921; a += 0.23) c.lineTo((n.x + Math.sin(h + a) * R / s) * s, (n.z + Math.cos(h + a) * R / s) * s);
      c.closePath(); c.fill();
      c.fillStyle = col;
      c.beginPath(); c.arc(n.x * s, n.z * s, 0.55 * s, 0, Math.PI * 2); c.fill();
    }
    // Spieler
    c.save();
    c.translate(p.x * s, p.z * s);
    c.rotate(-p.heading);
    c.fillStyle = '#5fd3ff';
    c.beginPath(); c.moveTo(0, 0.9 * s); c.lineTo(0.6 * s, -0.5 * s); c.lineTo(0, -0.2 * s); c.lineTo(-0.6 * s, -0.5 * s); c.closePath(); c.fill();
    c.restore();
    c.restore();
    // Rand
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2 * this.dpr;
    c.beginPath(); c.arc(S / 2, S / 2, S / 2 - this.dpr, 0, Math.PI * 2); c.stroke();
    // Norden
    c.save(); c.translate(S / 2, S / 2); c.rotate(g.rig.yaw);
    c.fillStyle = '#c9d1d9'; c.font = `bold ${10 * this.dpr}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N', 0, -S / 2 + 9 * this.dpr);
    c.restore();
  }

  marker(c, x, z, s, color, t, yaw) {
    const r = (0.7 + Math.sin(t * 4) * 0.15) * s;
    c.strokeStyle = color; c.lineWidth = 0.3 * s;
    c.beginPath(); c.arc(x, z, r * 1.6, 0, Math.PI * 2); c.stroke();
    c.fillStyle = color;
    c.beginPath(); c.arc(x, z, r * 0.7, 0, Math.PI * 2); c.fill();
  }
}

export { ZONES };
