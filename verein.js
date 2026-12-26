// Alle Angaben zum Verein an einer Stelle.
// Leer lassen ('') heißt: noch offen.
// vorschau: true  zeigt offene Stellen gelb markiert.
// vorschau: false blendet offene Stellen aus (für die echte Seite).
// Nur bei der E-Mail bleibt der Hinweis 'Vereins-E-Mail folgt' stehen.
window.VEREIN = {
  vorschau: false,
  uhrzeit: '',   // z. B. 'ab 19 Uhr'
  email: '',     // sobald Domain und Postfach da sind
  foto: '',      // z. B. 'bilder/gruppe.jpg'
  obmann: '',
  adresse: '',   // Straße Nr., PLZ Ort
  zvr: '',
  // Ruhmeshalle: pro Jahr eine Zeile, neuestes Jahr zuerst.
  // Die Seite ist öffentlich, also die Sieger vorher fragen.
  // { jahr: 2026, jahresmeister: 'Name', wanderpokal: 'Name', vereinsturnier: 'Name' },
  ruhmeshalle: []
};
