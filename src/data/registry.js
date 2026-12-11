// Zentrale Liste aller Karten und Missionen. Erweiterung: Datei importieren und hier eintragen.
import kutscherhaus from './maps/kutscherhaus.js';
import prolog from './missions/prolog.js';

export const MAPS = { kutscherhaus };
export const MISSIONS = [prolog];

export const getMission = (id) => MISSIONS.find((m) => m.id === id);
