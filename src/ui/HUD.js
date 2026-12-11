import { Minimap } from './Minimap.js';
import { OUTFITS, ZONES, outfitAllows } from '../data/outfits.js';
import { ALERT_NAMES } from '../game/Game.js';
import { sfx } from '../core/Audio.js';

const ICONS = {
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  crouch: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.4"/><path d="M8 21l2-6-2-3 3-3h3l2 4 3 1-.6 1.8-3.6-1-1.3-2-1.5 1.7 2 2.5-1 4z"/></svg>',
  throw: '<svg viewBox="0 0 24 24"><path d="M10 2h4v3l1 2v13a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V7l1-2z"/></svg>',
  hand: '<svg viewBox="0 0 24 24"><path d="M8 11V5a1.5 1.5 0 0 1 3 0v5V3.5a1.5 1.5 0 0 1 3 0V10V5a1.5 1.5 0 0 1 3 0v8c0 4-2 8-6 8-3 0-4.5-1.5-6-4l-2.5-4.5a1.5 1.5 0 0 1 2.6-1.5z"/></svg>'
};

// Modernes HUD: Minimap, Alarmstufe, Ziele, Verkleidung, Inventar, Aktionsknöpfe.
export class HUD {
  constructor(root, game, input, callbacks) {
    this.root = root;
    this.game = game;
    this.input = input;
    this.cb = callbacks;
    this.cache = {};
    root.innerHTML = `
      <div class="hud-tl">
        <div class="minimap-wrap"><canvas class="minimap"></canvas></div>
        <div class="disguise card">
          <div class="dg-swatch"></div>
          <div class="dg-text"><div class="dg-name"></div><div class="dg-zone"></div></div>
        </div>
      </div>
      <div class="hud-tc"><div class="alert-pill"><span class="alert-dot"></span><span class="alert-text">Ruhig</span></div></div>
      <div class="hud-tr">
        <button class="btn-icon btn-pause" aria-label="Pause">${ICONS.pause}</button>
        <div class="objectives card"><div class="obj-title">Ziele</div><ul class="obj-list"></ul></div>
      </div>
      <div class="toasts"></div>
      <div class="hud-bc"><div class="inventory"></div></div>
      <div class="hud-br">
        <button class="btn-round btn-crouch" aria-label="Schleichen">${ICONS.crouch}<span>Schleichen</span></button>
        <button class="btn-round btn-throw hidden" aria-label="Werfen">${ICONS.throw}<span>Werfen</span></button>
        <button class="btn-round btn-action2 hidden"><span class="lbl"></span></button>
        <button class="btn-action hidden">${ICONS.hand}<span class="lbl"></span></button>
      </div>`;
    const $ = (s) => root.querySelector(s);
    this.el = {
      minimap: $('.minimap'), dgSwatch: $('.dg-swatch'), dgName: $('.dg-name'), dgZone: $('.dg-zone'), disguise: $('.disguise'),
      alertPill: $('.alert-pill'), alertText: $('.alert-text'), objList: $('.obj-list'), toasts: $('.toasts'), inventory: $('.inventory'),
      crouch: $('.btn-crouch'), throwBtn: $('.btn-throw'), action: $('.btn-action'), action2: $('.btn-action2'), pause: $('.btn-pause'),
      actionLbl: $('.btn-action .lbl'), action2Lbl: $('.btn-action2 .lbl')
    };
    this.minimap = new Minimap(this.el.minimap, game);
    this.bindButton(this.el.action, 'action');
    this.bindButton(this.el.action2, 'action2');
    this.bindButton(this.el.crouch, 'crouch');
    this.bindButton(this.el.throwBtn, 'throw');
    this.el.pause.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.cb.onPause?.(); });
    this.el.inventory.addEventListener('pointerdown', (e) => {
      const slot = e.target.closest('.slot');
      if (!slot) return;
      e.stopPropagation();
      const i = +slot.dataset.i;
      const it = game.player.inventory[i];
      if (it?.throwable) game.player.selected = i;
    });
  }

  bindButton(el, name) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch { /* egal */ }
      el.classList.add('down');
      sfx.ensure();
      this.input.press(name);
    });
    const up = (e) => { e.preventDefault(); el.classList.remove('down'); if (this.input.held.has(name)) this.input.release(name); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  set(key, val, fn) {
    if (this.cache[key] === val) return;
    this.cache[key] = val;
    fn(val);
  }

  toast(text, kind = 'info') {
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    d.textContent = text;
    this.el.toasts.appendChild(d);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
    setTimeout(() => d.classList.add('out'), 2600);
    setTimeout(() => d.remove(), 3100);
  }

  update() {
    const g = this.game, p = g.player, el = this.el;
    this.minimap.draw();

    // Verkleidung + Zone
    const zone = g.level.zoneAt(p.x, p.z);
    const allowed = outfitAllows(p.outfit, zone);
    const comp = p.compromised.has(p.outfit);
    this.set('dg', p.outfit + zone + allowed + comp, () => {
      const o = OUTFITS[p.outfit];
      el.dgSwatch.style.background = `linear-gradient(135deg, ${o.look.shirt} 55%, ${o.look.vest ?? o.look.pants} 55%)`;
      el.dgName.textContent = o.name + (comp ? ' · enttarnt' : '');
      el.dgZone.textContent = `${ZONES[zone]?.name ?? zone} · ${allowed ? 'befugt' : 'unbefugt'}`;
      el.disguise.classList.toggle('bad', !allowed || comp);
    });

    // Alarmstufe
    this.set('alert', g.alert, (a) => {
      el.alertText.textContent = ALERT_NAMES[a];
      el.alertPill.className = `alert-pill lvl${a}`;
      if (a >= 1 && this.prevAlert !== undefined && a > this.prevAlert) sfx.play(a === 3 ? 'alarm' : a === 2 ? 'search' : 'suspicious');
      this.prevAlert = a;
    });

    // Ziele
    const objKey = g.objectives.map((o) => `${o.id}${o.done}${o.hidden}`).join('|');
    this.set('obj', objKey, () => {
      el.objList.innerHTML = g.objectives.filter((o) => !o.hidden)
        .map((o) => `<li class="${o.done ? 'done' : ''}"><span class="chk"></span>${o.text}</li>`).join('');
    });

    // Inventar
    const invKey = p.inventory.map((i) => i.id).join(',') + ':' + p.selected;
    this.set('inv', invKey, () => {
      el.inventory.innerHTML = p.inventory.length
        ? p.inventory.map((it, i) => `<div class="slot ${i === p.selected ? 'sel' : ''} ${it.key ? 'key' : ''}" data-i="${i}"><span class="ico">${it.icon}</span><span class="nm">${it.name}</span></div>`).join('')
        : '<div class="slot empty"><span class="nm">Inventar leer</span></div>';
    });

    // Aktionen
    const ia = g.interaction;
    this.set('act', ia.primary ? ia.primary.label + (ia.primary.disabled ? '#' : '') + ia.primary.kind : '', () => {
      el.action.classList.toggle('hidden', !ia.primary);
      el.action.classList.toggle('disabled', !!ia.primary?.disabled);
      el.action.classList.toggle('takedown', ia.primary?.kind === 'takedown');
      el.actionLbl.textContent = ia.primary?.label ?? '';
    });
    this.set('act2', ia.secondary?.label ?? '', (v) => {
      el.action2.classList.toggle('hidden', !v);
      el.action2.classList.toggle('lethal', ia.secondary?.kind === 'lethal');
      el.action2Lbl.textContent = v;
    });
    const canThrow = !!p.selectedItem()?.throwable && !p.carrying;
    this.set('throw', canThrow, (v) => el.throwBtn.classList.toggle('hidden', !v));
    this.set('aim', p.aiming, (v) => el.throwBtn.classList.toggle('aiming', v));
    this.set('crouch', p.crouch, (v) => el.crouch.classList.toggle('on', v));
  }
}
