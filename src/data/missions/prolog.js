// Mission: Prolog. Neue Missionen = neue Datei in diesem Ordner + Eintrag in data/registry.js
export default {
  id: 'prolog',
  title: 'Prolog: Das Kutscherhaus',
  map: 'kutscherhaus',
  location: 'Villa Morgenrot · Kutscherhaus',
  time: 'Freitag, 21:40 Uhr',
  briefing: [
    'Nächste Woche gibt Viktor Morgenrot in seiner Villa eine Gala. Unter den Gästen: drei Stadträte, die er seit Jahren erpresst.',
    'Bevor wir hineingehen, brauchen wir den Sicherheitsplan für den Abend. Er liegt im Büro des Kutscherhauses – dort sitzt Morgenrots Sicherheitsdienst.',
    'Du kommst als Lieferantin von „Feinkost Adler“. In Küche und Lager fällst du so nicht auf. Für Flur, Wachraum und Büro brauchst du eine Uniform – aber Schichtleiter Becker kennt jeden seiner Leute.',
    'Hol den Plan und verschwinde. Leise, wenn es geht. Wir sind keine Mörder, Elster.'
  ],
  handler: 'Anselm',
  start: { outfit: 'lieferant' },
  objectives: [
    { id: 'plan', text: 'Stiehl den Sicherheitsplan aus dem Büro', type: 'pickup', item: 'sicherheitsplan' },
    { id: 'flucht', text: 'Entkomme durch das Tor oder mit dem Lieferwagen', type: 'exit', requires: ['plan'], hidden: true }
  ],
  challenges: [
    { id: 'phantom', text: 'Phantom: Nie entdeckt werden' },
    { id: 'friedlich', text: 'Friedlich: Niemanden töten' },
    { id: 'unsichtbar', text: 'Spurlos: Kein Körper wird gefunden' },
    { id: 'uniform', text: 'Kleider machen Leute: Trage eine Wachuniform' },
    { id: 'ablenkung', text: 'Scherbenhaufen: Lenke eine Wache mit einer Flasche ab' },
    { id: 'kletterer', text: 'Hintereingang: Steige durch ein Fenster' }
  ],
  tips: [
    'Halte dich aus den Sichtkegeln. Geduckt bist du leiser und hinter niedrigen Möbeln verborgen.',
    'Eine geworfene Flasche lockt Wachen zum Aufprallort.',
    'Bewusstlose Körper verstecken – in Truhen oder Containern.'
  ]
};
