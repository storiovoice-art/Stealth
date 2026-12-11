// Schnelle Simulation ohne Rendering: laufen die Tagesabläufe der Wachen sauber durch?
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 915, height: 412 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
await page.waitForTimeout(1200);
const r = await page.evaluate(() => {
  const app = window.__app;
  app.startMission('prolog');
  app.paused = true;  // eigene Schleife
  const g = window.__game;
  g.playerHidden = true;
  const seen = Object.fromEntries(g.npcs.map((n) => [n.id, new Set()]));
  let nan = false, maxStuck = {};
  const last = {};
  for (const n of g.npcs) { last[n.id] = [n.x, n.z, 0]; maxStuck[n.id] = 0; }
  const fakeInput = { getMove: () => ({ x: 0, y: 0, mag: 0, run: false }), consume: () => false, held: new Set(), camDrag: 0, pinch: 0, keys: new Set() };
  for (let i = 0; i < 4800; i++) {      // 240 s
    g.update(0.05, fakeInput);
    for (const n of g.npcs) {
      seen[n.id].add(n.ri);
      if (!Number.isFinite(n.x) || !Number.isFinite(n.z)) nan = true;
      const l = last[n.id];
      if (Math.hypot(n.x - l[0], n.z - l[1]) < 0.01 && n.arrived === false) { l[2] += 0.05; maxStuck[n.id] = Math.max(maxStuck[n.id], l[2]); }
      else l[2] = 0;
      l[0] = n.x; l[1] = n.z;
    }
  }
  return { nan, alert: g.alert, visited: Object.fromEntries(g.npcs.map((n) => [n.id, `${seen[n.id].size}/${n.routine.length}`])), maxStuck,
    states: g.npcs.map((n) => n.id + ':' + n.state) };
});
console.log(JSON.stringify(r, null, 1));
console.log(errors.join('\n') || 'keine Fehler');
await browser.close();
