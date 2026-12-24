// Reine Berechnungen, ohne Bezug zur Seite.
const Jass = (() => {
  const MIN_SPIELE = 5, MIN_DUO = 4, MIN_TRIO = 3;
  const ARTEN = [
    { id: 'kreuz4', name: 'Kreuzjass zu viert', teams: 2, groesse: 2 },
    { id: 'kreuz6', name: 'Kreuzjass zu sechst', teams: 2, groesse: 3 },
    { id: 'sack', name: 'Sackjass' },
    { id: 'hinten', name: 'Von hinten', strafe: 50 }
  ];
  const art = id => ARTEN.find(a => a.id === id);
  const istTeam = s => !!art(s.art).teams;
  // zeit: Zeitpunkt der ersten Eingabe, ordnet Spiele am selben Tag.
  // Teamspiel: {art, datum, teams:[{leute:[a,b], punkte}], sieger:index}; Einzelspiel: {art, datum, folge:[1., 2., ...]}, bei „von hinten“ dazu strafe:[Strafpunkte je Platz]
  const siegerVon = s => istTeam(s) ? s.teams[s.sieger].leute : s.strafe ? s.folge.filter((_, i) => s.strafe[i] === s.strafe[0]) : [s.folge[0]];
  const letzteVon = s => istTeam(s) ? [] : s.strafe ? s.folge.filter((_, i) => s.strafe[i] === s.strafe.at(-1)) : [s.folge.at(-1)];
  const leuteVon = s => istTeam(s) ? s.teams.flatMap(t => t.leute) : s.folge;
  const sortiert = spiele => [...spiele].sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : (a.zeit || 0) - (b.zeit || 0));
  const filter = (spiele, jahr, wertung) => sortiert(spiele).filter(s =>
    (jahr === 'alle' || s.datum.startsWith(jahr)) && (!wertung || (wertung === 'team' ? istTeam(s) : s.art === wertung)));

  // Vorschlag für den Sieger: höchste Punktzahl. offen = mehrere am Ziel, dann entscheidet, wer zuerst dort war.
  function sieger(punkte, ziel) {
    const max = Math.max(...punkte), drueber = punkte.filter(p => p >= ziel).length;
    return { index: punkte.indexOf(max), erreicht: max >= ziel, offen: drueber > 1 };
  }
  // Punkte eines Spielers: beim Kreuzjass die seines Teams, bei „von hinten“ seine Strafpunkte, beim Sackjass keine.
  const punkteVon = (s, n) => istTeam(s) ? s.teams.find(t => t.leute.includes(n)).punkte : s.strafe ? s.strafe[s.folge.indexOf(n)] : null;
  // Gereiht wird nach Siegquote, bei nachSchnitt nach den wenigsten Strafpunkten pro Spiel.
  const vergleich = nachSchnitt => (a, b) => b.zaehlt - a.zaehlt ||
    (nachSchnitt ? a.schnitt - b.schnitt || b.quote - a.quote || b.spiele - a.spiele : b.quote - a.quote || b.siege - a.siege || b.diff - a.diff);
  function tabelle(spiele, nachSchnitt) {
    const vgl = vergleich(nachSchnitt);
    const m = new Map();
    for (const s of spiele) {
      const gew = siegerVon(s), letzte = letzteVon(s);
      for (const n of leuteVon(s)) {
        const z = m.get(n) || { name: n, spiele: 0, siege: 0, serie: 0, beste: 0, letzter: 0, diff: 0, punkte: 0, gerechnet: 0, mitPunkten: 0, form: [] };
        z.spiele++;
        if (letzte.includes(n)) z.letzter++;
        if (istTeam(s)) for (const t of s.teams) z.diff += (t.leute.includes(n) ? t.punkte : -t.punkte) * 1000 / s.ziel;
        const p = punkteVon(s, n);
        // Für Differenz und Schnitt zählt jedes Spiel gleich: ein Spiel auf 500 wird auf 1000 hochgerechnet. punkte bleibt wie eingetragen.
        if (p !== null) { z.punkte += p; z.gerechnet += p * (istTeam(s) ? 1000 : art(s.art).strafe) / s.ziel; z.mitPunkten++; }
        z.form = [...z.form, gew.includes(n)].slice(-5);
        if (gew.includes(n)) { z.siege++; z.serie++; z.beste = Math.max(z.beste, z.serie); } else z.serie = 0;
        m.set(n, z);
      }
    }
    const z = [...m.values()].map(x => ({ ...x, quote: x.siege / x.spiele, schnitt: x.mitPunkten ? x.gerechnet / x.mitPunkten : null, zaehlt: x.spiele >= MIN_SPIELE }));
    z.sort((a, b) => vgl(a, b) || a.name.localeCompare(b.name, 'de'));
    z.forEach((x, i) => x.platz = !x.zaehlt ? null : i && !vgl(z[i - 1], x) ? z[i - 1].platz : i + 1);
    return z;
  }
  // Liga eines Jahres: die ersten drei bekommen Preise, die letzten drei zahlen Runden.
  // Bei weniger als sechs gewerteten Spielern haben die Preisränge Vorrang.
  const RUNDEN = ['3 Runden und 1 Runde Schnaps', '2 Runden', '1 Runde'];
  function liga(spiele, nachSchnitt) {
    const t = tabelle(spiele, nachSchnitt), n = t.filter(z => z.zaehlt).length, tag = sortiert(spiele).at(-1)?.datum;
    const vorher = new Map(tabelle(spiele.filter(s => s.datum !== tag), nachSchnitt).map(z => [z.name, z.platz]));
    return t.map((z, i) => {
      const vonHinten = n - 1 - i;
      const zone = !z.zaehlt ? 'offen' : i < 3 ? 'preis' : vonHinten < 3 ? 'abstieg' : 'mitte';
      return { ...z, zone, zahlt: zone === 'abstieg' ? RUNDEN[vonHinten] : '', bewegung: z.platz && vorher.get(z.name) ? vorher.get(z.name) - z.platz : 0 };
    });
  }
  // Duo = zwei, die im selben Team waren. Ein Dreierteam zählt daher für drei Duos.
  const paare = l => l.flatMap((a, i) => l.slice(i + 1).map(b => [a, b]));
  // Trio = ein ganzes Dreierteam beim Kreuzjass zu sechst.
  const trio = l => l.length === 3 ? [l] : [];
  function gruppen(spiele, bilden, min) {
    const m = new Map();
    for (const s of spiele.filter(istTeam)) s.teams.forEach((t, i) => {
      for (const leute of bilden([...t.leute].sort((a, b) => a.localeCompare(b, 'de')))) {
        const k = JSON.stringify(leute), d = m.get(k) || { leute, spiele: 0, siege: 0 };
        d.spiele++; if (i === s.sieger) d.siege++;
        m.set(k, d);
      }
    });
    return [...m.values()].map(d => ({ ...d, quote: d.siege / d.spiele })).filter(d => d.spiele >= min)
      .sort((a, b) => b.quote - a.quote || b.spiele - a.spiele);
  }
  const duos = spiele => gruppen(spiele, paare, MIN_DUO), trios = spiele => gruppen(spiele, trio, MIN_TRIO);
  // Angstgegner: gegen wen verliert man anteilig am öftesten (Gegner hat das Spiel gewonnen).
  function angstgegner(spiele, name) {
    const m = new Map();
    for (const s of spiele.filter(istTeam)) {
      const ich = s.teams.findIndex(t => t.leute.includes(name));
      if (ich < 0) continue;
      s.teams.forEach((t, i) => i !== ich && t.leute.forEach(g => {
        const e = m.get(g) || { name: g, spiele: 0, verloren: 0 };
        e.spiele++; if (i === s.sieger) e.verloren++;
        m.set(g, e);
      }));
    }
    return [...m.values()].filter(e => e.spiele >= MIN_DUO && e.verloren)
      .sort((a, b) => b.verloren / b.spiele - a.verloren / a.spiele || b.spiele - a.spiele)[0] || null;
  }
  return { ARTEN, MIN_SPIELE, MIN_DUO, MIN_TRIO, art, istTeam, siegerVon, letzteVon, leuteVon, filter, sieger, tabelle, liga, duos, trios, angstgegner };
})();
if (typeof module !== 'undefined') module.exports = Jass;
