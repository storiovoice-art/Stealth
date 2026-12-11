import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || 'test-output';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true })).newPage();
await page.goto(url); await page.waitForTimeout(1200);
await page.evaluate(() => window.__app.startMission('prolog'));
await page.waitForTimeout(300);
// Foyer mit Wache und Sichtkegel
await page.evaluate(() => {
  const g = window.__game, p = g.player;
  const lenz = g.npcs.find((n) => n.id === 'lenz');
  lenz.x = 17.5; lenz.z = 12.2; lenz.heading = 0; lenz.routine = [{ to: [17.5, 12.2], wait: 999, look: 0 }]; lenz.goToRoutine(0);
  p.x = 14.5; p.z = 15.8; p.heading = Math.PI / 2;
  g.rig.dist = 10;
});
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/20-cone.png` });
// Körper liegt / wird getragen
await page.evaluate(() => {
  const g = window.__game, p = g.player;
  const k = g.npcs.find((n) => n.id === 'kurt');
  k.x = 20; k.z = 20; k.heading = 0.4; g.knockOut(k, 'ko');
  p.x = 21.5; p.z = 20.5; p.heading = -1.2; g.rig.dist = 8;
});
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/21-body.png` });
await page.evaluate(() => { const g = window.__game; g.pickUpBody(g.npcs.find((n) => n.id === 'kurt')); });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/22-carry.png` });
await browser.close();
