// Karte: Kutscherhaus der Villa Morgenrot (Phase 1)
// Koordinaten in Metern: x nach rechts (Osten), z nach unten (Süden). Blickwinkel: 0 = Süden, PI = Norden.
//
// Aufbau einer Karte:
//  rooms      – Bereiche mit Boden und Zone (erste passende Fläche gewinnt)
//  walls      – Wandsegmente [x1,z1,x2,z2, { gaps:[[von,bis,'door'|'window']] }]
//  props      – Möbel/Deko (Typen siehe world/props.js)
//  items      – aufhebbare Gegenstände
//  containers – Verstecke für Körper
//  wardrobes  – Orte mit Verkleidung
//  exits      – Fluchtpunkte
//  npcs       – Figuren mit Tagesablauf (routine)

const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;

export default {
  id: 'kutscherhaus',
  name: 'Kutscherhaus, Villa Morgenrot',
  size: { w: 36, h: 28 },
  wallHeight: 3,
  ambience: { sky: '#1c2433', fog: '#2a3142', sun: '#ffd2a1', sunDir: [-0.55, 1, 0.45] },

  rooms: [
    { id: 'lager',   name: 'Lager',            rect: [4, 3, 13, 9],     zone: 'delivery', floor: 'concrete' },
    { id: 'kueche',  name: 'Küche',            rect: [4, 9, 13, 17],    zone: 'delivery', floor: 'tile' },
    { id: 'pause',   name: 'Aufenthaltsraum',  rect: [13, 3, 22, 8.5],  zone: 'staff',    floor: 'wood' },
    { id: 'flur',    name: 'Flur',             rect: [13, 8.5, 32, 11], zone: 'staff',    floor: 'woodDark' },
    { id: 'buero',   name: 'Büro',             rect: [22, 3, 32, 8.5],  zone: 'office',   floor: 'carpet' },
    { id: 'foyer',   name: 'Foyer',            rect: [13, 11, 22, 17],  zone: 'public',   floor: 'marble' },
    { id: 'wache',   name: 'Wachraum',         rect: [22, 11, 32, 17],  zone: 'security', floor: 'concrete' },
    { id: 'gartenN', name: 'Garten',           rect: [0, 0, 36, 3],     zone: 'garden',   floor: 'grass', outdoor: true },
    { id: 'gartenO', name: 'Garten',           rect: [32, 3, 36, 17],   zone: 'garden',   floor: 'grass', outdoor: true },
    { id: 'gartenW', name: 'Garten',           rect: [0, 3, 4, 17],     zone: 'garden',   floor: 'grass', outdoor: true },
    { id: 'hof',     name: 'Hof',              rect: [0, 17, 36, 28],   zone: 'public',   floor: 'gravel', outdoor: true }
  ],

  walls: [
    // Außenwände
    [4, 3, 32, 3,   { gaps: [[7, 8.4, 'window'], [17, 18.4, 'window'], [26, 27.4, 'window']] }],
    [4, 17, 32, 17, { gaps: [[6.5, 7.9, 'door'], [10, 11.4, 'window'], [16.8, 18.2, 'door'], [26, 27.4, 'window']] }],
    [4, 3, 4, 17,   { gaps: [[12, 13.4, 'window']] }],
    [32, 3, 32, 17, { gaps: [[5, 6.4, 'window'], [13, 14.4, 'window']] }],
    // Innenwände
    [4, 9, 13, 9,     { gaps: [[8, 9.4, 'door']] }],
    [13, 3, 13, 17,   { gaps: [[5, 6.4, 'door'], [13.5, 14.9, 'door']] }],
    [13, 8.5, 32, 8.5, { gaps: [[16.8, 18.2, 'door'], [25, 26.4, 'door']] }],
    [13, 11, 32, 11,  { gaps: [[16.8, 18.2, 'door'], [28, 29.4, 'door']] }],
    [22, 3, 22, 8.5,  {}],
    [22, 11, 22, 17,  { gaps: [[14, 15.4, 'door']] }]
  ],

  // Umfassungsmauer mit Tor (niedriger, nur Bewegung/Sicht ab Kopfhöhe)
  perimeter: { height: 2.2, gate: [16.5, 19.5] },

  props: [
    // --- Hof ---
    { type: 'van', x: 8, z: 22.5, rot: E },
    { type: 'crate', x: 11.6, z: 20.3 }, { type: 'crate', x: 12.6, z: 20.5, s: 0.8 }, { type: 'crate', x: 11.9, z: 21.3, s: 0.7 },
    { type: 'fountain', x: 18, z: 22.5, r: 1.6 },
    { type: 'tree', x: 2.5, z: 25.5 }, { type: 'tree', x: 33.5, z: 25.5, s: 1.2 }, { type: 'tree', x: 28, z: 22 }, { type: 'tree', x: 2, z: 20.5, s: 0.9 },
    { type: 'bench', x: 24, z: 25, rot: N }, { type: 'bench', x: 12, z: 25, rot: N },
    { type: 'lamppost', x: 14.5, z: 19 }, { type: 'lamppost', x: 21.5, z: 19 }, { type: 'lamppost', x: 14.5, z: 26 }, { type: 'lamppost', x: 21.5, z: 26 },
    { type: 'hedge', x: 2, z: 17, w: 4, d: 0.8, h: 1.3 },
    { type: 'hedge', x: 32.8, z: 17, w: 1.6, d: 0.8, h: 1.3 }, { type: 'hedge', x: 35.5, z: 17, w: 1, d: 0.8, h: 1.3 },
    { type: 'planter', x: 15.5, z: 17.8 }, { type: 'planter', x: 19.5, z: 17.8 },
    { type: 'hedge', x: 26.5, z: 18.1, w: 6, d: 0.7, h: 1.0 },
    // --- Garten ---
    { type: 'hedge', x: 34.2, z: 9.5, w: 1.2, d: 3.5, h: 1.2 },
    { type: 'bush', x: 33.2, z: 13.2 }, { type: 'bush', x: 35, z: 4.5 }, { type: 'bush', x: 2, z: 7 }, { type: 'bush', x: 2.2, z: 14.5 },
    { type: 'tree', x: 9, z: 1.3, s: 0.9 }, { type: 'tree', x: 20, z: 1.2, s: 0.8 }, { type: 'tree', x: 34.5, z: 1.5 }, { type: 'tree', x: 1.5, z: 1.5, s: 1.1 },
    { type: 'hedge', x: 13, z: 1.4, w: 4, d: 0.8, h: 1.1 }, { type: 'hedge', x: 28, z: 1.4, w: 5, d: 0.8, h: 1.1 },
    // --- Lager ---
    { type: 'shelf', x: 5.8, z: 3.5, w: 3, d: 0.6 }, { type: 'shelf', x: 11, z: 3.5, w: 2.6, d: 0.6 },
    { type: 'shelf', x: 4.45, z: 6.6, w: 0.6, d: 2.6, rot: 0 },
    { type: 'crate', x: 7.2, z: 7.6 }, { type: 'crate', x: 8.1, z: 7.8, s: 0.75 }, { type: 'crate', x: 7.4, z: 7.6, s: 0.6, y: 0.9 },
    // --- Küche ---
    { type: 'counter', x: 4.55, z: 13, w: 0.8, d: 6.5 },
    { type: 'counter', x: 9, z: 13, w: 2.6, d: 1.2 },
    { type: 'stove', x: 6.2, z: 16.45 }, { type: 'counter', x: 8.6, z: 16.45, w: 1.4, d: 0.8 },
    { type: 'fridge', x: 12.4, z: 9.6 }, { type: 'fridge', x: 11.6, z: 9.6 },
    { type: 'table', x: 10.5, z: 15.6, w: 1.2, d: 0.8 },
    // --- Aufenthaltsraum ---
    { type: 'locker', x: 14, z: 3.4 }, { type: 'locker', x: 14.65, z: 3.4 }, { type: 'locker', x: 15.3, z: 3.4 },
    { type: 'table', x: 19, z: 6, w: 1.8, d: 1 }, { type: 'chair', x: 18.4, z: 5.2, rot: S }, { type: 'chair', x: 19.6, z: 6.8, rot: N },
    { type: 'sofa', x: 21.35, z: 5, w: 2.2, rot: W },
    { type: 'plant', x: 21.4, z: 3.5 },
    // --- Flur ---
    { type: 'plant', x: 13.5, z: 10.5 }, { type: 'plant', x: 31.5, z: 9 }, { type: 'bench', x: 21, z: 9, rot: S, w: 1.4 },
    // --- Büro ---
    { type: 'rug', x: 27, z: 5.8, w: 4, d: 3, color: '#7a2c2c' },
    { type: 'desk', x: 27.2, z: 4.6, w: 2.4, d: 1.1 }, { type: 'chair', x: 27.2, z: 3.7, rot: S },
    { type: 'cabinet', x: 23, z: 3.4, w: 1.6 }, { type: 'cabinet', x: 31.55, z: 7.2, w: 1.4, rot: W },
    { type: 'plant', x: 31.4, z: 3.5 }, { type: 'sofa', x: 22.5, z: 6.6, w: 1.8, rot: E },
    // --- Foyer ---
    { type: 'rug', x: 17.5, z: 14.5, w: 3.2, d: 4, color: '#2c4a6e' },
    { type: 'reception', x: 20.6, z: 12.6 },
    { type: 'plant', x: 13.6, z: 16.4 }, { type: 'plant', x: 21.4, z: 16.4 },
    { type: 'sofa', x: 14.1, z: 12.6, w: 1.8, rot: E },
    // --- Wachraum ---
    { type: 'desk', x: 28.5, z: 15.9, w: 3, d: 1 }, { type: 'monitors', x: 28.5, z: 16.1 },
    { type: 'chair', x: 28.5, z: 15, rot: N },
    { type: 'locker', x: 31.55, z: 12, rot: W }, { type: 'locker', x: 31.55, z: 12.65, rot: W },
    { type: 'table', x: 24.5, z: 13.5, w: 1.4, d: 1.4 }, { type: 'chair', x: 23.6, z: 13.5, rot: E }
  ],

  items: [
    { id: 'flasche1', type: 'bottle', x: 11.6, z: 20.3, y: 0.9 },
    { id: 'flasche2', type: 'bottle', x: 8.6, z: 12.7, y: 0.95 },
    { id: 'sicherheitsplan', type: 'document', x: 27.5, z: 4.75, y: 0.8, name: 'Sicherheitsplan' }
  ],

  containers: [
    { id: 'muell', type: 'dumpster', x: 3.2, z: 18.6, rot: 0, capacity: 2, name: 'Müllcontainer' },
    { id: 'truhe', type: 'chest', x: 11.9, z: 7.9, rot: 0, capacity: 1, name: 'Wäschetruhe' },
    { id: 'gartenkiste', type: 'chest', x: 34.8, z: 7.2, rot: W, capacity: 1, name: 'Gartenkiste' }
  ],

  wardrobes: [
    { id: 'spind', x: 15.95, z: 3.4, outfit: 'wache', name: 'Spind', rot: S }
  ],

  exits: [
    { id: 'tor', x: 18, z: 27.1, label: 'Durch das Tor verschwinden' },
    { id: 'van', x: 8.4, z: 21.1, label: 'Mit dem Lieferwagen wegfahren' }
  ],

  playerStart: { x: 6.2, z: 24.8, rot: N },

  npcs: [
    {
      id: 'kurt', name: 'Kurt', role: 'Hofwache', outfit: 'wache',
      routine: [
        { to: [18, 25.8], wait: 4, look: S },
        { to: [11, 19.2], wait: 3, look: N },
        { to: [24, 19.6], wait: 2, look: W },
        { to: [34.3, 18.1], wait: 4, look: N },
        { to: [27, 24.5], wait: 2, look: S }
      ]
    },
    {
      id: 'lenz', name: 'Lenz', role: 'Hauswache', outfit: 'wache',
      routine: [
        { to: [17.5, 14.8], wait: 3, look: S },
        { to: [17.5, 9.8], wait: 0 },
        { to: [17.5, 5.6], wait: 4, look: N },
        { to: [17.5, 9.8], wait: 0 },
        { to: [30.6, 9.8], wait: 3, look: W },
        { to: [17.5, 12.5], wait: 0 },
        { to: [10.2, 14.2], wait: 3, look: W }
      ]
    },
    {
      id: 'becker', name: 'Becker', role: 'Schichtleiter', outfit: 'schichtleiter',
      seesThrough: ['wache'], vision: { range: 11 },
      routine: [
        { to: [28.5, 14.3], wait: 6, look: S },
        { to: [28.7, 9.8], wait: 1 },
        { to: [25.7, 9.6], wait: 3, look: N },
        { to: [27, 6.9], wait: 4, look: N },
        { to: [24.5, 9.7], wait: 2, look: E }
      ]
    }
  ]
};
