// Eingabe: Touch (virtueller Joystick links, Knöpfe rechts, Wischen zum Drehen der Kamera)
// und Tastatur (zum Testen am PC: WASD, Umschalt = rennen, C = schleichen, E/Q = Aktionen, F = werfen).
export class Input {
  constructor(layer) {
    this.layer = layer;
    this.move = { x: 0, y: 0 };      // -1..1, y = vorwärts
    this.keys = new Set();
    this.camDrag = 0;                // Pixel horizontal seit letztem Frame
    this.pinch = 0;
    this.pressed = new Set();        // einmalige Aktionen in diesem Frame
    this.held = new Set();
    this.joy = null;
    this.camTouches = new Map();
    this.enabled = true;
    this.buildJoystick();
    this.bind();
  }

  buildJoystick() {
    const base = document.createElement('div');
    base.className = 'joy-base';
    const knob = document.createElement('div');
    knob.className = 'joy-knob';
    base.appendChild(knob);
    this.layer.appendChild(base);
    this.joyEl = base; this.knobEl = knob;
    this.joyRadius = 60;
    this.restJoystick();
  }

  restJoystick() {
    const h = window.innerHeight;
    this.joyRest = { x: 120, y: h - 120 };
    this.placeJoy(this.joyRest.x, this.joyRest.y);
    this.knobEl.style.transform = 'translate(-50%, -50%)';
    this.joyEl.classList.remove('active');
  }

  placeJoy(x, y) { this.joyEl.style.left = x + 'px'; this.joyEl.style.top = y + 'px'; }

  bind() {
    const L = this.layer;
    L.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
    L.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
    L.addEventListener('touchend', (e) => this.onTouchEnd(e), { passive: false });
    L.addEventListener('touchcancel', (e) => this.onTouchEnd(e), { passive: false });
    // Maus (Desktop): links ziehen = Joystick, rechts ziehen = Kamera
    L.addEventListener('mousedown', (e) => {
      if (e.button === 0 && e.clientX < window.innerWidth * 0.45) this.startJoy('mouse', e.clientX, e.clientY);
      else this.camTouches.set('mouse', e.clientX);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.joy?.id === 'mouse') this.moveJoy(e.clientX, e.clientY);
      if (this.camTouches.has('mouse')) { this.camDrag += e.clientX - this.camTouches.get('mouse'); this.camTouches.set('mouse', e.clientX); }
    });
    window.addEventListener('mouseup', () => { if (this.joy?.id === 'mouse') this.endJoy(); this.camTouches.delete('mouse'); });
    L.addEventListener('wheel', (e) => { this.pinch += e.deltaY * 0.01; }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      const map = { e: 'action', ' ': 'action', q: 'action2', c: 'crouch', f: 'throw', escape: 'pause', p: 'pause', tab: 'cycle' };
      if (map[k]) { this.pressed.add(map[k]); this.held.add(map[k]); if (k === 'tab') e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      const map = { e: 'action', ' ': 'action', q: 'action2', c: 'crouch', f: 'throw' };
      if (map[k]) { this.held.delete(map[k]); this.pressed.add(map[k] + ':up'); }
    });
    window.addEventListener('resize', () => { if (!this.joy) this.restJoystick(); });
    window.addEventListener('blur', () => { this.keys.clear(); this.held.clear(); this.endJoy(); });
  }

  onTouchStart(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (!this.joy && t.clientX < window.innerWidth * 0.45) this.startJoy(t.identifier, t.clientX, t.clientY);
      else this.camTouches.set(t.identifier, t.clientX);
    }
  }

  onTouchMove(e) {
    e.preventDefault();
    const camIds = [];
    for (const t of e.touches) if (this.camTouches.has(t.identifier)) camIds.push(t);
    if (camIds.length >= 2) {
      const [a, b] = camIds;
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (this.lastPinch) this.pinch -= (d - this.lastPinch) * 0.03;
      this.lastPinch = d;
    } else this.lastPinch = 0;
    for (const t of e.changedTouches) {
      if (this.joy && t.identifier === this.joy.id) this.moveJoy(t.clientX, t.clientY);
      else if (this.camTouches.has(t.identifier) && camIds.length < 2) {
        this.camDrag += t.clientX - this.camTouches.get(t.identifier);
        this.camTouches.set(t.identifier, t.clientX);
      }
    }
  }

  onTouchEnd(e) {
    for (const t of e.changedTouches) {
      if (this.joy && t.identifier === this.joy.id) this.endJoy();
      this.camTouches.delete(t.identifier);
    }
    if (this.camTouches.size < 2) this.lastPinch = 0;
  }

  startJoy(id, x, y) {
    this.joy = { id, cx: x, cy: y };
    this.placeJoy(x, y);
    this.joyEl.classList.add('active');
    this.moveJoy(x, y);
  }

  moveJoy(x, y) {
    const j = this.joy; if (!j) return;
    let dx = x - j.cx, dy = y - j.cy;
    const d = Math.hypot(dx, dy), R = this.joyRadius;
    if (d > R) {
      // Joystick folgt dem Daumen
      j.cx += dx * (1 - R / d) ; j.cy += dy * (1 - R / d);
      this.placeJoy(j.cx, j.cy);
      dx = x - j.cx; dy = y - j.cy;
    }
    this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const m = Math.min(1, Math.hypot(dx, dy) / R);
    const dead = 0.12;
    const s = m < dead ? 0 : (m - dead) / (1 - dead);
    const a = Math.atan2(dy, dx);
    this.move.x = Math.cos(a) * s;
    this.move.y = -Math.sin(a) * s;
  }

  endJoy() {
    this.joy = null;
    this.move.x = 0; this.move.y = 0;
    this.restJoystick();
  }

  // Für UI-Knöpfe
  press(name) { this.pressed.add(name); this.held.add(name); }
  release(name) { this.held.delete(name); this.pressed.add(name + ':up'); }

  getMove() {
    let x = this.move.x, y = this.move.y;
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) y += 1;
    if (k.has('s') || k.has('arrowdown')) y -= 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    const keyboard = k.has('w') || k.has('a') || k.has('s') || k.has('d') || k.has('arrowup') || k.has('arrowdown') || k.has('arrowleft') || k.has('arrowright');
    let mag = Math.hypot(x, y);
    // Tastatur: normal gehen, mit Umschalt rennen
    if (keyboard) mag = k.has('shift') ? 1 : Math.min(mag, 0.7);
    const run = keyboard ? k.has('shift') : mag > 0.92;
    return { x, y, mag, run };
  }

  consume(name) {
    if (this.pressed.has(name)) { this.pressed.delete(name); return true; }
    return false;
  }

  endFrame() { this.pressed.clear(); this.camDrag = 0; this.pinch = 0; }

  reset() {
    this.pressed.clear(); this.held.clear(); this.keys.clear(); this.camTouches.clear();
    this.endJoy();
  }
}
