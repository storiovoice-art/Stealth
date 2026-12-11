// Menüs und Bildschirme (Titel, Missionsauswahl, Briefing, Pause, Ergebnis, Einstellungen)
const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Screens {
  constructor(root, app) {
    this.root = root;
    this.app = app;
  }

  show(html, cls = '') {
    this.root.innerHTML = `<div class="screen ${cls}">${html}</div>`;
    this.root.classList.add('open');
    for (const b of this.root.querySelectorAll('[data-act]')) {
      b.addEventListener('click', (e) => {
        e.preventDefault();
        this.app.sfx.play('click');
        this.app.action(b.dataset.act, b.dataset.arg);
      });
    }
  }

  hide() { this.root.innerHTML = ''; this.root.classList.remove('open'); }

  title() {
    this.show(`
      <div class="title-wrap">
        <div class="logo"><span class="logo-a">SCHATTEN</span><span class="logo-b">GAST</span></div>
        <div class="tagline">Niemand sieht dich kommen. Niemand sieht dich gehen.</div>
        <div class="menu">
          <button class="btn primary" data-act="missions">Missionen</button>
          <button class="btn" data-act="settings">Einstellungen</button>
          <button class="btn" data-act="about">Über das Spiel</button>
        </div>
        <div class="version">Phase 1 · v${this.app.version}</div>
      </div>`, 'menu-screen');
  }

  missions(list, best) {
    this.show(`
      <div class="panel wide">
        <h2>Missionen</h2>
        <div class="mission-list">
          ${list.map((m) => `
            <button class="mission-card" data-act="briefing" data-arg="${m.id}">
              <div class="mc-title">${esc(m.title)}</div>
              <div class="mc-sub">${esc(m.location)} · ${esc(m.time)}</div>
              <div class="mc-best">${best[m.id] ? `Bestwert: ${best[m.id].score} · ${esc(best[m.id].rank)}` : 'Noch nicht gespielt'}</div>
            </button>`).join('')}
          <div class="mission-card locked"><div class="mc-title">Akt 1: Die Gala</div><div class="mc-sub">Villa Morgenrot · demnächst</div></div>
        </div>
        <div class="row"><button class="btn" data-act="title">Zurück</button></div>
      </div>`, 'menu-screen');
  }

  briefing(m) {
    this.show(`
      <div class="panel wide briefing">
        <div class="brief-head"><div><div class="brief-loc">${esc(m.location)}</div><h2>${esc(m.title)}</h2></div><div class="brief-time">${esc(m.time)}</div></div>
        <div class="brief-cols">
          <div class="brief-text">
            <div class="handler">${esc(m.handler)} über Funk:</div>
            ${m.briefing.map((p) => `<p>${esc(p)}</p>`).join('')}
          </div>
          <div class="brief-side">
            <h3>Ziele</h3>
            <ul class="blist">${m.objectives.filter((o) => !o.hidden).map((o) => `<li>${esc(o.text)}</li>`).join('')}<li>Entkomme danach</li></ul>
            <h3>Herausforderungen</h3>
            <ul class="blist small">${m.challenges.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul>
            <h3>Tipps</h3>
            <ul class="blist small">${m.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="row"><button class="btn" data-act="missions">Zurück</button><button class="btn primary" data-act="start" data-arg="${m.id}">Mission starten</button></div>
      </div>`, 'menu-screen');
  }

  pause(game) {
    const ch = game.mission.challenges;
    this.show(`
      <div class="panel wide">
        <div class="pause-cols">
          <div>
            <h2>Pause</h2>
            <div class="pause-info">${esc(game.mission.title)} · ${fmtTime(game.time)}</div>
            <div class="col">
              <button class="btn primary" data-act="resume">Fortsetzen</button>
              <button class="btn" data-act="restart">Neu starten</button>
              <button class="btn" data-act="settings-ingame">Einstellungen</button>
              <button class="btn" data-act="quit">Hauptmenü</button>
            </div>
          </div>
          <div>
            <h3>Herausforderungen</h3>
            <ul class="blist small">${ch.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul>
            <h3>Steuerung</h3>
            <div class="controls-help">
              Linke Hälfte: Joystick (ganz auslenken = rennen) · Rechts wischen: Kamera drehen · Zwei Finger: Zoom ·
              Großer Knopf: Aufheben, Betäuben, Verkleiden, Tragen, Klettern · Kleiner Knopf: Alternative (z. B. Ausschalten) ·
              Werfen halten = zielen, loslassen = werfen.
            </div>
          </div>
        </div>
      </div>`, 'dim');
  }

  result(r, isBest) {
    const s = r.stats;
    this.show(`
      <div class="panel wide result">
        <div class="res-head">
          <div><div class="brief-loc">Mission abgeschlossen</div><h2>${esc(r.rank)}</h2>
          <div class="stars">${'★'.repeat(r.stars)}<span class="off">${'★'.repeat(5 - r.stars)}</span></div></div>
          <div class="score"><div class="score-num">${r.score}</div><div class="score-lbl">Punkte${isBest ? ' · Neuer Bestwert!' : ''}</div></div>
        </div>
        <div class="brief-cols">
          <div>
            <h3>Bilanz</h3>
            <table class="stats">
              <tr><td>Zeit</td><td>${fmtTime(r.time)}</td></tr>
              <tr><td>Entdeckt</td><td>${s.spotted}×</td></tr>
              <tr><td>Körper gefunden</td><td>${s.bodiesFound}</td></tr>
              <tr><td>Betäubt</td><td>${s.kos}</td></tr>
              <tr><td>Getötet</td><td>${s.kills}</td></tr>
              <tr><td>Verkleidungen</td><td>${s.disguises}</td></tr>
              <tr><td>Abgang</td><td>${esc(r.exit)}</td></tr>
            </table>
          </div>
          <div>
            <h3>Herausforderungen</h3>
            <ul class="chlist">${r.challenges.map((c) => `<li class="${c.done ? 'ok' : ''}"><span class="chk"></span>${esc(c.text)}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="row"><button class="btn" data-act="quit">Hauptmenü</button><button class="btn primary" data-act="restart">Nochmal spielen</button></div>
      </div>`, 'dim');
  }

  fail(reason) {
    this.show(`
      <div class="panel fail">
        <div class="brief-loc">Mission gescheitert</div>
        <h2>Festgenommen</h2>
        <p>${esc(reason)}</p>
        <div class="row"><button class="btn" data-act="quit">Hauptmenü</button><button class="btn primary" data-act="restart">Neu versuchen</button></div>
      </div>`, 'dim');
  }

  settings(s, back) {
    const opt = (key, val, label) => `<button class="seg ${s[key] === val ? 'on' : ''}" data-act="set" data-arg="${key}:${val}">${label}</button>`;
    this.show(`
      <div class="panel">
        <h2>Einstellungen</h2>
        <div class="setting"><span>Grafik</span><div class="segs">${opt('quality', 'niedrig', 'Niedrig')}${opt('quality', 'mittel', 'Mittel')}${opt('quality', 'hoch', 'Hoch')}</div></div>
        <div class="setting"><span>Ton</span><div class="segs">${opt('sound', true, 'An')}${opt('sound', false, 'Aus')}</div></div>
        <div class="setting"><span>Sichtkegel</span><div class="segs">${opt('cones', true, 'An')}${opt('cones', false, 'Aus')}</div></div>
        <div class="row"><button class="btn primary" data-act="${back}">Fertig</button></div>
      </div>`, back === 'pause' ? 'dim' : 'menu-screen');
  }

  about() {
    this.show(`
      <div class="panel">
        <h2>Schattengast</h2>
        <p>Du bist <b>Elster</b>, Diebin im Dienst eines kleinen Netzwerks, das den Mächtigen nimmt, was sie anderen gestohlen haben. Dein Kontakt <b>Anselm</b> führt dich per Funk.</p>
        <p>Alle Figuren, Orte und Grafiken sind eigene Entwürfe; die Low-Poly-Modelle werden im Spiel aus Grundformen erzeugt. Das Spiel läuft vollständig offline.</p>
        <p class="small">Technik: Three.js · Capacitor</p>
        <div class="row"><button class="btn primary" data-act="title">Zurück</button></div>
      </div>`, 'menu-screen');
  }
}
