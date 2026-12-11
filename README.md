# Schattengast

3D-Stealth-Spiel für Android (Querformat, komplett offline). Three.js + Vite, verpackt mit Capacitor.

**Phase 1:** Kutscherhaus der Villa Morgenrot – 3 Wachen mit Tagesablauf, Sichtkegel und Gehör,
Alarmstufen (ruhig / misstrauisch / Suche / Alarm), werfbare Flaschen, Betäuben/Ausschalten,
Körper tragen und verstecken, Verkleidung, Fenster klettern, Minimap, Mission mit Briefing und Bewertung.

## APK
Jeder Push baut über GitHub Actions eine APK. Die neueste liegt unter
**Releases → „testversion“ → `Schattengast.apk`**.

## Entwickeln
```bash
npm install
npm run dev          # im Browser testen (Tastatur: WASD, Umschalt rennen, C schleichen, E/Q Aktionen, F halten = zielen/werfen)
npm run build
npx vite preview --port 4173 &
node tests/e2e.mjs   # automatischer Spieltest (Playwright)
node tests/sim.mjs   # 4-Minuten-Simulation der Wachen-Routinen
```
Capacitor-CLI braucht Node 24.

## Erweitern
| Was | Wo |
|---|---|
| Neue Karte | `src/data/maps/<name>.js` (Räume, Wände, Möbel, Gegenstände, NPCs mit Routine) + Eintrag in `src/data/registry.js` |
| Neue Mission | `src/data/missions/<name>.js` (Briefing, Ziele, Herausforderungen) + Eintrag in `src/data/registry.js` |
| Neues Outfit / neue Zone | `src/data/outfits.js` |
| Neuer Möbel-/Deko-Typ | `src/world/props.js` |
| Neuer Gegenstand | `ITEM_TYPES` in `src/entities/Items.js` |
| KI-Verhalten | `src/entities/NPC.js` |

Alle Modelle werden prozedural aus Low-Poly-Grundformen erzeugt; `src/entities/CharacterModel.js`
kapselt die Figur, damit später CC0-glTF-Modelle (z. B. Quaternius) eingesetzt werden können.
