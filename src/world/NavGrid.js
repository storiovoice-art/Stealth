import { clamp } from './geometry.js';

// Rasterbasierte Wegfindung (A* mit 8 Nachbarn + Glättung per Sichtlinie).
export class NavGrid {
  constructor(width, depth, cell = 0.5) {
    this.cell = cell;
    this.cols = Math.ceil(width / cell);
    this.rows = Math.ceil(depth / cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
  }

  build(boxes, agentRadius = 0.28) {
    const { cols, rows, cell } = this;
    this.blocked.fill(0);
    for (const b of boxes) {
      if (!b.blocksMove) continue;
      const c0 = Math.max(0, Math.floor((b.minX - agentRadius) / cell));
      const c1 = Math.min(cols - 1, Math.floor((b.maxX + agentRadius) / cell));
      const r0 = Math.max(0, Math.floor((b.minZ - agentRadius) / cell));
      const r1 = Math.min(rows - 1, Math.floor((b.maxZ + agentRadius) / cell));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const x = (c + 0.5) * cell, z = (r + 0.5) * cell;
          const cx = clamp(x, b.minX, b.maxX), cz = clamp(z, b.minZ, b.maxZ);
          const dx = x - cx, dz = z - cz;
          if (dx * dx + dz * dz < agentRadius * agentRadius) this.blocked[r * cols + c] = 1;
        }
      }
    }
    // Rand sperren
    for (let c = 0; c < cols; c++) { this.blocked[c] = 1; this.blocked[(rows - 1) * cols + c] = 1; }
    for (let r = 0; r < rows; r++) { this.blocked[r * cols] = 1; this.blocked[r * cols + cols - 1] = 1; }
  }

  toCell(x, z) {
    return [clamp(Math.floor(x / this.cell), 0, this.cols - 1), clamp(Math.floor(z / this.cell), 0, this.rows - 1)];
  }

  center(c, r) { return [(c + 0.5) * this.cell, (r + 0.5) * this.cell]; }

  isFree(c, r) {
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c];
  }

  isFreeAt(x, z) { const [c, r] = this.toCell(x, z); return this.isFree(c, r); }

  nearestFree(x, z, maxRing = 8) {
    const [c, r] = this.toCell(x, z);
    if (this.isFree(c, r)) return [c, r];
    for (let ring = 1; ring <= maxRing; ring++) {
      let best = null, bestD = Infinity;
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
          if (!this.isFree(c + dc, r + dr)) continue;
          const [cx, cz] = this.center(c + dc, r + dr);
          const d = (cx - x) ** 2 + (cz - z) ** 2;
          if (d < bestD) { bestD = d; best = [c + dc, r + dr]; }
        }
      }
      if (best) return best;
    }
    return null;
  }

  // Prüft, ob eine Gerade komplett über freie Zellen läuft (für Pfadglättung)
  lineFree(x1, z1, x2, z2) {
    const d = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.ceil(d / (this.cell * 0.35)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!this.isFreeAt(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
    }
    return true;
  }

  findPath(sx, sz, tx, tz) {
    const start = this.nearestFree(sx, sz);
    const goal = this.nearestFree(tx, tz);
    if (!start || !goal) return null;
    const { cols, rows } = this;
    const N = cols * rows;
    const si = start[1] * cols + start[0], gi = goal[1] * cols + goal[0];
    if (si === gi) return [[tx, tz]];
    const g = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const heap = new MinHeap();
    g[si] = 0;
    const h = (i) => {
      const c = i % cols, r = (i / cols) | 0;
      const dx = Math.abs(c - goal[0]), dr = Math.abs(r - goal[1]);
      return (dx + dr) + (Math.SQRT2 - 2) * Math.min(dx, dr);
    };
    heap.push(si, h(si));
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    let found = false;
    let guard = 0;
    while (heap.size && guard++ < 60000) {
      const cur = heap.pop();
      if (cur === gi) { found = true; break; }
      if (closed[cur]) continue;
      closed[cur] = 1;
      const c = cur % cols, r = (cur / cols) | 0;
      for (const [dc, dr, cost] of dirs) {
        const nc = c + dc, nr = r + dr;
        if (!this.isFree(nc, nr)) continue;
        if (dc && dr && (!this.isFree(c + dc, r) || !this.isFree(c, r + dr))) continue;
        const ni = nr * cols + nc;
        if (closed[ni]) continue;
        const ng = g[cur] + cost;
        if (ng < g[ni]) {
          g[ni] = ng; came[ni] = cur;
          heap.push(ni, ng + h(ni));
        }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let i = gi; i !== -1; i = came[i]) cells.push(i);
    cells.reverse();
    const pts = cells.map((i) => this.center(i % cols, (i / cols) | 0));
    // Ziel exakt, wenn begehbar
    if (this.isFreeAt(tx, tz)) pts[pts.length - 1] = [tx, tz];
    // Glätten
    const out = [];
    let anchor = [sx, sz];
    let i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !this.lineFree(anchor[0], anchor[1], pts[j][0], pts[j][1])) j--;
      out.push(pts[j]);
      anchor = pts[j];
      i = j + 1;
    }
    return out;
  }

  randomFreeNear(x, z, radius, rnd = Math.random) {
    for (let k = 0; k < 30; k++) {
      const a = rnd() * Math.PI * 2, d = radius * (0.3 + 0.7 * rnd());
      const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (this.isFreeAt(px, pz) && this.findPath(x, z, px, pz)) return [px, pz];
    }
    return [x, z];
  }
}

class MinHeap {
  constructor() { this.items = []; this.prio = []; }
  get size() { return this.items.length; }
  push(item, p) {
    const a = this.items, q = this.prio;
    a.push(item); q.push(p);
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (q[parent] <= q[i]) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      [q[parent], q[i]] = [q[i], q[parent]];
      i = parent;
    }
  }
  pop() {
    const a = this.items, q = this.prio;
    const top = a[0];
    const lastI = a.pop(), lastP = q.pop();
    if (a.length) {
      a[0] = lastI; q[0] = lastP;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && q[l] < q[m]) m = l;
        if (r < a.length && q[r] < q[m]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        [q[m], q[i]] = [q[i], q[m]];
        i = m;
      }
    }
    return top;
  }
}
