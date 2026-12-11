import { Engine } from './core/Engine.js';
import { Input } from './core/Input.js';
import { sfx } from './core/Audio.js';
import { Game } from './game/Game.js';
import { HUD } from './ui/HUD.js';
import { Screens } from './ui/Screens.js';
import { MISSIONS, getMission } from './data/registry.js';

const VERSION = '0.1.0';
const LS_SETTINGS = 'schattengast.settings';
const LS_BEST = 'schattengast.best';

const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* egal */ } };

class App {
  constructor() {
    this.version = VERSION;
    this.sfx = sfx;
    this.settings = load(LS_SETTINGS, { quality: 'mittel', sound: true, cones: true });
    this.best = load(LS_BEST, {});
    sfx.enabled = this.settings.sound;
    this.engine = new Engine(document.getElementById('scene'), this.settings.quality);
    this.hudRoot = document.getElementById('hud');
    this.touchLayer = document.getElementById('touch-layer');
    this.input = new Input(this.touchLayer);
    this.screens = new Screens(document.getElementById('screens'), this);
    this.game = null;
    this.mode = 'menu';
    this.paused = false;
    this.last = performance.now();
    this.fpsT = 0; this.frames = 0; this.fps = 0;
    this.startMenuScene();
    this.screens.title();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play') this.pause(); });
    window.addEventListener('pointerdown', () => sfx.ensure(), { once: true });
    requestAnimationFrame((t) => this.loop(t));
  }

  // Hintergrund im Menü: Karte mit patrouillierenden Wachen, Kamera kreist
  startMenuScene() {
    this.disposeGame();
    this.game = new Game(this.engine, MISSIONS[0], {});
    this.game.showCones = false;
    this.game.playerHidden = true;
    this.game.player.model.setVisible(false);
    this.mode = 'menu';
    this.menuT = 0;
  }

  disposeGame() {
    if (this.game) { this.game.dispose(); this.game = null; }
    this.hud = null;
    this.hudRoot.innerHTML = '';
  }

  startMission(id) {
    const m = getMission(id);
    this.missionId = id;
    this.disposeGame();
    this.input.reset();
    this.game = new Game(this.engine, m, {
      onComplete: (e) => this.onComplete(e),
      onFail: (e) => this.onFail(e)
    });
    this.game.showCones = this.settings.cones;
    this.hud = new HUD(this.hudRoot, this.game, this.input, { onPause: () => this.pause() });
    this.game.hud = this.hud;
    this.hudRoot.classList.remove('hidden');
    this.touchLayer.classList.remove('hidden');
    this.screens.hide();
    this.mode = 'play';
    this.paused = false;
    window.__game = this.game;
    setTimeout(() => this.hud?.toast('Anselm: „Hol den Plan aus dem Büro. Viel Glück, Elster.“', 'info'), 600);
  }

  pause() {
    if (this.mode !== 'play' || this.game?.over) return;
    this.paused = true;
    this.input.reset();
    this.screens.pause(this.game);
  }

  // Für automatische Tests: Spielzeit unabhängig von der Bildrate vorspulen
  step(sec, dt = 1 / 30) {
    const g = this.game;
    if (!g || this.mode !== 'play') return;
    for (let t = 0; t < sec && !g.over; t += dt) { g.update(dt, this.input); this.hud?.update(); }
  }

  // Android-Zurück-Taste: pausieren bzw. eine Ebene zurück; 'exit' = App in den Hintergrund
  onBack() {
    if (this.mode === 'play' && !this.paused && !this.game?.over) { this.pause(); return 'ok'; }
    if (this.mode === 'play' && this.paused) { this.action('resume'); return 'ok'; }
    if (this.mode === 'end') { this.action('quit'); return 'ok'; }
    if (this.mode === 'menu' && !document.querySelector('.title-wrap')) { this.screens.title(); return 'ok'; }
    return 'exit';
  }

  onComplete({ result }) {
    this.mode = 'end';
    const prev = this.best[this.missionId];
    const isBest = !prev || result.score > prev.score;
    if (isBest) { this.best[this.missionId] = { score: result.score, rank: result.rank }; save(LS_BEST, this.best); }
    this.hudRoot.classList.add('hidden');
    this.touchLayer.classList.add('hidden');
    setTimeout(() => this.screens.result(result, isBest), 400);
  }

  onFail({ reason }) {
    this.mode = 'end';
    this.hudRoot.classList.add('hidden');
    this.touchLayer.classList.add('hidden');
    setTimeout(() => this.screens.fail(reason), 900);
  }

  action(act, arg) {
    switch (act) {
      case 'title': this.screens.title(); break;
      case 'missions': this.screens.missions(MISSIONS, this.best); break;
      case 'briefing': this.screens.briefing(getMission(arg)); break;
      case 'start': this.startMission(arg); break;
      case 'resume': this.paused = false; this.screens.hide(); this.last = performance.now(); break;
      case 'restart': this.startMission(this.missionId); break;
      case 'quit':
        this.hudRoot.classList.add('hidden'); this.touchLayer.classList.add('hidden');
        this.startMenuScene(); this.screens.title(); break;
      case 'settings': this.settingsBack = 'title'; this.screens.settings(this.settings, 'title'); break;
      case 'settings-ingame': this.settingsBack = 'pause'; this.screens.settings(this.settings, 'pause'); break;
      case 'pause': this.screens.pause(this.game); break;
      case 'about': this.screens.about(); break;
      case 'set': {
        const [k, v] = arg.split(':');
        this.settings[k] = v === 'true' ? true : v === 'false' ? false : v;
        save(LS_SETTINGS, this.settings);
        if (k === 'quality') this.engine.setQuality(v);
        if (k === 'sound') sfx.enabled = this.settings.sound;
        if (k === 'cones' && this.game && this.mode === 'play') this.game.showCones = this.settings.cones;
        this.screens.settings(this.settings, this.settingsBack);
        break;
      }
    }
  }

  loop(t) {
    requestAnimationFrame((tt) => this.loop(tt));
    let dt = (t - this.last) / 1000;
    this.last = t;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);
    this.frames++; this.fpsT += dt;
    if (this.fpsT > 1) { this.fps = this.frames / this.fpsT; this.frames = 0; this.fpsT = 0; }

    const g = this.game;
    if (g) {
      if (this.mode === 'menu') {
        this.menuT += dt;
        for (const n of g.npcs) n.update(dt);
        const cx = g.mapDef.size.w / 2, cz = g.mapDef.size.h / 2;
        g.rig.yaw = this.menuT * 0.05;
        g.rig.dist = 24; g.rig.pitch = 0.85;
        g.rig.update(dt, cx, cz, null);
      } else if (this.mode === 'play' && !this.paused) {
        g.update(dt, this.input);
        this.hud?.update();
      } else if (this.mode === 'end') {
        for (const n of g.npcs) n.update(dt * 0.3);
        g.player.model.update(dt, { speed: 0, mode: 'normal' });
        g.rig.update(dt, g.player.x, g.player.z, null);
      }
    }
    this.input.endFrame();
    this.engine.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  window.__app = app;
});
