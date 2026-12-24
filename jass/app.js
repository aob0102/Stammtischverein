// Oberfläche. Lesen und Schreiben läuft über window.JassSpeicher (speicher.js).
const JassApp = (() => {
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const proz = q => Math.round(q * 100) + ' %';
  const heute = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const schoen = d => d.split('-').reverse().join('.');
  const leer = a => ({ art: a, slots: Array((Jass.art(a).teams || 0) * (Jass.art(a).groesse || 0)).fill(null), punkte: Array(Jass.art(a).teams || 0).fill(''), folge: [], strafe: [], sieger: null, datum: heute(), ziel: String(Jass.art(a).strafe || 1000), id: null });
  let db = { leute: [], spiele: [] }, form = leer('kreuz4'), jahr = heute().slice(0, 4), wertung = 'team', ansicht = 'bilanz', sortierung = '', wer = '', zurueck = null, uhr;

  const speicher = () => window.JassSpeicher;
  const neueId = () => crypto.randomUUID();
  const knoepfe = (liste, aktiv, attr) => liste.map(([v, t]) => `<button type="button" data-${attr}="${esc(v)}" aria-pressed="${v === aktiv}">${esc(t)}</button>`).join('');

  function zeigeForm() {
    const a = Jass.art(form.art);
    $('ftitel').textContent = form.id ? 'Spiel ändern' : 'Spiel eintragen';
    $('speichern').textContent = form.id ? 'Änderung speichern' : 'Spiel speichern';
    $('leeren').textContent = form.id ? 'Abbrechen' : 'Leeren';
    $('arten').innerHTML = knoepfe(Jass.ARTEN.map(x => [x.id, x.name]), form.art, 'art');
    $('zielbox').style.display = a.teams || a.strafe ? '' : 'none'; $('zieltext').textContent = a.strafe ? 'Verloren ab' : 'oder';
    $('eintragen').classList.toggle('aendern', !!form.id);
    $('zielwahl').innerHTML = a.teams ? knoepfe([['1000', 'Auf 1000'], ['500', 'Auf 500']], form.ziel, 'ziel') : '';
    if (a.teams) {
      $('tafel').innerHTML = `<div class="teams" style="--n:${a.teams}">` + form.punkte.map((p, i) => `<div class="team"><b>Team ${i + 1}</b>` +
        Array.from({ length: a.groesse }, (_, j) => { const k = a.groesse * i + j, n = form.slots[k]; return `<button type="button" class="slot ${n ? 'voll' : ''}" data-slot="${k}" ${n ? `aria-label="${esc(n)} entfernen"` : 'tabindex="-1"'}>${n ? esc(n) : 'Spieler'}</button>`; }).join('') +
        `<input class="pkt" id="pkt${i}" data-pkt="${i}" inputmode="numeric" maxlength="5" placeholder="0" aria-label="Gesamtpunkte Team ${i + 1}" value="${esc(p)}"><div class="sieg" id="sieg${i}"></div></div>`).join('') + '</div>';
      zeigeSieger();
    } else if (a.strafe) {
      $('tafel').innerHTML = '<ol class="platz straf">' + form.folge.map((n, i) => `<li><button type="button" class="slot voll" data-raus="${i}" aria-label="${esc(n)} entfernen">${esc(n)}</button><input class="pkt" id="straf${i}" data-straf="${i}" inputmode="numeric" maxlength="4" placeholder="0" aria-label="Strafpunkte ${esc(n)}" value="${esc(form.strafe[i])}"></li>`).join('') + (form.folge.length ? '' : '<li><span class="slot">Unten die Mitspieler antippen</span></li>') + '</ol>';
    } else {
      $('tafel').innerHTML = '<ol class="platz">' + (form.folge.length ? form.folge : ['']).map((n, i) => `<li><span>${i + 1}.</span>` + (n ? `<button type="button" class="slot voll" data-raus="${i}" aria-label="${esc(n)} entfernen">${esc(n)}</button>` : '<span class="slot">Zuerst den Sieger antippen</span>') + '</li>').join('') + '</ol>';
    }
    zeigeLeute();
    $('datum').value = form.datum; $('ziel').value = form.ziel;
  }
  function zeigeLeute() {
    const a = Jass.art(form.art), drin = a.teams ? form.slots : form.folge, voll = a.teams && !form.slots.includes(null);
    $('leute').innerHTML = db.leute.map(n => `<button type="button" data-n="${esc(n)}" ${voll || drin.includes(n) ? 'disabled' : ''}>${esc(n)}</button>`).join('') || '<p>Füge unten zuerst die Spieler hinzu.</p>';
    const vor = letztes(); $('nochmal').style.display = vor && form.art !== 'sack' && !drinnen() ? '' : 'none';
  }
  const drinnen = () => form.folge.length || form.slots.some(Boolean);
  const letztes = () => Jass.filter(db.spiele, 'alle').filter(s => s.art === form.art).at(-1);
  const zahlen = () => form.punkte.map(p => /^\d+$/.test(p) ? +p : null);
  function zeigeSieger() {
    const p = zahlen(), ok = !p.includes(null), s = ok && Jass.sieger(p, +form.ziel || 1000);
    p.forEach((w, i) => {
      const el = $('sieg' + i);
      if (s && s.offen && w >= (+form.ziel || 1000)) el.innerHTML = `<button type="button" class="erst" data-erst="${i}" aria-pressed="${form.sieger === i}">Zuerst am Ziel</button>`;
      else el.textContent = s && s.erreicht && !s.offen && s.index === i ? 'Gewonnen' : '';
    });
  }
  const sag = t => { $('hinweis').textContent = t; };

  function speichern() {
    const a = Jass.art(form.art), alt = db.spiele.find(x => x.id === form.id), s = { id: form.id || neueId(), zeit: alt ? alt.zeit : Date.now(), art: form.art, datum: form.datum };
    if (!form.datum) return sag('Bitte ein Datum eintragen.');
    if (a.teams) {
      const p = zahlen(), ziel = +form.ziel;
      if (form.slots.includes(null)) return sag('Es fehlen noch Spieler. Tipp unten auf die Namen.');
      if (p.includes(null)) return sag('Bitte die Gesamtpunkte für jedes Team eintragen.');
      if (!(ziel > 0)) return sag('Bitte ein Ziel eintragen, zum Beispiel 1000.');
      const e = Jass.sieger(p, ziel);
      if (!e.erreicht) return sag(`Noch kein Team hat ${ziel} Punkte erreicht.`);
      if (e.offen && !(form.sieger !== null && p[form.sieger] >= ziel)) return sag('Mehrere Teams sind am Ziel. Tipp an, wer zuerst dort war.');
      s.ziel = ziel; s.sieger = e.offen ? form.sieger : e.index;
      s.teams = p.map((x, i) => ({ leute: form.slots.slice(a.groesse * i, a.groesse * (i + 1)), punkte: x }));
    } else {
      if (form.folge.length < 3) return sag(a.strafe ? 'Bitte mindestens drei Spieler antippen.' : 'Bitte mindestens drei Spieler der Reihe nach antippen.');
      s.folge = [...form.folge];
      if (a.strafe) {
        const ziel = +form.ziel;
        if (!(ziel > 0)) return sag('Bitte eintragen, ab wie vielen Strafpunkten man verliert.');
        if (form.strafe.some(p => !/^\d+$/.test(p))) return sag('Bitte die Strafpunkte für jeden Spieler eintragen.');
        const z = form.folge.map((n, i) => [n, +form.strafe[i]]).sort((x, y) => x[1] - y[1]);
        if (z.at(-1)[1] < ziel) return sag(`Noch niemand hat ${ziel} Strafpunkte erreicht.`);
        s.ziel = ziel; s.folge = z.map(x => x[0]); s.strafe = z.map(x => x[1]);
      }
    }
    speicher().spielSpeichern(s);
    form = leer(form.art); sag(''); jahr = s.datum.slice(0, 4); waehle(a.teams ? 'team' : form.art);
    alles(); location.hash = 'rangliste';
    toast(alt ? 'Spiel geändert' : 'Spiel gespeichert', () => alt ? speicher().spielSpeichern(alt) : speicher().spielLoeschen(s.id));
  }
  function toast(t, rueckgaengig) {
    zurueck = rueckgaengig; $('toast').lastElementChild.hidden = !rueckgaengig; $('toast').firstElementChild.textContent = t; $('toast').hidden = false;
    clearTimeout(uhr); uhr = setTimeout(() => { $('toast').hidden = true; }, 7000);
  }

  const waehle = w => { wertung = w; ansicht = w === 'hinten' ? 'punkte' : 'bilanz'; sortierung = ''; };
  const ZONEN = {
    preis: ['Preisränge', 'Preis von Frastanzer'], mitte: ['Mittelfeld', 'Kein Preis, keine Runde'],
    abstieg: ['Abstiegszone', 'Zahlt bei der JVA'], offen: ['Noch ohne Platz', `Ab ${Jass.MIN_SPIELE} Spielen`]
  };
  function zeigeTabelle() {
    const spiele = Jass.filter(db.spiele, jahr, wertung), team = wertung === 'team', hinten = wertung === 'hinten', offiziell = hinten ? 'schnitt' : 'quote', istLiga = wertung !== 'sack' && jahr !== 'alle';
    if (!spiele.length) { $('rang').innerHTML = '<p>Noch keine Spiele in dieser Auswahl.</p>'; return; }
    const reihen = Jass.liga(spiele, hinten), laufend = jahr >= heute().slice(0, 4), meister = reihen.filter(z => z.platz === 1);
    const titel = istLiga && team ? `Jassliga ${jahr}` : `${team ? 'Kreuzjass' : Jass.art(wertung).name} ${jahr === 'alle' ? 'aller Jahre' : jahr}`;
    const spitze = meister.length ? `<p><b>${meister.map(z => esc(z.name)).join(', ')}</b> ${istLiga && !laufend ? 'ist Jahresmeister' : meister.length > 1 ? 'führen' : 'führt'}</p>` : '';
    const zahl = x => x === null ? '–' : x.toLocaleString('de-AT', { maximumFractionDigits: team ? 0 : 1 });
    const mitVz = x => (x > 0 ? '+' : x < 0 ? '−' : '') + zahl(Math.abs(x));
    // Je Spalte: Schlüssel, Überschrift, Bedeutung, Wert, Anzeige. relativ: erst ab genug Spielen vergleichbar. klein: weniger ist besser.
    const sp = (key, k, lang, wert, text = wert, mehr = {}) => ({ key, k, lang, wert, text, ...mehr });
    const schnitt = sp('schnitt', 'Ø Spiel', 'Durchschnitt pro Spiel', z => z.schnitt, z => zahl(z.schnitt), { relativ: 1, klein: !team });
    const spalten = ansicht === 'bilanz'
      ? [sp('spiele', 'Sp', 'Spiele', z => z.spiele), sp('siege', 'S', 'Siege', z => z.siege), team ? sp('nieder', 'N', 'Niederlagen', z => z.spiele - z.siege) : sp('letzter', 'L', 'Letzter Platz', z => z.letzter), sp('quote', 'Quote', 'Siegquote', z => z.quote, z => proz(z.quote), { relativ: 1 })]
      : team ? [sp('gesamt', 'Gesamt', 'Punkte gesamt', z => z.punkte, z => zahl(z.punkte)), sp('diff', 'Diff.', 'Punktedifferenz', z => z.diff, z => mitVz(z.diff)), schnitt]
        : [sp('mit', 'Sp', 'Spiele von hinten', z => z.mitPunkten), sp('gesamt', 'Gesamt', 'Strafpunkte gesamt', z => z.punkte, z => zahl(z.punkte), { klein: 1 }), schnitt];
    // Ohne gewählte Spalte gilt die offizielle Reihung. Nur dort gibt es Zonen, und nur in der Jahreswertung.
    const nach = spalten.find(s => s.key === sortierung && s.key !== offiziell);
    if (nach) {
      const v = nach.wert, unten = z => v(z) === null || (nach.relativ && !z.zaehlt);
      reihen.sort((a, b) => unten(a) - unten(b) || (nach.klein ? v(a) - v(b) : v(b) - v(a)) || a.name.localeCompare(b.name, 'de'));
      let platz = 0;
      reihen.forEach((z, n) => {
        if (!n || v(z) !== v(reihen[n - 1])) platz = n + 1;
        z.rang = unten(z) ? null : platz;
      });
    }
    const zonen = istLiga && !nach, aktiv = nach ? nach.key : offiziell;
    let zone = '';
    const zeile = z => {
      const kopf = !nach && z.zone !== zone && (zonen || z.zone === 'offen') ? `<tr class="zone ${z.zone}"><th colspan="${spalten.length + 2}" scope="rowgroup"><span>${ZONEN[z.zone][0]}</span><em>${ZONEN[z.zone][1]}</em></th></tr>` : '';
      zone = z.zone;
      const nr = nach ? z.rang : z.platz, pfeil = !nach && z.bewegung ? `<i class="${z.bewegung > 0 ? 'auf' : 'ab-'}" role="img" aria-label="${Math.abs(z.bewegung)} ${Math.abs(z.bewegung) === 1 ? 'Platz' : 'Plätze'} ${z.bewegung > 0 ? 'hinauf' : 'hinunter'}">${z.bewegung > 0 ? '▲' : '▼'}</i>` : '';
      return kopf + `<tr class="${zonen ? z.zone : nr ? 'mitte' : 'offen'}"><td><b class="platznr">${nr || '–'}</b>${pfeil}</td>` +
        `<td><strong>${esc(z.name)}</strong><span class="form" role="img" aria-label="Letzte Spiele: ${z.form.map(s => s ? 'Sieg' : 'Niederlage').join(', ')}">${z.form.map(s => `<i class="${s ? 's' : 'n'}">${s ? 'S' : 'N'}</i>`).join('')}</span>${zonen && z.zahlt ? `<span class="zahlt">${z.zahlt}</span>` : ''}</td>` +
        spalten.map(s => `<td${s.key === aktiv ? ' class="q"' : ''}>${s.text(z)}</td>`).join('') + '</tr>';
    };
    $('rang').innerHTML = `<div class="liga"><div class="ligakopf"><h3>${titel}</h3>${spitze}<small>${istLiga && laufend ? 'Zwischenstand' : 'Stand'} nach ${spiele.length} ${spiele.length === 1 ? 'Spiel' : 'Spielen'}</small></div>` +
      `<table><thead><tr><th>Pl.</th><th>Name</th>${spalten.map(s => `<th${s.key === aktiv ? ` aria-sort="${s.klein ? 'ascending' : 'descending'}"` : ''}><button type="button" data-sort="${s.key}" aria-label="Nach ${s.lang} sortieren">${s.k}</button></th>`).join('')}</tr></thead><tbody>${reihen.map(zeile).join('')}</tbody></table></div>` +
      (nach ? `<p class="sortiert">Sortiert nach ${nach.lang}.${istLiga ? ` Für Preise und Abstieg zählt ${hinten ? 'der Durchschnitt' : 'die Siegquote'}.` : ''} <button type="button" class="still" data-sort="${offiziell}">Zurück zur ${istLiga && team ? 'Liga' : 'normalen Tabelle'}</button></p>` : '') +
      (ansicht === 'punkte' ? `<p class="klein">${team ? 'Gezählt werden die Punkte deines Teams. Gesamt zeigt die Punkte wie eingetragen. Für Differenz und Durchschnitt werden Spiele auf 500 auf 1000 hochgerechnet.' : 'Strafpunkte: Weniger ist besser. Platz 1 hat den niedrigsten Durchschnitt.'}</p>` : '');
  }

  function zeigeAuswertung() {
    const jahre = [...new Set([heute().slice(0, 4), ...db.spiele.map(s => s.datum.slice(0, 4))])].sort().reverse();
    if (jahr !== 'alle' && !jahre.includes(jahr)) jahr = 'alle';
    document.querySelectorAll('.jahre').forEach(e => { e.innerHTML = knoepfe([...jahre.map(j => [j, j]), ['alle', 'Alle Jahre']], jahr, 'jahr'); });
    $('wertung').innerHTML = knoepfe([['team', 'Kreuzjass'], ['hinten', 'Von hinten'], ['sack', 'Sackjass']], wertung, 'wertung');
    $('ansicht').innerHTML = wertung === 'sack' ? '' : knoepfe(wertung === 'team' ? [['bilanz', 'Siege'], ['punkte', 'Punkte']] : [['punkte', 'Strafpunkte'], ['bilanz', 'Siege']], ansicht, 'ansicht');
    zeigeTabelle();

    const team = Jass.filter(db.spiele, jahr, 'team'), d = Jass.duos(team);
    const liste = (l, min) => l.slice(0, 8).map(x => `<div class="duo"><b>${x.leute.slice(0, -1).map(esc).join(', ')} und ${esc(x.leute.at(-1))}</b><span>${x.siege} von ${x.spiele}</span><div class="balken"><i style="width:${x.quote * 100}%"></i></div></div>`).join('') +
      `<p class="klein">Gewertet ab ${min} gemeinsamen Spielen.${l.length ? '' : ' Dafür gibt es in dieser Auswahl noch zu wenige.'}</p>`;
    $('duoliste').innerHTML = liste(d, Jass.MIN_DUO);
    $('trioliste').innerHTML = liste(Jass.trios(team), Jass.MIN_TRIO);
    if (!db.leute.includes(wer)) wer = db.leute[0] || '';
    $('wer').innerHTML = db.leute.map(n => `<option ${n === wer ? 'selected' : ''}>${esc(n)}</option>`).join('');
    const z = Jass.tabelle(team).find(x => x.name === wer), partner = d.find(x => x.leute.includes(wer)), ang = Jass.angstgegner(team, wer);
    const fakt = (l, w, r) => `<div class="fakt"><span>${l}</span><b>${w}</b><em>${r}</em></div>`;
    $('detail').innerHTML = z ? fakt('Siegquote', proz(z.quote), `${z.siege} von ${z.spiele}`) +
      fakt('Punkte pro Spiel', Math.round(z.schnitt).toLocaleString('de-AT'), `${z.punkte.toLocaleString('de-AT')}<br>gesamt`) +
      fakt('Bester Partner', partner ? esc(partner.leute.find(n => n !== wer)) : 'Noch offen', partner ? `${partner.siege} von ${partner.spiele}<br>gewonnen` : '') +
      fakt('Angstgegner', ang ? esc(ang.name) : 'Noch offen', ang ? `${ang.verloren} von ${ang.spiele}<br>verloren` : '') +
      fakt('Längste Siegesserie', z.beste, z.serie ? `aktuell ${z.serie}` : 'aktuell keine') : '<p>Noch kein Kreuzjass in dieser Auswahl.</p>';

    $('liste').innerHTML = Jass.filter(db.spiele, jahr).reverse().map(s => `<div class="spiel"><small>${schoen(s.datum)}, ${Jass.art(s.art).name}${s.teams && s.ziel !== 1000 ? `, auf ${s.ziel}` : ''}</small>` +
      (Jass.istTeam(s) ? s.teams.map((t, i) => `<div class="z ${i === s.sieger ? 'g' : ''}"><span>${t.leute.map(esc).join(' und ')}</span><span>${t.punkte}</span></div>`).join('') : s.strafe ? s.folge.map((n, i) => `<div class="z ${s.strafe[i] === s.strafe[0] ? 'g' : ''}"><span>${esc(n)}</span><span>${s.strafe[i]}</span></div>`).join('') : `<div class="z"><span>${s.folge.map((n, i) => i ? `${i + 1}. ${esc(n)}` : `<span class="g">1. ${esc(n)}</span>`).join(', ')}</span></div>`) +
      `<div class="akt"><button type="button" class="still" data-aendern="${s.id}">Ändern</button><button type="button" class="still" data-weg="${s.id}">Löschen</button></div></div>`).join('') || '<p>Noch keine Spiele.</p>';
  }
  const alles = () => { zeigeForm(); zeigeAuswertung(); };
  function seite() {
    const h = ['eintragen', 'rangliste', 'duos', 'spiele', 'mitglieder'].find(x => '#' + x === location.hash) || 'eintragen';
    document.querySelectorAll('main section').forEach(s => s.classList.toggle('on', s.id === h));
    document.querySelectorAll('#nav a').forEach(a => a.hash === '#' + h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    scrollTo(0, 0);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.art) { const alt = form; form = leer(d.art); form.datum = alt.datum; form.id = alt.id; sag(''); zeigeForm(); }
    else if (d.n) { if (Jass.art(form.art).teams) form.slots[form.slots.indexOf(null)] = d.n; else { form.folge.push(d.n); form.strafe.push(''); } sag(''); zeigeForm(); }
    else if (d.slot) { form.slots[d.slot] = null; zeigeForm(); }
    else if (d.raus) { form.folge.splice(d.raus, 1); form.strafe.splice(d.raus, 1); zeigeForm(); }
    else if (d.erst) { form.sieger = +d.erst; sag(''); zeigeSieger(); }
    else if (d.ziel) { form.ziel = d.ziel; form.sieger = null; sag(''); zeigeForm(); }
    else if (b.id === 'nochmal') { const s = letztes(); if (s.teams) form.slots = s.teams.flatMap(t => t.leute); else if (s.strafe) { form.folge = Jass.leuteVon(s).slice().sort((x, y) => x.localeCompare(y, 'de')); form.strafe = form.folge.map(() => ''); } sag(''); zeigeForm(); }
    else if (d.jahr) { jahr = d.jahr; zeigeAuswertung(); }
    else if (d.sort) { sortierung = d.sort; if (d.sort === (wertung === 'hinten' ? 'schnitt' : 'quote')) waehle(wertung); zeigeAuswertung(); }
    else if (d.ansicht) { ansicht = d.ansicht; sortierung = ''; zeigeAuswertung(); }
    else if (d.wertung) { waehle(d.wertung); zeigeAuswertung(); }
    else if (d.weg) { const alt = db.spiele.find(s => s.id === d.weg); if (form.id === d.weg) { form = leer(form.art); zeigeForm(); } speicher().spielLoeschen(d.weg); toast('Spiel gelöscht', () => speicher().spielSpeichern(alt)); }
    else if (d.aendern) {
      const s = db.spiele.find(x => x.id === d.aendern); form = leer(s.art); form.id = s.id; form.datum = s.datum;
      if (s.teams) {
        form.slots = s.teams.flatMap(t => t.leute); form.ziel = String(s.ziel);
        // Früher gab es zu sechst drei Zweierteams. Bei solchen Spielen die Punkte neu eintragen.
        if (s.teams.length === Jass.art(s.art).teams) { form.punkte = s.teams.map(t => String(t.punkte)); form.sieger = s.sieger; }
      } else { form.folge = [...s.folge]; form.strafe = s.strafe ? s.strafe.map(String) : s.folge.map(() => ''); if (s.ziel) form.ziel = String(s.ziel); }
      sag(''); zeigeForm(); location.hash = 'eintragen';
    }
  });
  $('tafel').addEventListener('input', e => { if (e.target.dataset.pkt) { form.punkte[e.target.dataset.pkt] = e.target.value.trim(); form.sieger = null; zeigeSieger(); } else if (e.target.dataset.straf) form.strafe[e.target.dataset.straf] = e.target.value.trim(); });
  $('datum').addEventListener('input', e => { form.datum = e.target.value; });
  $('ziel').addEventListener('input', e => { form.ziel = e.target.value.trim(); form.sieger = null; document.querySelectorAll('[data-ziel]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ziel === form.ziel)); if (Jass.art(form.art).teams) zeigeSieger(); });
  $('wer').addEventListener('change', e => { wer = e.target.value; zeigeAuswertung(); });
  $('speichern').addEventListener('click', speichern);
  $('leeren').addEventListener('click', () => { form = leer(form.art); sag(''); zeigeForm(); });
  const dazu = () => {
    const n = $('neu').value.trim(); if (!n) return;
    if (db.leute.some(x => x.toLowerCase() === n.toLowerCase())) return sag(n + ' gibt es schon.');
    speicher().spielerDazu(n); $('neu').value = ''; sag('');
  };
  $('dazu').addEventListener('click', dazu);
  $('neu').addEventListener('keydown', e => { if (e.key === 'Enter') dazu(); });
  $('toast').lastElementChild.addEventListener('click', () => { $('toast').hidden = true; zurueck?.(); });
  addEventListener('hashchange', seite);

  // Neue Daten vom Server. Das Formular bleibt stehen, damit beim Tippen nichts verloren geht.
  function daten(neu) {
    db = { leute: [...(neu.leute || db.leute)].sort((a, b) => a.localeCompare(b, 'de')), spiele: neu.spiele || db.spiele };
    zeigeLeute(); zeigeAuswertung();
  }
  function starten() { alles(); seite(); }
  function beenden() { db = { leute: [], spiele: [] }; form = leer('kreuz4'); alles(); document.querySelectorAll('main section').forEach(s => s.classList.remove('on')); $('toast').hidden = true; }
  return { daten, starten, beenden, melden: t => toast(t) };
})();
