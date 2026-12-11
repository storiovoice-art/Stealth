// Automatischer Spieltest im Browser (Querformat, Touch-Gerät). Startet gegen einen laufenden Server.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || 'test-output';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? '✔' : '✘'} ${name} ${info}`); ok ? pass++ : fail++; };
// Spielzeit fest vorspulen (unabhängig von der Bildrate des Test-Browsers)
const wait = async (ms) => { await page.evaluate((sec) => window.__app.step(sec), ms / 1000); await page.waitForTimeout(40); };
const ev = (fn, arg) => page.evaluate(fn, arg);
const key = async (k, ms = 80) => { await page.keyboard.down(k); await wait(ms); await page.keyboard.up(k); await wait(120); };

async function start() {
  await ev(() => window.__app.startMission('prolog'));
  await wait(400);
}
// Wachen einfrieren: an Position stellen, Blickrichtung setzen, lange warten lassen
const pin = (id, x, z, h) => ev(([id, x, z, h]) => {
  const n = window.__game.npcs.find((q) => q.id === id);
  n.x = x; n.z = z; n.heading = h; n.state = 'routine'; n.susp = 0;
  n.routine = [{ to: [x, z], wait: 9999, look: h }]; n.ri = 0; n.path = null; n.arrived = true; n.waitT = 9999;
}, [id, x, z, h]);
const tp = (x, z, h = 0) => ev(([x, z, h]) => { const p = window.__game.player; p.x = x; p.z = z; p.heading = h; p.speed = 0; }, [x, z, h]);
const st = () => ev(() => {
  const g = window.__game, p = g.player;
  return { x: p.x, z: p.z, outfit: p.outfit, alert: g.alert, over: g.over, inv: p.inventory.map((i) => i.id), carrying: !!p.carrying,
    npcs: Object.fromEntries(g.npcs.map((n) => [n.id, { state: n.state, down: n.down, hidden: n.hidden, susp: +n.susp.toFixed(2), x: +n.x.toFixed(1), z: +n.z.toFixed(1), outfit: n.outfit }])),
    stats: g.stats, flags: [...g.flags], obj: g.objectives.map((o) => o.id + ':' + o.done), action: g.interaction.primary?.label, action2: g.interaction.secondary?.label };
});

await page.goto(url);
await page.waitForTimeout(1500);

// 1) Bewegung
await start();
let s0 = await st();
await page.keyboard.down('w'); await wait(1000); await page.keyboard.up('w');
let s1 = await st();
check('Spieler bewegt sich', Math.hypot(s1.x - s0.x, s1.z - s0.z) > 1, `(${s0.x.toFixed(1)},${s0.z.toFixed(1)}) -> (${s1.x.toFixed(1)},${s1.z.toFixed(1)})`);
await key('c');
check('Schleichen umschalten', await ev(() => window.__game.player.crouch));
await key('c');

// 2) Flasche aufheben und werfen -> Wache untersucht
await pin('kurt', 18, 25.5, 0);   // schaut zum Tor (weg vom Spieler)
await tp(11.6, 21.1, Math.PI);
await wait(200);
let s = await st();
check('Aktion "Aufheben" angeboten', /Aufheben/.test(s.action || ''), s.action);
await key('e');
s = await st();
check('Flasche im Inventar', s.inv.includes('flasche1'));
await wait(600);
// Richtung Kurt (Osten-Süden) zielen und werfen: Landepunkt ~9 m entfernt
await tp(12, 21.5, Math.atan2(18 - 12, 23.5 - 21.5));
await page.keyboard.down('f'); await wait(400);
await page.screenshot({ path: `${out}/10-aim.png` });
console.log('   beim Zielen:', await ev(() => ({ aiming: window.__game.player.aiming, busy: window.__game.player.busy, sel: window.__game.player.selected, inv: window.__game.player.inventory.length, proj: window.__game.projectiles.length })));
await page.keyboard.up('f'); await wait(2200);
console.log('   nach Wurf:', await ev(() => ({ inv: window.__game.player.inventory.length, proj: window.__game.projectiles.length, shards: window.__game.shards.length })));
s = await st();
check('Wurf lenkt Wache ab', s.npcs.kurt.state === 'investigate' || s.flags.includes('ablenkung'), JSON.stringify(s.npcs.kurt));
await page.screenshot({ path: `${out}/11-distract.png` });

// 3) Betäuben von hinten, Verkleidung nehmen, Körper tragen und verstecken
await pin('kurt', 5, 20.6, Math.PI);   // schaut nach Norden
await tp(5, 21.6, Math.PI);            // hinter ihm
await wait(250);
s = await st();
check('Betäuben angeboten', s.action === 'Betäuben' && s.action2 === 'Ausschalten', `${s.action} / ${s.action2}`);
await key('e');
await wait(1500);
s = await st();
check('Wache bewusstlos', s.npcs.kurt.down, JSON.stringify(s.npcs.kurt));
check('Betäubung gezählt', s.stats.kos === 1);
await page.screenshot({ path: `${out}/12-ko.png` });
s = await st();
check('Verkleiden angeboten', /Verkleiden/.test(s.action2 || ''), s.action2);
await key('q');
await wait(1700);
s = await st();
check('Spieler trägt Wachuniform', s.outfit === 'wache' && s.npcs.kurt.outfit === 'unterwaesche');
s = await st();
console.log('   vor Tragen:', s.action, '/', s.action2, 'busy', await ev(() => window.__game.player.busy));
await key('e'); await wait(700);
s = await st();
check('Körper wird getragen', s.carrying, `outfit=${s.outfit}`);
await tp(3.2, 19.6, Math.PI);
await wait(200);
s = await st();
check('Verstecken angeboten', /Verstecken/.test(s.action || ''), s.action);
await key('e'); await wait(900);
s = await st();
check('Körper versteckt', s.npcs.kurt.hidden && !s.carrying);
await page.screenshot({ path: `${out}/13-disguised.png` });

// 4) Schichtleiter Becker durchschaut die Uniform
await pin('becker', 20, 9.8, Math.PI / 2);  // im Flur, schaut nach Osten
await pin('lenz', 18, 15, 0);
await tp(23.5, 9.8, -Math.PI / 2);
await wait(3500);
s = await st();
check('Becker durchschaut Verkleidung', s.npcs.becker.state === 'alarm' || s.over, JSON.stringify(s.npcs.becker));
await page.screenshot({ path: `${out}/14-becker.png` });
await wait(3000); await page.waitForTimeout(1200);
s = await st();
const failShown = await page.locator('.fail').count();
check('Festnahme -> Mission gescheitert', s.over && failShown === 1);
await page.screenshot({ path: `${out}/15-fail.png` });

// 5) Unbefugt im Personalbereich gesehen
await start();
await pin('lenz', 17.5, 5.0, 0);
await tp(17.5, 8.2, Math.PI);
await wait(2600);
s = await st();
check('Unbefugter Lieferant wird entdeckt', s.npcs.lenz.state === 'alarm' && s.stats.spotted >= 1, JSON.stringify(s.npcs.lenz));
check('Alarmstufe Alarm', s.alert === 3 || s.over);

// 6) Körper wird gefunden
await start();
await pin('lenz', 17.5, 14.5, 0);
await pin('becker', 28.5, 14.3, 0);
await tp(17.5, 13.6, 0);
await wait(200);
await key('e'); await wait(1600);
await tp(6, 24, 0);                               // Spieler verschwindet
await pin('becker', 20.6, 15.5, -Math.PI / 2);    // Becker schaut ins Foyer
await wait(6500);
s = await st();
check('Gefundener Körper -> Suche', s.stats.bodiesFound === 1 && s.alert >= 2, `found=${s.stats.bodiesFound} alert=${s.alert} becker=${s.npcs.becker.state}`);

// 7) Durchs Fenster ins Büro, Plan stehlen, entkommen
await start();
await pin('becker', 28.5, 14.3, 0);
await pin('lenz', 10, 14, 0);
await pin('kurt', 18, 25.8, 0);
await tp(32.75, 5.7, -Math.PI / 2);
await wait(200);
s = await st();
check('Fenster klettern angeboten', /Fenster/.test(s.action || ''), s.action);
await key('e'); await wait(1500);
s = await st();
check('Im Büro angekommen', s.x < 32 && s.x > 30, `x=${s.x.toFixed(2)}`);
await page.screenshot({ path: `${out}/16-office.png` });
await tp(27.4, 5.6, Math.PI); await wait(200);
s = await st();
check('Plan nehmen angeboten', /Sicherheitsplan/.test(s.action || ''), s.action);
await key('e'); await wait(300);
s = await st();
check('Ziel Plan erfüllt', s.obj.includes('plan:true'));
await tp(8.4, 20.5, Math.PI); await wait(200);
s = await st();
check('Flucht angeboten', /Lieferwagen/.test(s.action || ''), s.action);
await key('e'); await page.waitForTimeout(1200);
const res = await page.locator('.result').count();
check('Ergebnisbildschirm', res === 1);
const rank = await page.locator('.result h2').textContent().catch(() => '');
check('Bewertung Phantom', rank === 'Phantom', rank);
await page.screenshot({ path: `${out}/17-result.png` });

// 8) Wände blenden aus
await start();
await pin('lenz', 10, 14, 0);
await tp(8, 12, 0);
await wait(800);
const faded = await ev(() => window.__game.level.fadeables.filter((f) => f.opacity < 0.5).length);
check('Verdeckende Wände durchsichtig', faded > 0, `${faded} Teile`);
await page.screenshot({ path: `${out}/18-kitchen.png` });

// 9) Touch-Knöpfe sichtbar und bedienbar
await tp(11.6, 21.1, Math.PI); await wait(300);
const btn = page.locator('.btn-action');
check('Aktionsknopf sichtbar', await btn.isVisible());
await btn.tap(); await wait(400);
s = await st();
check('Antippen hebt Flasche auf', s.inv.includes('flasche1'));
const fps = await ev(() => window.__app.fps);
console.log('FPS (Software-Rendering im Container):', fps.toFixed(1));
console.log(errors.length ? 'Konsolenfehler:\n' + errors.join('\n') : 'Keine Konsolenfehler');
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
