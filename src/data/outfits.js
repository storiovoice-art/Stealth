// Verkleidungen. "zones" = Bereiche, in denen man mit diesem Outfit nicht auffällt.
// Neue Outfits einfach hier ergänzen – Figuren, HUD und KI lesen nur diese Daten.

export const ZONES = {
  public:   { name: 'Öffentlich',        color: '#4caf7a' },
  delivery: { name: 'Lieferbereich',     color: '#c9a227' },
  staff:    { name: 'Personalbereich',   color: '#d9822b' },
  security: { name: 'Sicherheitsbereich', color: '#d9572b' },
  office:   { name: 'Sperrzone',         color: '#d33a3a' },
  garden:   { name: 'Privatgarten',      color: '#b0662e' }
};

export const OUTFITS = {
  lieferant: {
    name: 'Lieferant',
    desc: 'Catering „Feinkost Adler“',
    zones: ['public', 'delivery'],
    look: { shirt: '#d9822b', pants: '#3b4250', shoes: '#2b2b2b', skin: '#e0b48f', hair: '#3a2a1e',
      hat: 'cap', hatColor: '#c06a1c', vest: null, accent: '#f4f1e8' }
  },
  wache: {
    name: 'Wache',
    desc: 'Sicherheitsdienst Morgenrot',
    zones: ['public', 'delivery', 'staff', 'security', 'office', 'garden'],
    look: { shirt: '#2f4466', pants: '#1d2430', shoes: '#141414', skin: '#e0b48f', hair: '#2a1f17',
      hat: 'cap', hatColor: '#1b2333', vest: '#161c27', accent: '#d4af37' }
  },
  schichtleiter: {
    name: 'Schichtleiter',
    desc: 'Leitung Sicherheitsdienst',
    zones: ['public', 'delivery', 'staff', 'security', 'office', 'garden'],
    look: { shirt: '#4a2f2f', pants: '#1d2430', shoes: '#141414', skin: '#c99a76', hair: '#8a8a8a',
      hat: 'beret', hatColor: '#8f1d1d', vest: '#161c27', accent: '#d4af37' },
    takeable: false
  },
  unterwaesche: {
    name: 'Unterwäsche',
    desc: '',
    zones: [],
    look: { shirt: '#e8e4da', pants: '#5b6b8a', shoes: '#c99a76', skin: '#e0b48f', hair: '#2a1f17',
      hat: null, hatColor: null, vest: null, accent: '#e8e4da' },
    takeable: false
  }
};

export function outfitAllows(outfitId, zoneId) {
  const o = OUTFITS[outfitId];
  return !!o && o.zones.includes(zoneId);
}
