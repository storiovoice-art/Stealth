// 2D-Geometrie auf der Bodenebene (x, z). Alle Kollisions- und Sichtprüfungen laufen hier,
// Höhen werden pro Box mitgeführt (y0..y1), damit niedrige Möbel nur geduckte Figuren verdecken.

export function makeBox(minX, minZ, maxX, maxZ, opts = {}) {
  return {
    minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX),
    minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ),
    y0: opts.y0 ?? 0,
    y1: opts.y1 ?? 3,
    blocksMove: opts.blocksMove ?? true,
    blocksVision: opts.blocksVision ?? true,
    kind: opts.kind ?? 'wall',
    ref: opts.ref ?? null
  };
}

export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
export const dist = (ax, az, bx, bz) => Math.sqrt(dist2(ax, az, bx, bz));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Blickrichtung: Winkel 0 = +z (Süden), Drehung wie Three.js rotation.y
export const headingTo = (fx, fz, tx, tz) => Math.atan2(tx - fx, tz - fz);
export const dirX = (h) => Math.sin(h);
export const dirZ = (h) => Math.cos(h);

// Liefert den Eintrittsparameter t (0..1) des Segments in die Box oder -1.
export function segmentBoxT(x1, z1, x2, z2, b, pad = 0) {
  const dx = x2 - x1, dz = z2 - z1;
  let tmin = 0, tmax = 1;
  const minX = b.minX - pad, maxX = b.maxX + pad, minZ = b.minZ - pad, maxZ = b.maxZ + pad;
  if (Math.abs(dx) < 1e-9) {
    if (x1 < minX || x1 > maxX) return -1;
  } else {
    let t1 = (minX - x1) / dx, t2 = (maxX - x1) / dx;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  if (Math.abs(dz) < 1e-9) {
    if (z1 < minZ || z1 > maxZ) return -1;
  } else {
    let t1 = (minZ - z1) / dz, t2 = (maxZ - z1) / dz;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  return tmin;
}

// Kreis aus Boxen herausschieben. Gibt korrigierte Position zurück.
export function resolveCircle(x, z, r, boxes) {
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!b.blocksMove) continue;
      const cx = clamp(x, b.minX, b.maxX);
      const cz = clamp(z, b.minZ, b.maxZ);
      const dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2);
        const push = r - d;
        x += (dx / d) * push; z += (dz / d) * push;
      } else {
        // Mittelpunkt in der Box: kürzesten Ausweg nehmen
        const l = x - b.minX, rr = b.maxX - x, t = z - b.minZ, bt = b.maxZ - z;
        const m = Math.min(l, rr, t, bt);
        if (m === l) x = b.minX - r; else if (m === rr) x = b.maxX + r;
        else if (m === t) z = b.minZ - r; else z = b.maxZ + r;
      }
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}

export function pointInRect(x, z, r) {
  return x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
}

// Einfacher deterministischer Zufall für reproduzierbare Deko
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
