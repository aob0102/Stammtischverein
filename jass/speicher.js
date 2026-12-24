// Anmeldung, Freischaltung und gemeinsame Daten über Firebase.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, connectAuthEmulator, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch, arrayUnion, arrayRemove } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const sag = t => { $('torhinweis').textContent = t; };

function tor(name) {
  const offen = name === 'offen';
  $('tor').hidden = offen;
  for (const e of [document.querySelector('nav'), document.querySelector('footer'), $('konto')]) e.hidden = !offen;
  document.querySelectorAll('[data-tor]').forEach(e => { e.hidden = e.dataset.tor !== name; });
  if (offen) JassApp.starten(); else JassApp.beenden();
}

if (!window.JASS_CONFIG) tor('fehlt'); else start();

function start() {
  const app = initializeApp(window.JASS_CONFIG), auth = getAuth(app);
  auth.languageCode = 'de';
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (window.JASS_EMULATOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  const spieler = doc(db, 'daten', 'spieler');
  let ich = null, stand = null, namen = [], spiele = [], mitglieder = [], anfragen = [];
  let abos = [], datenAbos = [];
  const beende = liste => { liste.forEach(f => f()); liste.length = 0; };
  const fehler = e => { console.error(e); JassApp.melden(e.code === 'permission-denied' ? 'Dafür fehlt dir die Berechtigung.' : 'Das hat nicht geklappt. Bitte noch einmal versuchen.'); };

  window.JassSpeicher = {
    spielSpeichern: ({ id, ...s }) => setDoc(doc(db, 'spiele', id), { ...s, von: ich.uid }).catch(fehler),
    spielLoeschen: id => deleteDoc(doc(db, 'spiele', id)).catch(fehler),
    spielerDazu: name => setDoc(spieler, { namen: arrayUnion(name) }, { merge: true }).catch(fehler)
  };

  onAuthStateChanged(auth, u => {
    beende(abos); beende(datenAbos); ich = u; stand = null; sag('');
    if (!u) return tor('login');
    tor('laden');
    let anfrage;
    abos.push(onSnapshot(doc(db, 'mitglieder', u.uid), s => {
      const vorher = stand; stand = s.exists() ? s.data() : false;
      if (stand) { if (!vorher || vorher.admin !== stand.admin) { beende(datenAbos); lesen(); tor('offen'); } }
      else { beende(datenAbos); anfrageZeigen(); }
    }, zuFehler));
    const anfrageZeigen = () => { if (stand === false && anfrage !== undefined) { tor(anfrage ? 'warten' : 'anfrage'); if (!anfrage) $('meinName').value ||= u.displayName || ''; } };
    abos.push(onSnapshot(doc(db, 'anfragen', u.uid), { includeMetadataChanges: true }, s => { if (s.metadata.hasPendingWrites) return; anfrage = s.exists(); anfrageZeigen(); }, zuFehler));
  });
  const zuFehler = e => { console.error(e); if (!stand) { tor('laden'); sag('Die Daten konnten nicht geladen werden. Bitte die Seite neu laden.'); } };

  function lesen() {
    const wartet = {};
    const netz = (k, s) => { wartet[k] = s.metadata.hasPendingWrites; $('netz').hidden = !(Object.values(wartet).some(Boolean) && !navigator.onLine); };
    const mit = { includeMetadataChanges: true };
    datenAbos.push(
      onSnapshot(spieler, mit, s => { netz('n', s); namen = s.data()?.namen || []; JassApp.daten({ leute: namen }); zeigeMitglieder(); }, zuFehler),
      onSnapshot(collection(db, 'spiele'), mit, s => { netz('s', s); spiele = s.docs.map(d => ({ ...d.data(), id: d.id })); JassApp.daten({ spiele }); zeigeMitglieder(); }, zuFehler),
      onSnapshot(collection(db, 'mitglieder'), s => { mitglieder = s.docs.map(d => ({ uid: d.id, ...d.data() })); zeigeMitglieder(); }, zuFehler));
    if (stand.admin) datenAbos.push(onSnapshot(collection(db, 'anfragen'), s => { anfragen = s.docs.map(d => ({ uid: d.id, ...d.data() })).filter(a => a.uid !== ich.uid); zeigeMitglieder(); }, zuFehler));
    else anfragen = [];
  }

  function zeigeMitglieder() {
    if (!stand) return;
    $('konto').textContent = anfragen.length ? `Mitglieder (${anfragen.length} neu)` : 'Mitglieder';
    const knopf = (a, id, t) => `<button type="button" data-${a}="${esc(id)}">${t}</button>`;
    $('anfragen').innerHTML = stand.admin ? '<h3 style="margin-top:18px">Offene Anfragen</h3>' + (anfragen.map(a => `<div class="mit"><span>${esc(a.name)}<small>${esc(a.email)}${a.bestaetigt ? '' : ' (E-Mail nicht bestätigt, bitte nachfragen)'}</small></span>${knopf('ja', a.uid, 'Freischalten')}${knopf('nein', a.uid, 'Ablehnen')}</div>`).join('') || '<p class="klein">Keine offenen Anfragen.</p>') : '';
    const gespielt = new Set(spiele.flatMap(Jass.leuteVon)), frei = namen.filter(n => !gespielt.has(n));
    $('mitgliederliste').innerHTML = '<h3 style="margin-top:22px">Freigeschaltet</h3>' + mitglieder.sort((a, b) => a.name.localeCompare(b.name, 'de')).map(m => `<div class="mit"><span>${esc(m.name)}${m.admin ? '<small>Admin</small>' : ''}</span>${stand.admin && m.uid !== ich.uid ? knopf('admin', m.uid, m.admin ? 'Admin entziehen' : 'Zum Admin machen') + knopf('raus-mit', m.uid, 'Entfernen') : ''}</div>`).join('') +
      (frei.length ? '<h3 style="margin-top:22px">Spieler ohne Spiele</h3>' + frei.map(n => `<div class="mit"><span>${esc(n)}</span>${knopf('spieler-weg', n, 'Entfernen')}</div>`).join('') : '') ;
  }

  $('mitglieder').addEventListener('click', e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.ja) { const a = anfragen.find(x => x.uid === d.ja), b = writeBatch(db); b.set(doc(db, 'mitglieder', a.uid), { name: a.name, admin: false }); b.delete(doc(db, 'anfragen', a.uid)); b.commit().catch(fehler); }
    else if (d.nein) deleteDoc(doc(db, 'anfragen', d.nein)).catch(fehler);
    else if (d.admin) updateDoc(doc(db, 'mitglieder', d.admin), { admin: !mitglieder.find(m => m.uid === d.admin).admin }).catch(fehler);
    else if (d.rausMit) { const m = mitglieder.find(x => x.uid === d.rausMit); if (e.target.dataset.sicher) deleteDoc(doc(db, 'mitglieder', m.uid)).catch(fehler); else { e.target.dataset.sicher = 1; e.target.textContent = 'Wirklich entfernen?'; } }
    else if (d.spielerWeg) updateDoc(spieler, { namen: arrayRemove(d.spielerWeg) }).catch(fehler);
  });
  $('konto').addEventListener('click', () => { location.hash = 'mitglieder'; });
  document.querySelectorAll('.ab').forEach(b => b.addEventListener('click', () => signOut(auth)));

  const TEXTE = { 'auth/invalid-credential': 'E-Mail oder Passwort stimmt nicht.', 'auth/email-already-in-use': 'Für diese E-Mail gibt es schon ein Konto. Melde dich damit an.', 'auth/weak-password': 'Das Passwort braucht mindestens 6 Zeichen.', 'auth/invalid-email': 'Diese E-Mail-Adresse ist ungültig.', 'auth/popup-blocked': 'Der Browser hat das Google-Fenster blockiert. Bitte erlauben und noch einmal tippen.', 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/network-request-failed': 'Keine Verbindung. Bitte später noch einmal versuchen.', 'auth/too-many-requests': 'Zu viele Versuche. Bitte ein paar Minuten warten.', 'auth/unauthorized-domain': 'Diese Adresse ist in Firebase noch nicht freigegeben.' };
  const anmelden = p => { sag(''); p.catch(e => { console.error(e.code); sag(TEXTE[e.code] ?? 'Die Anmeldung hat nicht geklappt.'); }); };
  $('google').addEventListener('click', () => anmelden(signInWithPopup(auth, new GoogleAuthProvider())));
  $('mail').addEventListener('submit', e => { e.preventDefault(); anmelden(signInWithEmailAndPassword(auth, $('email').value.trim(), $('pass').value)); });
  $('neuKonto').addEventListener('click', () => { if ($('mail').reportValidity()) anmelden(createUserWithEmailAndPassword(auth, $('email').value.trim(), $('pass').value)); });
  $('vergessen').addEventListener('click', () => { if ($('email').reportValidity()) anmelden(sendPasswordResetEmail(auth, $('email').value.trim()).then(() => sag('Falls es ein Konto gibt, kommt gleich eine E-Mail zum Zurücksetzen.'))); });
  $('anfrage').addEventListener('submit', e => {
    e.preventDefault(); const name = $('meinName').value.trim(); if (!name) return;
    ich.getIdTokenResult().then(t => setDoc(doc(db, 'anfragen', ich.uid), { name, email: ich.email, bestaetigt: t.claims.email_verified === true })).catch(x => { console.error(x); sag('Die Anfrage konnte nicht gesendet werden.'); });
  });
}
