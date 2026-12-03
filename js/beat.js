/* ============================================================
   BEAT-WERKSTATT: Schlagzeug-Beats aus Hi-Hat/Becken, Bassdrum
   und Snare bauen - eigener Reiter neben der Rhythmus-Werkstatt.

   Zwei Modi (intern "easy" = Knopf "Eine Ebene", "profi" = "Zwei Ebenen";
   die Seite startet immer mit einer Ebene):
   - "profi" (zwei Ebenen): oben die Becken (Hals nach oben), unten
     Bassdrum und Snare zusammen (Hals nach unten) - wie im
     Schlagzeug-Notensatz ueblich.
   - "easy" (eine Ebene): Becken-Rhythmus, jede Note kann zusaetzlich
     Bassdrum, Snare oder beides bekommen (Akkord an einem Hals).

   Bausteine sind immer genau EINE Zaehlzeit lang. Im Sechzehntel-
   Raster gibt es je Zaehlzeit genau 16 Einsatzfolgen (jede der vier
   Sechzehntel-Stellen an/aus) - BEAT_FORMEN deckt sie alle ab. Welches
   Instrument eine Note spielt, steht nicht im Baustein, sondern in
   "inst" je Note: Note antippen schaltet weiter. So reichen wenige
   Bausteine fuer alle Kombinationen.

   Ein Platz ("slot") = { code, inst: [[...] je Teil] } - Pausen-Teile
   haben []. Instrumente: hh (Hi-Hat zu), ho (Hi-Hat offen), ride,
   crash, b (Bassdrum), s (Snare).
   Daten je Ebene als flache Liste: Platz = Takt * Schlaege + Schlag
   (Schlaege = Zaehlzeiten je Takt, beat.schlaege: 4/4, 3/4, 2/4 oder eigene x/4).

   Backbeat (Schalter): Snare auf 2 und 4 wird beim Zeichnen und
   Abspielen dazugerechnet (abgeleitet), die eingegebenen Daten bleiben
   unveraendert - Schalter aus, und alles ist wieder wie vorher.

   Abspielen: eigener Planer, der Takt fuer Takt kurz voraus auf die
   Audiouhr legt (wie das Metronom) - so wirken Aenderungen am Beat
   und am Tempo schon im naechsten Takt, ohne Neustart.
   ============================================================ */

const BEAT_FORMEN = [
    { code: 'V',    wort: 'Viertel',                         teile: [{ d: 1 }] },
    { code: 'AA',   wort: 'Zwei Achtel',                     teile: [{ d: .5 }, { d: .5 }] },
    { code: 'SSSS', wort: 'Vier Sechzehntel',                teile: [{ d: .25 }, { d: .25 }, { d: .25 }, { d: .25 }] },
    { code: 'AdS',  wort: 'Punktierte Achtel + Sechzehntel', teile: [{ d: .75 }, { d: .25 }] },
    { code: 'SAd',  wort: 'Sechzehntel + punktierte Achtel', teile: [{ d: .25 }, { d: .75 }] },
    { code: 'ASS',  wort: 'Achtel + 2 Sechzehntel',          teile: [{ d: .5 }, { d: .25 }, { d: .25 }] },
    { code: 'SSA',  wort: '2 Sechzehntel + Achtel',          teile: [{ d: .25 }, { d: .25 }, { d: .5 }] },
    { code: 'SAS',  wort: 'Sechzehntel + Achtel + Sechzehntel', teile: [{ d: .25 }, { d: .5 }, { d: .25 }] },
    { code: 'Vp',   wort: 'Viertelpause',                    teile: [{ d: 1, p: true }] },
    { code: 'pA',   wort: 'Achtelpause + Achtel',            teile: [{ d: .5, p: true }, { d: .5 }] },
    // Seltener gebraucht - erst nach "Mehr" sichtbar
    { code: 'pSS',  wort: 'Achtelpause + 2 Sechzehntel',     mehr: true, teile: [{ d: .5, p: true }, { d: .25 }, { d: .25 }] },
    { code: 'pSSS', wort: 'Sechzehntelpause + 3 Sechzehntel', mehr: true, teile: [{ d: .25, p: true }, { d: .25 }, { d: .25 }, { d: .25 }] },
    { code: 'pSA',  wort: 'Sechzehntelpause + Sechzehntel + Achtel', mehr: true, teile: [{ d: .25, p: true }, { d: .25 }, { d: .5 }] },
    { code: 'pAS',  wort: 'Sechzehntelpause + Achtel + Sechzehntel', mehr: true, teile: [{ d: .25, p: true }, { d: .5 }, { d: .25 }] },
    { code: 'pAd',  wort: 'Sechzehntelpause + punktierte Achtel',    mehr: true, teile: [{ d: .25, p: true }, { d: .75 }] },
    { code: 'pdS',  wort: 'Punktierte Achtelpause + Sechzehntel',    mehr: true, teile: [{ d: .75, p: true }, { d: .25 }] }
];
const BEAT_FORM = {};
BEAT_FORMEN.forEach(f => { BEAT_FORM[f.code] = f; });

const BEAT_BECKEN = { hh: 'Hi-Hat', ho: 'Hi-Hat offen', ride: 'Ride', crash: 'Crash' };
const BEAT_TROMMEL = { b: 'Bassdrum', s: 'Snare' };
// Ghost Note je Instrument: Marke 'g:s' (Snare leise, in Klammern) neben 's'.
// Das alte 'g' (ganze Note leise) wird beim Sortieren zu Marken fuer jedes
// Instrument der Note - alte Blaetter und Links sehen also gleich aus.
const INST_REIHE = ['crash', 'hh', 'ho', 'ride', 's', 'b'];
const BW_BPM_MIN = 20;   // langsamstes Tempo (Regler, Link, Speicher)
const BW_GHOST = 0.3;   // Lautstaerke einer Ghost Note im Verhaeltnis
function instSortieren(liste) {
    const l = [...new Set(liste)];
    const echte = l.filter(x => INST_REIHE.includes(x))
        .sort((a, b) => INST_REIHE.indexOf(a) - INST_REIHE.indexOf(b));
    return echte.concat(echte.filter(x => l.includes('g') || l.includes('g:' + x)).map(x => 'g:' + x));
}
function istGhostMarke(x) { return x === 'g' || String(x).startsWith('g:'); }
function echteInst(inst) { return inst.filter(x => !istGhostMarke(x)); }
function ghostMarken(inst) { return inst.filter(istGhostMarke); }
function istGhost(inst, x) { return inst.includes('g') || inst.includes('g:' + x); }
/* Ghost fuer ein Instrument der Note an/aus (andere bleiben, wie sie sind). */
function ghostUmschalten(inst, x) {
    const l = instSortieren(inst);
    return l.includes('g:' + x) ? l.filter(y => y !== 'g:' + x) : instSortieren([...l, 'g:' + x]);
}

/* Einsaetze eines Bausteins: [{ k (Sechzehntel-Stelle 0-3), teil }] */
function formEinsaetze(code) {
    const r = [];
    let v = 0;
    BEAT_FORM[code].teile.forEach((t, i) => {
        if (!t.p) r.push({ k: Math.round(v * 4), teil: i });
        v += t.d;
    });
    return r;
}
const FORM_NACH_MUSTER = {};
BEAT_FORMEN.forEach(f => { FORM_NACH_MUSTER[formEinsaetze(f.code).map(e => e.k).join(',')] = f.code; });

/* Platz <-> Karte { Sechzehntel-Stelle -> Instrumente }. Ueber die Karte
   lassen sich Plaetze zusammenlegen (Easy <-> zwei Ebenen) und Einsaetze
   ergaenzen (Backbeat) - der passende Baustein ergibt sich von selbst. */
function platzKarte(slot) {
    const m = new Map();
    if (!slot || !BEAT_FORM[slot.code]) return m;
    formEinsaetze(slot.code).forEach(e => {
        const inst = (slot.inst[e.teil] || []).slice();
        if (inst.length) m.set(e.k, inst);
    });
    return m;
}
function platzAusKarte(m) {
    const ks = [...m.keys()].filter(k => m.get(k) && m.get(k).length).sort((a, b) => a - b);
    if (!ks.length) return null;
    const code = FORM_NACH_MUSTER[ks.join(',')];
    const inst = BEAT_FORM[code].teile.map(() => []);
    formEinsaetze(code).forEach(e => { inst[e.teil] = instSortieren(m.get(e.k)); });
    return { code, inst };
}

/* Kurzschreibweise fuer Vorlagen: bp('AA', 'hh') = alle Noten Hi-Hat,
   bp('AdS', 'b', 's') = je Note eigenes Instrument (oder Liste). */
function bp(code, ...noten) {
    let n = 0;
    const alle = noten.length === 1;
    return {
        code,
        inst: BEAT_FORM[code].teile.map(t => {
            if (t.p) return [];
            const x = alle ? noten[0] : noten[n];
            n++;
            return instSortieren([].concat(x));
        })
    };
}
function viermal(slot) { return [slot, slot, slot, slot]; }

/* Vorlagen: je ein Takt (4 Plaetze) pro Ebene, wird in alle Takte
   kopiert. Easy-Fassung wird daraus zusammengelegt. */
const BEAT_VORLAGEN = [
    { name: 'Grundbeat (Rock)', backbeat: true,
      oben: viermal(bp('AA', 'hh')), unten: [bp('V', 'b'), null, bp('V', 'b'), null] },
    { name: 'Rock mit „3 und“', backbeat: true,
      oben: viermal(bp('AA', 'hh')), unten: [bp('V', 'b'), null, bp('AA', 'b'), null] },
    { name: 'Four on the Floor (Disco)', backbeat: true,
      oben: viermal(bp('AA', 'hh', 'ho')), unten: viermal(bp('V', 'b')) },
    { name: 'Halftime (Snare auf 3)', backbeat: false,
      oben: viermal(bp('AA', 'hh')), unten: [bp('V', 'b'), null, bp('V', 's'), null] },
    { name: 'Funky Sechzehntel', backbeat: true,
      oben: viermal(bp('SSSS', 'hh')), unten: [bp('AdS', 'b'), null, bp('pA', 'b'), null] },
    { name: 'Ride mit Crash auf 1', backbeat: true,
      oben: [bp('AA', 'crash', 'ride'), bp('AA', 'ride'), bp('AA', 'ride'), bp('AA', 'ride')],
      unten: [bp('V', 'b'), null, bp('AdS', 'b'), null] },
    { name: 'Bass punktiert + Snare-Sechzehntel', backbeat: false,
      oben: viermal(bp('AA', 'hh')), unten: [bp('AdS', 'b', 's'), bp('V', 's'), bp('AdS', 'b', 's'), bp('V', 's')] }
];

/* ---------- Zustand ---------- */
const BEAT_SCHLUESSEL = 'rw-beat';
const BEAT_TAKTE_MAX = 8;
const beat = {
    titel: '', modus: 'easy', takte: 2, schlaege: 4, backbeat: true, bpm: 90,
    oben: [], unten: [], easy: [],
    zaehlzeiten: true, farbe: false, metronom: false,
    stumm: { becken: false, bass: false, snare: false },
    stift: { becken: 'hh', trommel: 'b', dazu: '' },
    mehr: false,
    // Wie in der Rhythmus-Werkstatt: Takte je Zeile (0 = so viele, wie
    // passen), jede Zeile als eigene Uebung, Durchgaenge (ab 2 mit
    // Wiederholungszeichen), Loop = nach dem Ende wieder von vorn.
    proZeile: 0, alsUebung: false, durchgaenge: 1, loop: true,
    // wie in allen Werkstaetten: Einzaehltakte und Groesse des Notenbilds (%)
    vorlauf: 0, groesse: 100
};
let bwMetro = null;   // Metronom-Kasten der Spieler-Leiste (js/spieler.js)
/* Loop-Bereich {von, bis} (Taktnummern): Takt im Notenbild antippen -
   nur dieser Teil wird abgespielt. Nicht gespeichert. */
let bwLoopAuswahl = null;
let bwAnzeigeProZeile = 4;   // zuletzt gezeichnete Takte je Zeile (fuer "Als Uebung" im auto-Modus)
let bwAktiv = { ebene: 'oben', platz: 0 };
let bwGhostModus = false;
let bwSelbst = false;   // Vorspielen aus: nur Metronom + Mitlesen (nicht gespeichert)
let bwOffenModus = false;   // an: Hi-Hat antippen = offen/zu (nicht gespeichert)
/* Hi-Hat zu <-> offen; andere Becken bleiben, ohne Becken kommt eine offene dazu */
function hiHatOeffnen(note) {
    if (note.includes('hh')) return note.map(x => x === 'hh' ? 'ho' : x);
    if (note.includes('ho')) return note.map(x => x === 'ho' ? 'hh' : x);
    return null;
}
let bwTaktartEigen = false;   // Auswahl steht auf "Eigene…" (auch bei 4, 3 oder 2)   // an: Note antippen = Ghost Note an/aus (nicht gespeichert)
const bwZuletzt = {};   // zuletzt gesetzter Baustein je Ebene (fuer "Auffuellen")

function bwDaten(ebene) { return beat[ebene]; }
function bwEbenen() { return beat.modus === 'easy' ? ['easy'] : ['oben', 'unten']; }
const BW_SCHLAEGE_MAX = 12;
function bwS() { return beat.schlaege; }
function bwPlaetze() { return beat.takte * bwS(); }
/* Backbeat: bei geraden Taktarten jede gerade Zaehlzeit (2, 4, 6 ...),
   im 3/4-Takt 2 und 3 (wie im Walzer-/Ballade-Beat), sonst 2, 4, ... */
function bwBackbeatSchlaege() {
    const S = bwS();
    if (S === 3) return [1, 2];
    const r = [];
    for (let i = 1; i < S; i += 2) r.push(i);
    return r;
}
function bwBackbeatText() {
    const z = bwBackbeatSchlaege().map(i => i + 1);
    return z.length > 1 ? z.slice(0, -1).join(', ') + ' und ' + z[z.length - 1] : String(z[0] || '–');
}
/* Vorlagen sind 4/4-Muster: Schlag s eines Takts nimmt Muster-Platz s % 4. */
function bwMusterPlatz(p) { return (p % bwS()) % 4; }

function platzGueltig(slot) {
    if (!slot || typeof slot !== 'object' || !BEAT_FORM[slot.code] || !Array.isArray(slot.inst)) return null;
    const f = BEAT_FORM[slot.code];
    if (slot.inst.length !== f.teile.length) return null;
    return { code: slot.code, inst: f.teile.map((t, i) => t.p ? [] : instSortieren(Array.isArray(slot.inst[i]) ? slot.inst[i] : [])) };
}
function beatLaden() {
    try {
        const x = JSON.parse(localStorage.getItem(BEAT_SCHLUESSEL) || 'null');
        if (!x || typeof x !== 'object') return false;
        // Modus wird nicht uebernommen: die Seite startet immer mit einer Ebene
        beat.takte = Math.max(1, Math.min(BEAT_TAKTE_MAX, Math.round(Number(x.takte) || 2)));
        beat.bpm = Math.max(BW_BPM_MIN, Math.min(200, Math.round(Number(x.bpm) || 90)));
        beat.schlaege = Math.max(1, Math.min(BW_SCHLAEGE_MAX, Math.round(Number(x.schlaege) || 4)));
        ['backbeat', 'zaehlzeiten', 'farbe', 'metronom', 'mehr', 'alsUebung', 'loop', 'fit'].forEach(k => { if (typeof x[k] === 'boolean') beat[k] = x[k]; });
        beat.proZeile = Math.max(0, Math.min(BEAT_TAKTE_MAX, Math.round(Number(x.proZeile) || 0)));
        beat.durchgaenge = Math.max(1, Math.min(10, Math.round(Number(x.durchgaenge) || 1)));
        beat.vorlauf = Math.max(0, Math.min(VORLAUF_MAX_TAKTE, Math.round(Number(x.vorlauf) || 0)));
        beat.groesse = Math.max(60, Math.min(300, Math.round(Number(x.groesse) || 100)));
        ['oben', 'unten', 'easy'].forEach(eb => {
            beat[eb] = Array.isArray(x[eb]) ? x[eb].slice(0, BEAT_TAKTE_MAX * BW_SCHLAEGE_MAX).map(platzGueltig) : [];
        });
        if (typeof x.titel === 'string') beat.titel = x.titel.slice(0, 80);
        if (x.stumm) Object.keys(beat.stumm).forEach(k => { beat.stumm[k] = !!x.stumm[k]; });
        if (x.stift) {
            if (BEAT_BECKEN[x.stift.becken]) beat.stift.becken = x.stift.becken;
            if (['b', 's', 'w'].includes(x.stift.trommel)) beat.stift.trommel = x.stift.trommel;
            if (['', 'b', 's', 'bs'].includes(x.stift.dazu)) beat.stift.dazu = x.stift.dazu;
        }
        return true;
    } catch (e) { return false; }
}
function beatSpeichern() {
    try { localStorage.setItem(BEAT_SCHLUESSEL, JSON.stringify(beat)); } catch (e) { /* privates Fenster - dann eben nicht */ }
    if (bwVerlauf) bwVerlauf.merken();
}
/* Strg+Z: Inhalt des Beats (Noten, Takte, Taktart, Modus, Backbeat) samt
   bwTaktRest - Tempo, Titel und Anzeige-Schalter gehoeren nicht dazu. */
let bwVerlauf = null;
function bwVerlaufStand() {
    return JSON.stringify([beat.modus, beat.takte, beat.schlaege, beat.backbeat, beat.oben, beat.unten, beat.easy, bwTaktRest]);
}
function bwVerlaufSetzen(text) {
    const [modus, takte, schlaege, backbeat, oben, unten, easy, rest] = JSON.parse(text);
    Object.assign(beat, { modus, takte, schlaege, backbeat, oben, unten, easy });
    Object.assign(bwTaktRest, rest);
    bwTaktartEigen = ![4, 3, 2].includes(beat.schlaege);
    bwAenderung();
}

/* Platz mit Backbeat: auf Schlag 2 und 4 (Index 1 und 3) der Trommel-Ebene
   (bzw. der Easy-Ebene) kommt auf die Zaehlzeit eine Snare dazu. Aus einer
   Pause wird dabei ein Einsatz, aus einem leeren Platz eine Snare-Viertel.
   auto: Teil-Nummer(n), deren Snare automatisch dazukam (blasser im Editor). */
function abgeleitet(ebene, platz) {
    const slot = bwDaten(ebene)[platz] || null;
    const schlag = platz % bwS();
    if (!beat.backbeat || ebene === 'oben' || !bwBackbeatSchlaege().includes(schlag)) return slot;
    const m = platzKarte(slot);
    const vorher = m.get(0) || [];
    if (vorher.includes('s')) return slot;
    m.set(0, instSortieren([...vorher, 's']));
    const neu = platzAusKarte(m);
    neu.auto = [formEinsaetze(neu.code).find(e => e.k === 0).teil];
    return neu;
}

/* Instrumente fuer einen frisch gesetzten Baustein - je nach "Stift". */
const BEAT_DAZU = { '': [], b: ['b'], s: ['s'], bs: ['b', 's'] };
function stiftInst(ebene, code) {
    let n = 0;
    return BEAT_FORM[code].teile.map(t => {
        if (t.p) return [];
        const i = n++;
        if (ebene === 'oben') return [beat.stift.becken];
        if (ebene === 'unten') return beat.stift.trommel === 'w' ? [i % 2 ? 's' : 'b'] : [beat.stift.trommel];
        return instSortieren([beat.stift.becken, ...(i === 0 ? BEAT_DAZU[beat.stift.dazu] : [])]);
    });
}
/* Note antippen: naechstes Instrument.
   oben: Hi-Hat -> offen -> Ride -> Crash; unten: Bass -> Snare -> beides;
   easy: Becken bleibt, dazu nichts -> Bass -> Snare -> beides. */
function instWeiter(ebene, inst) {
    return instSortieren([...instWeiterOhneGhost(ebene, echteInst(inst)), ...ghostMarken(inst)]);
}
function instWeiterOhneGhost(ebene, inst) {
    const hatB = inst.includes('b'), hatS = inst.includes('s');
    if (ebene === 'oben') {
        const reihe = Object.keys(BEAT_BECKEN);
        return [reihe[(reihe.indexOf(inst[0]) + 1) % reihe.length]];
    }
    if (ebene === 'unten') {
        if (hatB && !hatS) return ['s'];
        if (!hatB && hatS) return ['b', 's'];
        return ['b'];
    }
    const becken = inst.filter(x => BEAT_BECKEN[x]);
    const dazu = !hatB && !hatS ? ['b'] : hatB && !hatS ? ['s'] : !hatB && hatS ? ['b', 's'] : [];
    return instSortieren([...(becken.length ? becken : [beat.stift.becken]), ...dazu]);
}

/* ============================================================
   NOTENSCHRIFT (Schlagzeug)
   Fuenf Linien bei y = 0, 8, 16, 24, 32. Lage der Instrumente wie im
   ueblichen Drum-Notensatz: Bassdrum 1. Zwischenraum, Snare 3.
   Zwischenraum, Ride auf der obersten Linie, Hi-Hat darueber,
   Crash auf der Hilfslinie. Becken mit x-Kopf.
   Abstaende zeitgetreu (ein Sechzehntel = BW_ZEIT/4), damit beide
   Ebenen genau untereinander stehen.
   ============================================================ */
const BW_Y = { crash: -8, hh: -4, ho: -4, ride: 0, s: 12, b: 28 };
const BW_LINIEN = [0, 8, 16, 24, 32];
const BW_ZEIT = 72, BW_SCHLAG = 84, BW_EINRUECK = 12;
const BW_HALS = 26, BW_BALKEN = 4.5;
// Pausen der oberen Ebene sitzen hoch (ueber der obersten Linie), damit sie
// nicht an Snare/Bassdrum der unteren Ebene stossen.
const BW_PAUSE_Y = { oben: -14, unten: 26, easy: 14 };
const BW_ANZEIGE_SKALA = 1.3;

function bwPause(px, d, Y) {
    const t = 'currentColor';
    if (d >= 1) {
        return `<path d="M${px - 5} ${Y - 15} L${px + 4} ${Y - 5.5} L${px - 4} ${Y + 1} L${px + 5} ${Y + 10.5}" fill="none" stroke="${t}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/>` +
               `<path d="M${px + 5} ${Y + 10.5} c -7 -3.5 -11 2 -5.5 7.5" fill="none" stroke="${t}" stroke-width="3" stroke-linecap="round"/>`;
    }
    if (d <= 0.25) {
        return `<path d="M${px + 5} ${Y - 11} L${px - 4} ${Y + 12}" stroke="${t}" stroke-width="2.5" stroke-linecap="round" fill="none"/>` +
               `<circle cx="${px}" cy="${Y - 9}" r="3.2" fill="${t}"/><circle cx="${px - 3.5}" cy="${Y}" r="3.2" fill="${t}"/>`;
    }
    return `<path d="M${px + 4} ${Y - 10} L${px - 3} ${Y + 10}" stroke="${t}" stroke-width="2.5" stroke-linecap="round" fill="none"/>` +
           `<circle cx="${px - 1}" cy="${Y - 8}" r="3.2" fill="${t}"/>` +
           (d > 0.5 ? `<circle cx="${px + 8}" cy="${Y - 5}" r="2.6" fill="${t}"/>` : '');
}

function bwKopf(px, y, inst, auto) {
    const art = inst === 'b' ? 'bass' : inst === 's' ? 'snare' : 'becken';
    const kl = `bw-kopf bw-${art}${auto ? ' bw-auto' : ''}`;
    if (art === 'becken') {
        return `<path class="${kl}" d="M${px - 4.5} ${y - 4.5} L${px + 4.5} ${y + 4.5} M${px + 4.5} ${y - 4.5} L${px - 4.5} ${y + 4.5}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
    }
    return `<ellipse class="${kl}" cx="${px}" cy="${y}" rx="6.2" ry="4.5" transform="rotate(-18 ${px} ${y})" fill="currentColor"/>`;
}

/* Eine Stimme (ein Platz = eine Zaehlzeit) ab x0. richtung 'auf' = Haelse
   nach oben (Becken, Easy), 'ab' = nach unten (Bassdrum/Snare).
   Liefert SVG-Teile und Tippflaechen je Note (data-k = Sechzehntel-Stelle). */
function bwStimme(slot, x0, richtung, pauseY) {
    const teile = [], treffer = [];
    const auf = richtung === 'auf';
    const noten = [];
    let v = 0;
    BEAT_FORM[slot.code].teile.forEach((t, i) => {
        const px = x0 + BW_EINRUECK + v * BW_ZEIT;
        const k = Math.round(v * 4);
        v += t.d;
        const inst = t.p ? [] : (slot.inst[i] || []);
        const echte = echteInst(inst);
        const ghost = echte.filter(x => istGhost(inst, x));
        if (!echte.length) { teile.push(bwPause(px, t.d, pauseY)); noten.push(null); return; }
        const ys = echte.map(x => BW_Y[x]);
        noten.push({ px, k, d: t.d, teil: i, inst: echte, ghost, oben: Math.min(...ys), unten: Math.max(...ys), auto: (slot.auto || []).includes(i) });
    });

    // Balkengruppen: aufeinanderfolgende Achtel/Sechzehntel, Pause trennt
    const gruppen = [];
    let g = [];
    noten.forEach(n => {
        if (n && n.d <= 0.75) { g.push(n); return; }
        if (g.length) gruppen.push(g);
        g = [];
        if (n) gruppen.push([n]);
    });
    if (g.length) gruppen.push(g);

    gruppen.forEach(gr => {
        const spitze = auf ? Math.min(...gr.map(n => n.oben)) - BW_HALS : Math.max(...gr.map(n => n.unten)) + BW_HALS;
        gr.forEach(n => {
            // Hals buendig mit dem Kopfrand (Kopf reicht bis x±5,9), sonst steht er seitlich ueber
            n.hx = auf ? n.px + 4.6 : n.px - 4.6;
            n.inst.forEach(x => {
                const y = BW_Y[x];
                if (x === 'crash') teile.push(`<line x1="${n.px - 9}" y1="${y}" x2="${n.px + 9}" y2="${y}" stroke="currentColor" stroke-width="1.3"/>`);
                teile.push(bwKopf(n.px, y, x, n.auto && x === 's'));
                if (n.ghost.includes(x)) {
                    // Ghost Note: Kopf in runden Klammern
                    teile.push(`<path class="bw-klammer" d="M${n.px - 8} ${y - 5.5} q -3.6 5.5 0 11 M${n.px + 8} ${y - 5.5} q 3.6 5.5 0 11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`);
                }
                if (n.d > 0.5 && n.d < 1) {
                    const aufLinie = Math.abs(y / 8 - Math.round(y / 8)) < 0.01;
                    teile.push(`<circle cx="${n.px + (n.ghost.length ? 13.5 : 11)}" cy="${aufLinie ? y - 4 : y}" r="2.4" fill="currentColor"/>`);
                }
            });
            // Hals nach oben beginnt beim untersten Kopf: bei einem Becken-Kreuz
            // an dessen rechtem oberen Arm (sonst ragt er unten durchs Kreuz),
            // bei einem runden Kopf in der Mitte.
            const untenKreuz = n.inst.filter(x => BW_Y[x] === n.unten).every(x => BEAT_BECKEN[x]);
            const von = auf ? (untenKreuz ? n.unten - 4.5 : n.unten) : n.oben;
            teile.push(`<line x1="${n.hx}" y1="${von}" x2="${n.hx}" y2="${spitze}" stroke="currentColor" stroke-width="2.2" stroke-linecap="butt"/>`);
            if (n.inst.includes('ho')) {
                const oy = auf ? spitze - 8 : n.oben - 12;
                teile.push(`<circle cx="${n.px}" cy="${oy}" r="3.3" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
            }
            treffer.push({ k: n.k, x0: n.px - 9, x1: n.px + 9, y0: n.oben - 9, y1: n.unten + 9,
                koepfe: n.inst.map(x => ({ x, y: BW_Y[x] })) });
        });
        const y1 = auf ? spitze : spitze - BW_BALKEN;       // erster Balken
        const y2 = auf ? spitze + 7 : spitze - BW_BALKEN - 7; // zweiter (Sechzehntel)
        if (gr.length >= 2) {
            const a = gr[0].hx, b = gr[gr.length - 1].hx;
            teile.push(`<rect x="${a - 1.1}" y="${y1}" width="${b - a + 2.2}" height="${BW_BALKEN}" fill="currentColor"/>`);
            for (let i = 0; i < gr.length; i++) {
                if (gr[i].d > 0.25) continue;
                const rechts = i < gr.length - 1 && gr[i + 1].d <= 0.25;
                const links = i > 0 && gr[i - 1].d <= 0.25;
                let von, bis;
                if (rechts) { von = gr[i].hx; bis = gr[i + 1].hx; }
                else if (links) continue;
                else if (i > 0) { von = gr[i].hx - 8; bis = gr[i].hx; }
                else { von = gr[i].hx; bis = gr[i].hx + 8; }
                teile.push(`<rect x="${von - 1.1}" y="${y2}" width="${bis - von + 2.2}" height="${BW_BALKEN}" fill="currentColor"/>`);
            }
        } else if (gr[0].d <= 0.75) {
            const hx = gr[0].hx;
            const fahne = (y) => auf
                ? `<path d="M${hx} ${y} q 11 5 9 16 q -2 -8 -9 -9" fill="currentColor"/>`
                : `<path d="M${hx} ${y} q 11 -5 9 -16 q -2 8 -9 9" fill="currentColor"/>`;
            teile.push(fahne(spitze));
            if (gr[0].d <= 0.25) teile.push(fahne(auf ? spitze + 8 : spitze - 8));
        }
    });
    return { teile, treffer };
}

/* Ein Platz klein fuer Editor und Palette - mit Notenlinien-Ausschnitt,
   damit Bassdrum unten und Snare in der Mitte schon dort zu erkennen sind. */
const BW_SICHT = { oben: [-48, 86], unten: [-6, 68], easy: [-48, 86] };
function bwPlatzSvg(slot, ebene, mitTreffern) {
    const [y0, h] = BW_SICHT[ebene];
    let inhalt = BW_LINIEN.map(y => `<line x1="0" y1="${y}" x2="${BW_SCHLAG}" y2="${y}" class="bw-linie" stroke="currentColor" stroke-width="1"/>`).join('');
    if (slot) {
        const r = bwStimme(slot, 0, ebene === 'unten' ? 'ab' : 'auf', BW_PAUSE_Y[ebene]);
        inhalt += r.teile.join('');
        if (mitTreffern) inhalt += r.treffer.map(f => `<rect class="noten-feld" data-k="${f.k}" x="${f.x0}" y="${f.y0}" width="${f.x1 - f.x0}" height="${f.y1 - f.y0}" fill="transparent"/>`).join('');
    }
    return `<svg viewBox="0 ${y0} ${BW_SCHLAG} ${h}" width="${BW_SCHLAG}" height="${h}" class="bw-platz-svg">${inhalt}</svg>`;
}

/* Eine Notenzeile mit den Takten aus taktListe. nr = Zeilennummer (0-basiert).
   Wie in der Rhythmus-Werkstatt: Anfangsstrich in jeder Zeile, Taktangabe in
   der ersten (bei "Als Uebung" in jeder, dazu Nummer und Doppelstriche),
   ab 2 Durchgaengen Wiederholungszeichen (bei "Als Uebung" je Zeile).
   Je Takt eine Tippflaeche (data-takt) fuer den Loop-Bereich. */
function bwSystemSvg(taktListe, erstes, letztes, skala, nr) {
    const sk = skala || BW_ANZEIGE_SKALA;
    const vorn = [], teile = [], felder = [];
    const wdh = beat.durchgaenge > 1;
    const uebung = beat.alsUebung;
    const strich = (x, breite) => `<line x1="${x}" y1="0" x2="${x}" y2="32" stroke="currentColor" stroke-width="${breite}"/>`;
    const punkte = (x) => `<circle cx="${x}" cy="12" r="2.2" fill="currentColor"/><circle cx="${x}" cy="20" r="2.2" fill="currentColor"/>`;
    let x = 8;
    // Zeilenanfang: Doppelstrich bei "Als Uebung", sonst einfacher Anfangsstrich
    // Anfang: bei "Als Uebung" erst dick, dann duenn (Spiegelbild des
    // Schlussstrichs), sonst ein einfacher Strich; danach mit Luft der Schluessel
    // v95: Doppelstrich am Anfang jeder Uebung und am Anfang des Stuecks
    const doppelt = uebung || erstes;
    const linienVon = doppelt ? x - 5 : x + 2;   // Linien beginnen am (dicken) Anfangsstrich
    if (doppelt) teile.push(strich(x - 3, 4), strich(x + 2, 1.5));
    else teile.push(strich(x + 2, 1.6));
    teile.push(schluesselSvg(x + 16, 16, 'currentColor'));
    x += 30;
    if (erstes || uebung) {
        teile.push(`<text class="kopf" x="${x + 8}" y="8" font-size="17" font-weight="900" text-anchor="middle" dominant-baseline="middle" font-family="DM Sans, sans-serif">${bwS()}</text>`);
        teile.push(`<text class="kopf" x="${x + 8}" y="25" font-size="17" font-weight="900" text-anchor="middle" dominant-baseline="middle" font-family="DM Sans, sans-serif">4</text>`);
        x += 22;
    }
    if (uebung) {
        const von = taktListe[0], bis = taktListe[taktListe.length - 1];
        teile.push(uebungNrSvg(-15, 16, (nr || 0) + 1, von, bis, 'currentColor'));
    }
    if (erstes && wdh && !uebung) {
        // Wiederholung ab hier: Zeichen nach Schluessel und Taktangabe
        teile.push(strich(x + 2, 4), strich(x + 7, 1.5), punkte(x + 13));
        x += 16;
    }
    x += 4;
    const ebenen = bwEbenen();
    const aus = bwLoopAuswahl;
    taktListe.forEach((t, i) => {
        if (i > 0) {
            teile.push(strich(x, 1.6));
            x += 6;
        }
        const tx = x;
        for (let s = 0; s < bwS(); s++) {
            const platz = t * bwS() + s, sx = x + s * BW_SCHLAG;
            vorn.push(`<rect class="bw-spiel" data-spiel="${platz}" x="${sx + 2}" y="-44" width="${BW_SCHLAG - 4}" height="108" rx="6"/>`);
            const einsaetze = new Set();
            ebenen.forEach(eb => {
                const slot = abgeleitet(eb, platz);
                if (!slot) { teile.push(bwPause(sx + BW_EINRUECK, 1, BW_PAUSE_Y[eb])); return; }
                platzKarte(slot).forEach((_, k) => einsaetze.add(k));
                teile.push(...bwStimme(slot, sx, eb === 'unten' ? 'ab' : 'auf', BW_PAUSE_Y[eb]).teile);
            });
            if (beat.zaehlzeiten) {
                ['', 'e', '+', 'e'].forEach((silbe, k) => {
                    const an = einsaetze.has(k);
                    if (k && !an) return;
                    teile.push(`<text class="zaehlzeit" x="${sx + BW_EINRUECK + k * BW_ZEIT / 4}" y="-48" font-size="11" font-weight="700" text-anchor="middle" font-family="DM Sans, sans-serif" opacity="${k === 0 && an ? 1 : k === 0 ? .45 : .6}">${k ? silbe : s + 1}</text>`);
                });
            }
        }
        x += bwS() * BW_SCHLAG;
        const hell = loopAuswahlRect(aus, t, bwS(), tx, x, BW_SCHLAG, -56, 122);
        if (hell) vorn.unshift(hell);
        felder.push(`<rect class="takt-feld" data-takt="${t}" x="${tx - 3}" y="-56" width="${x - tx + 6}" height="122" fill="transparent"/>`);
    });
    if ((letztes || uebung) && wdh) {
        // Wiederholungszeichen am Ende, ab 3 Durchgaengen mit Zahl
        // Punkte, duenn, dick - die Linien enden genau am dicken Strich (v91)
        teile.push(punkte(x + 1), strich(x + 7, 1.5), strich(x + 12, 4));
        if (beat.durchgaenge > 2) teile.push(`<text class="kopf" x="${x + 14}" y="-6" font-size="12" font-weight="800" text-anchor="end" font-family="DM Sans, sans-serif">${beat.durchgaenge}×</text>`);
        x += 14;
    } else if (letztes || uebung) {
        teile.push(strich(x + 2, 1.5), strich(x + 8, 4));
        x += 10;
    } else {
        teile.push(strich(x + 2, 1.6));
        x += 2;
    }
    const linien = BW_LINIEN.map(y => `<line x1="${linienVon}" y1="${y}" x2="${x}" y2="${y}" class="bw-linie-anzeige" stroke="currentColor" stroke-width="1.2"/>`).join('');
    const breite = x + 8, oben = -60, hoehe = 128;
    const links = uebung ? 26 : 0;   // Platz fuer die eingekreiste Uebungsnummer vor der Zeile
    return `<svg class="bw-system" data-takte="${taktListe.length}" viewBox="${-links} ${oben} ${breite + links} ${hoehe}" width="${Math.round((breite + links) * sk)}" height="${Math.round(hoehe * sk)}">${vorn.join('')}${linien}${teile.join('')}${felder.join('')}</svg>`;
}

/* ============================================================
   KLAENGE - alle in einen gemeinsamen Ziel-Knoten (Summe mit
   Begrenzer), damit Bassdrum + Snare + Becken gleichzeitig nicht
   uebersteuern und Stopp alles sofort stumm schalten kann.
   ============================================================ */
function bwRauschen(ctx, sek) {
    const laenge = Math.max(1, Math.floor(ctx.sampleRate * sek));
    const puffer = ctx.createBuffer(1, laenge, ctx.sampleRate);
    const d = puffer.getChannelData(0);
    for (let i = 0; i < laenge; i++) d[i] = Math.random() * 2 - 1;
    const q = ctx.createBufferSource();
    q.buffer = puffer;
    return q;
}
function bwHuelle(ctx, zeit, laut, dauer) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, zeit);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, laut), zeit + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, zeit + dauer);
    return g;
}
/* Hi-Hat und Crash: sechs Rechteck-Oszillatoren mit "schiefen" Frequenzen (wie bei
   der Roland 808) ergeben den metallischen Klang, dazu etwas Rauschen;
   Band- und Hochpass bestimmen, ob es nach Hi-Hat oder Crash klingt. */
/* Ersatz-Ride (nur bis die Aufnahme bereit ist): hell und klar statt 808-Rechtecken (klang blechern) oder dichtem
   Teiltongemisch (klang verwaschen). Ein "Ping" aus wenigen hohen
   Sinustoenen - der Grundton mit leicht verstimmtem Partner fuer ein
   kleines Schimmern -, ein kurzer Stockklick und nur ein Hauch Rauschen.
   Einmal je Audiokontext berechnet; fester Zufallsstartwert, klingt also
   immer gleich, live wie im Export. */
const bwRidePuffer = (function () {
    const fertig = new WeakMap();
    // [Frequenz, Lautstaerke, Abklingzeit in s]
    const TOENE = [[3050, 1, 0.55], [3071, 0.45, 0.5], [4370, 0.5, 0.38], [5480, 0.3, 0.28], [6920, 0.18, 0.2], [8650, 0.1, 0.14]];
    return function (ctx) {
        if (fertig.has(ctx)) return fertig.get(ctx);
        const sr = ctx.sampleRate, sek = 1.6, n = Math.floor(sr * sek);
        const d = new Float32Array(n);
        const anstieg = Math.floor(sr * 0.0008);
        TOENE.forEach(([f, a, tau]) => {
            // Sinus per Drehung (schneller als Math.sin je Abtastwert)
            const w = 2 * Math.PI * f / sr, c = Math.cos(w), s = Math.sin(w);
            const abfall = Math.exp(-1 / (tau * sr));
            let x = 1, y = 0, amp = a;
            for (let i = 0; i < n; i++) {
                d[i] += y * amp * (i < anstieg ? i / anstieg : 1);
                const x2 = x * c - y * s;
                y = x * s + y * c; x = x2;
                amp *= abfall;
            }
        });
        // Stockklick (gut 1 ms) und ein Hauch Luft - hoehenbetontes Rauschen
        let start = 12345, vorher = 0;
        for (let i = 0; i < n; i++) {
            start = (start * 1103515245 + 12345) >>> 0;
            const r = start / 2147483648 - 1, hoch = r - vorher;
            vorher = r;
            const t = i / sr;
            d[i] += hoch * (0.9 * Math.exp(-t / 0.0012) + 0.06 * Math.exp(-t / 0.12));
        }
        let spitze = 0;
        for (let i = 0; i < n; i++) spitze = Math.max(spitze, Math.abs(d[i]));
        const k = 0.9 / (spitze || 1), aus = Math.floor(sr * 0.2);
        for (let i = 0; i < n; i++) d[i] *= k * (i > n - aus ? (n - i) / aus : 1);
        const puffer = ctx.createBuffer(1, n, sr);
        puffer.getChannelData(0).set(d);
        fertig.set(ctx, puffer);
        return puffer;
    };
})();
/* Ride als echte Aufnahme: drei Anschlaege eines Jazz-Rides (Virtuosity
   Drums, CC0, siehe audio/LIZENZ.txt), abwechselnd gespielt. Die Dateien
   werden beim Laden der Seite geholt (bwRideHolen) und je Audiokontext
   einmal dekodiert (bwRideLaden). Der Anschlag wird nach dem Dekodieren
   gesucht (versatz) - AAC-Decoder setzen je nach Browser etwas Stille davor.
   Bis alles bereit ist (oder wenn es scheitert), klingt der berechnete
   Ersatz (bwRidePuffer). */
const BW_RIDE_DATEIEN = ['audio/ride1.m4a', 'audio/ride2.m4a', 'audio/ride3.m4a'];
let bwRideRoh = null;   // Promise auf die ArrayBuffer der Dateien
function bwRideHolen() {
    if (!bwRideRoh) {
        const v = typeof APP_VERSION !== 'undefined' ? '?v=' + APP_VERSION : '';
        bwRideRoh = Promise.all(BW_RIDE_DATEIEN.map(d => fetch(d + v).then(r => {
            if (!r.ok) throw new Error(d + ': ' + r.status);
            return r.arrayBuffer();
        }))).catch(() => null);
    }
    return bwRideRoh;
}
const bwRideProben = new WeakMap();   // ctx -> [{ puffer, versatz, pegel }] (leer = laedt noch)
let bwRideNr = 0;
function bwRideLaden(ctx) {
    if (bwRideProben.has(ctx)) return;
    bwRideProben.set(ctx, []);
    bwRideHolen().then(roh => {
        if (!roh) return;
        return Promise.all(roh.map(b => new Promise((ja, nein) => ctx.decodeAudioData(b.slice(0), ja, nein))))
            .then(puffer => {
                bwRideProben.set(ctx, puffer.map(p => {
                    const d = p.getChannelData(0);
                    let spitze = 0;
                    for (let i = 0; i < d.length; i++) spitze = Math.max(spitze, Math.abs(d[i]));
                    let i0 = 0;
                    while (i0 < d.length && Math.abs(d[i0]) < spitze * 0.05) i0++;
                    // Lautheit der ersten 0,3 s - alle drei klingen gleich laut
                    const n = Math.min(d.length - i0, Math.floor(p.sampleRate * 0.3));
                    let q = 0;
                    for (let i = 0; i < n; i++) q += d[i0 + i] * d[i0 + i];
                    const rms = Math.sqrt(q / Math.max(1, n)) || 1;
                    return { puffer: p, versatz: Math.max(0, i0 - Math.floor(p.sampleRate * 0.001)) / p.sampleRate, pegel: 0.018 / rms };
                }));
            });
    }).catch(() => { bwRideProben.set(ctx, []); });
}
function bwRide(ctx, zeit, ziel, staerke) {
    bwRideLaden(ctx);
    const proben = bwRideProben.get(ctx) || [];
    const q = ctx.createBufferSource();
    const g = ctx.createGain();
    if (proben.length) {
        const pr = proben[bwRideNr++ % proben.length];
        q.buffer = pr.puffer;
        // eingepegelt wie vorher: unter der Snare, ueber der Hi-Hat
        g.gain.value = pr.pegel * (staerke || 1);
        q.connect(g); g.connect(ziel);
        q.start(zeit, pr.versatz);
        return;
    }
    q.buffer = bwRidePuffer(ctx);
    g.gain.value = 0.075 * (staerke || 1);
    q.connect(g); g.connect(ziel);
    q.start(zeit);
}
document.addEventListener('DOMContentLoaded', () => { if (typeof ANSICHT === 'undefined' || !ANSICHT || ANSICHT === 'werkstatt') bwRideHolen(); });
function bwBecken(ctx, zeit, ziel, art, staerke) {
    if (art === 'ride') { bwRide(ctx, zeit, ziel, staerke); return; }
    const P = {
        hh:    { band: 10000, hoch: 7000, dauer: 0.06, laut: 2.0, rausch: 0.5 },
        ho:    { band: 9000,  hoch: 6000, dauer: 0.42, laut: 1.5, rausch: 0.5 },
        crash: { band: 7000,  hoch: 3000, dauer: 1.6,  laut: 0.95, rausch: 0.9 }
    }[art];
    const st = staerke || 1;
    const summe = ctx.createGain();
    summe.gain.value = 0.16;
    [205.3, 304.4, 369.6, 522.7, 540, 800].forEach(f => {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = f;
        o.connect(summe);
        o.start(zeit); o.stop(zeit + P.dauer + 0.05);
    });
    const rausch = bwRauschen(ctx, P.dauer + 0.05);
    const rg = ctx.createGain();
    rg.gain.value = P.rausch;
    rausch.connect(rg); rg.connect(summe);
    rausch.start(zeit);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = P.band; band.Q.value = 0.7;
    const hoch = ctx.createBiquadFilter();
    hoch.type = 'highpass'; hoch.frequency.value = P.hoch;
    const g = bwHuelle(ctx, zeit, P.laut * st, P.dauer);
    summe.connect(band); band.connect(hoch); hoch.connect(g); g.connect(ziel);
}
/* Bassdrum: Sinus mit schnellem Tonhoehenabfall (150 -> 48 Hz) plus
   kurzer Klick fuer den Anschlag des Schlegels. */
function bwBassdrum(ctx, zeit, ziel, staerke) {
    const st = staerke || 1;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, zeit);
    o.frequency.exponentialRampToValueAtTime(48, zeit + 0.12);
    const g = bwHuelle(ctx, zeit, 1.0 * st, 0.42);
    o.connect(g); g.connect(ziel);
    o.start(zeit); o.stop(zeit + 0.45);
    const k = ctx.createOscillator();
    k.type = 'triangle';
    k.frequency.setValueAtTime(1100, zeit);
    k.frequency.exponentialRampToValueAtTime(200, zeit + 0.015);
    const kg = bwHuelle(ctx, zeit, 0.3 * st, 0.02);
    k.connect(kg); kg.connect(ziel);
    k.start(zeit); k.stop(zeit + 0.03);
}
function bwInstrumentSpielen(ctx, zeit, ziel, inst, staerke, ghost) {
    if (inst === 'b') { if (!beat.stumm.bass) bwBassdrum(ctx, zeit, ziel, staerke); return; }
    // Snare kennt nur normal/Akzent: Ghost = "normal" (gut 9 dB leiser)
    if (inst === 's') { if (!beat.stumm.snare) snareKlang(ctx, zeit, ghost ? null : 'akzent', ziel); return; }
    if (!beat.stumm.becken) bwBecken(ctx, zeit, ziel, inst, staerke);
}
function bwSummeBauen(ctx) {
    const g = ctx.createGain();
    g.gain.value = 0.8;
    const begrenzer = ctx.createDynamicsCompressor();
    begrenzer.threshold.value = -8; begrenzer.knee.value = 4; begrenzer.ratio.value = 10;
    begrenzer.attack.value = 0.002; begrenzer.release.value = 0.12;
    g.connect(begrenzer); begrenzer.connect(ctx.destination);
    return g;
}
/* Becken auf der Zaehlzeit etwas lauter als dazwischen - klingt
   lebendiger als lauter gleich laute Schlaege. */
function bwStaerke(inst, k) {
    if (!BEAT_BECKEN[inst]) return 1;
    return k === 0 ? 1 : k === 2 ? 0.8 : 0.62;
}

/* Eine Note (alle Instrumente auf einer Sechzehntel-Stelle k) spielen. */
function bwNoteSpielen(ctx, zeit, ziel, inst, k) {
    echteInst(inst).forEach(x => {
        const ghost = istGhost(inst, x);
        bwInstrumentSpielen(ctx, zeit, ziel, x, bwStaerke(x, k) * (ghost ? BW_GHOST : 1), ghost);
    });
}

/* Kurz vorhoeren (Note angetippt, Baustein gesetzt). */
let bwVorhoerSumme = null;
function bwVorhoeren(slot) {
    if (!slot || BeatSpieler.istAn()) return;
    const ctx = tonBereit(() => bwVorhoeren(slot));
    if (!ctx) return;
    if (!bwVorhoerSumme || bwVorhoerSumme.context !== ctx) bwVorhoerSumme = bwSummeBauen(ctx);
    const t0 = ctx.currentTime + 0.03, schlag = 60 / beat.bpm;
    platzKarte(slot).forEach((inst, k) => bwNoteSpielen(ctx, t0 + k / 4 * schlag, bwVorhoerSumme, inst, k));
}

/* ============================================================
   ABSPIELEN - Planer: alle 25 ms wird jedes Achtel (zwei Sechzehntel),
   das in den naechsten 0,12 s beginnt, aus dem AKTUELLEN Stand auf die Audiouhr
   gelegt (Beat, Tempo, Metronom-Schalter). Deshalb wirken Tempo-Regler
   und Metronom sofort, ohne Stopp. Gespielt wird eine Folge von Achteln -
   so kann ein Loop auch mitten im Takt (auch auf "+") beginnen/enden.
   Der Cursor laeuft per requestAnimationFrame an der Audiouhr entlang:
   jede geplante Sechzehntel merkt sich Zeit, Platz und Dauer.
   ============================================================ */
const BeatSpieler = (function () {
    let laeuft = false, ctx = null, summe = null, uhr = null, bild = null;
    let naechsteZeit = 0, folge = [], folgePos = 0, endeTimer = null, anzeigeTimer = [];
    let spur = [];   // geplante Sechzehntel: { zeit, platz, k, dauer }

    function markieren(platz) {
        document.querySelectorAll('[data-spiel].jetzt').forEach(el => el.classList.remove('jetzt'));
        if (platz === null) return;
        document.querySelectorAll(`#reiter-beat [data-spiel="${platz}"]`).forEach(el => el.classList.add('jetzt'));
    }
    /* Ein Achtel (zwei Sechzehntel) planen: achtel = Platz × 2 + Haelfte. */
    function achtelPlanen(achtel, t) {
        const platz = Math.floor(achtel / 2), h = achtel % 2;
        const dauer = 60 / beat.bpm / 4;
        if (h === 0) {
            if (beat.metronom || bwSelbst) metronomKlick(ctx, t, platz % bwS() === 0);
            anzeigeTimer.push(setTimeout(() => { if (laeuft) { markieren(platz); if (bwMetro) bwMetro.puls(platz % bwS()); } }, Math.max(0, (t - ctx.currentTime) * 1000)));
            if (anzeigeTimer.length > 64) anzeigeTimer = anzeigeTimer.slice(-16);
        }
        bwEbenen().forEach(eb => {
            const karte = platzKarte(abgeleitet(eb, platz));
            for (let j = 0; j < 2; j++) {
                const k = h * 2 + j, inst = karte.get(k);
                if (inst && !bwSelbst) bwNoteSpielen(ctx, t + j * dauer, summe, inst, k);
            }
        });
        spur.push({ zeit: t, platz, h, dauer: 2 * dauer });
        if (spur.length > 48) spur = spur.slice(-24);
        return 2 * dauer;
    }
    function tick() {
        if (!laeuft) return;
        if (ctx.state !== 'running') { stoppen(); zeigeToast('Der Ton ist weggebrochen - Beat gestoppt.', 'danger'); return; }
        audioCtxZeitmarke = ctx.currentTime; audioCtxWanduhr = Date.now();
        while (naechsteZeit < ctx.currentTime + 0.12 && !endeTimer) {
            if (folgePos >= folge.length) {
                // Ende des Durchlaufs: im Loop von vorn (mit dem aktuellen Stand), sonst Schluss
                if (!beat.loop) {
                    endeTimer = setTimeout(stoppen, Math.max(0, (naechsteZeit - ctx.currentTime) * 1000) + 150);
                    break;
                }
                folge = bwPlatzFolge(); folgePos = 0;
            }
            naechsteZeit += achtelPlanen(Math.min(folge[folgePos], bwPlaetze() * 2 - 1), naechsteZeit);
            folgePos++;
        }
    }
    /* Cursor: wandert zeitgenau ueber die Noten (Sechzehntelraster). */
    function cursorZeichnen() {
        if (!laeuft) return;
        bild = requestAnimationFrame(cursorZeichnen);
        const j = spurJetzt(spur, ctx);
        if (j) cursorZeigen('bw-anzeige', j.e.platz, cursorImSchlag((j.e.h + j.f) / 2, 4, BW_EINRUECK, BW_ZEIT, BW_SCHLAG));
    }
    function starten() {
        const c = tonBereit(starten);
        if (!c) return;
        Vorklatschen.stoppen(true);
        Metronom.stoppen();
        if (typeof UebeMetronom !== 'undefined') UebeMetronom.stoppen();
        ctx = c;
        bwRideLaden(ctx);   // Aufnahme dekodieren, bevor das erste Ride faellt
        summe = bwSummeBauen(ctx);
        laeuft = true;
        folge = bwPlatzFolge(); folgePos = 0; spur = [];
        if (endeTimer) { clearTimeout(endeTimer); endeTimer = null; }
        naechsteZeit = ctx.currentTime + 0.12;
        // Einzaehlen wie in der Rhythmus-Werkstatt (Vorlauf)
        if (beat.vorlauf > 0) naechsteZeit = vorlaufPlanen(ctx, naechsteZeit, beat.bpm, bwS(), beat.vorlauf, (s) => { if (laeuft && bwMetro) bwMetro.puls(s); }, anzeigeTimer);
        uhr = setInterval(tick, 25);
        tick();
        bild = requestAnimationFrame(cursorZeichnen);
        knopf();
    }
    function stoppen() {
        if (!laeuft) return;
        laeuft = false;
        if (uhr) { clearInterval(uhr); uhr = null; }
        if (bild) { cancelAnimationFrame(bild); bild = null; }
        if (endeTimer) { clearTimeout(endeTimer); endeTimer = null; }
        anzeigeTimer.forEach(clearTimeout); anzeigeTimer = [];
        // Schon geplante Schlaege nicht einzeln jagen - die ganze Summe
        // kurz ausblenden und abhaengen, beim naechsten Start gibt es eine neue.
        if (summe && ctx) {
            const alt = summe;
            try {
                alt.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
                setTimeout(() => { try { alt.disconnect(); } catch (e) { /* schon weg */ } }, 200);
            } catch (e) { /* Kontext schon zu */ }
        }
        summe = null;
        spur = [];
        markieren(null);
        if (bwMetro) bwMetro.puls(-1);
        cursorWeg('bw-anzeige');
        knopf();
    }
    function folgeNeu() {
        if (!laeuft || endeTimer) return;
        const neu = bwPlatzFolge();
        folgePos = folgeUmstellen(folge, folgePos, neu);
        folge = neu;
    }
    function knopf() {
        const b = document.getElementById('bw-abspielen');
        if (b) b.innerHTML = laeuft ? '<i class="fa-solid fa-stop"></i> Stopp' : '<i class="fa-solid fa-play"></i> Abspielen';
    }
    return { starten, stoppen, folgeNeu, umschalten: () => (laeuft ? stoppen() : starten()), istAn: () => laeuft };
})();

/* ============================================================
   OBERFLAECHE
   ============================================================ */
function bwSetzen(ebene, platz, slot) { bwDaten(ebene)[platz] = slot; }

function bwAenderung() {
    beatSpeichern();
    bwZeichnen();
}

/* Ein Platz im Editor: alle Ebenen zusammen auf einem Fuenf-Linien-System,
   so wie im Notenbild. Welche Ebene gemeint ist, sagt die Flaeche, in die
   man tippt: bei zwei Ebenen oben (Becken) bzw. ab der zweiten Linie
   abwaerts (Bassdrum/Snare). Noten haben eigene Tippflaechen. */
const BW_ZELLE = { profi: [-48, 112], easy: [-48, 86] };
const BW_GRENZE = 8;   // y der zweiten Linie: Trennung oben/unten
/* Easy: Zeilen im System - oben Becken, Mitte Snare, unten Bassdrum.
   Darueber (Haelse/Balken) bleibt frei zum blossen Auswaehlen des Platzes. */
const BW_RASTER = [
    { reihe: 'becken', von: -14, bis: 6,  titel: 'Becken an/aus' },
    { reihe: 's',      von: 6,   bis: 20, titel: 'Snare an/aus' },
    { reihe: 'b',      von: 20,  bis: 38, titel: 'Bassdrum an/aus' }
];
function bwZelleSvg(platz) {
    const [y0, h] = BW_ZELLE[beat.modus];
    const ebenen = bwEbenen();
    const baender = [], noten = [], felder = [];
    ebenen.forEach(eb => {
        const von = eb === 'unten' ? BW_GRENZE : y0;
        const bis = eb === 'oben' ? BW_GRENZE : y0 + h;
        const leer = !bwDaten(eb)[platz];
        const aktiv = bwAktiv.ebene === eb && bwAktiv.platz === platz;
        baender.push(`<rect class="bw-band${leer ? ' leer' : ''}${aktiv ? ' aktiv' : ''}" data-ebene="${eb}" x="1.5" y="${von + 1.5}" width="${BW_SCHLAG - 3}" height="${bis - von - 3}" rx="4"/>`);
        const slot = abgeleitet(eb, platz);
        if (!slot) return;
        const r = bwStimme(slot, 0, eb === 'unten' ? 'ab' : 'auf', BW_PAUSE_Y[eb]);
        noten.push(...r.teile);
        // Je Kopf eine schmale Flaeche obendrauf: im Ghost-Modus wird nur
        // das angetippte Instrument leise, nicht die ganze Zaehlzeit
        if (eb !== 'easy') r.treffer.forEach(f => felder.push(`<rect class="noten-feld" data-ebene="${eb}" data-k="${f.k}" x="${f.x0}" y="${f.y0}" width="${f.x1 - f.x0}" height="${f.y1 - f.y0}" fill="transparent"/>` + (f.koepfe || []).map(c => `<rect class="noten-feld kopf-feld" data-ebene="${eb}" data-k="${f.k}" data-inst="${c.x}" x="${f.x0}" y="${c.y - 5}" width="${f.x1 - f.x0}" height="10" fill="transparent"/>`).join('')));
    });
    if (beat.modus === 'easy') {
        // Raster: je Sechzehntel-Stelle eine Tippflaeche pro Zeile
        BW_RASTER.forEach(z => {
            for (let k = 0; k < 4; k++) {
                const x0 = k ? BW_EINRUECK + (k - 0.5) * BW_ZEIT / 4 : 0;
                const x1 = k < 3 ? BW_EINRUECK + (k + 0.5) * BW_ZEIT / 4 : BW_SCHLAG;
                felder.push(`<rect class="noten-feld bw-raster" data-ebene="easy" data-k="${k}" data-reihe="${z.reihe}" x="${x0}" y="${z.von}" width="${x1 - x0}" height="${z.bis - z.von}" fill="transparent"><title>${z.titel}</title></rect>`);
            }
        });
    }
    const linien = BW_LINIEN.map(y => `<line x1="0" y1="${y}" x2="${BW_SCHLAG}" y2="${y}" class="bw-linie" stroke="currentColor" stroke-width="1"/>`).join('');
    return `<svg viewBox="0 ${y0} ${BW_SCHLAG} ${h}" width="${BW_SCHLAG}" height="${h}" class="bw-platz-svg">${baender.join('')}${linien}${noten.join('')}${felder.join('')}</svg>`;
}

function bwEditorZeichnen() {
    const host = document.getElementById('bw-editor');
    const ebenen = bwEbenen();
    if (!ebenen.includes(bwAktiv.ebene)) bwAktiv.ebene = ebenen[0];
    if (bwAktiv.platz >= bwPlaetze()) bwAktiv.platz = bwPlaetze() - 1;
    let html = '';
    for (let t = 0; t < beat.takte; t++) {
        html += `<div class="bw-takt" data-takt="${t}"><div class="bw-takt-kopf">${taktGriffHtml(t)}` +
            `<span><button type="button" class="bw-kopieren" data-takt="${t}" title="Diesen Takt kopieren – die Kopie kommt direkt dahinter, die folgenden Takte rutschen weiter"><i class="fa-regular fa-copy"></i> kopieren</button>` +
            `${taktLoeschenHtml(t)}</span></div>` +
            `<div class="bw-reihe" style="grid-template-columns: repeat(${bwS()}, minmax(52px, 84px))">`;
        for (let s = 0; s < bwS(); s++) {
            const platz = t * bwS() + s;
            const weg = ebenen.filter(eb => bwDaten(eb)[platz]).map(eb =>
                `<button type="button" class="bw-weg bw-weg-${eb}" data-ebene="${eb}" title="${eb === 'oben' ? 'Becken' : eb === 'unten' ? 'Bassdrum/Snare' : 'Baustein'} entfernen" aria-label="Baustein entfernen">×</button>`).join('');
            html += `<div class="bw-platz" data-platz="${platz}" data-spiel="${platz}"` +
                ` title="Antippen: Platz wählen${ebenen.length > 1 ? ' (oben Becken, unten Bassdrum/Snare)' : ''} – Note antippen: Instrument wechseln">` +
                `<span class="bw-schlag-nr">${s + 1}</span>${bwZelleSvg(platz)}${weg}</div>`;
        }
        html += '</div></div>';
    }
    host.innerHTML = html;
}

const BW_TAUSCH_KNOPF = '<button type="button" class="btn bw-chip" id="bw-tauschen" title="Im gewählten Platz Bassdrum und Snare vertauschen"><i class="fa-solid fa-right-left"></i> Bassdrum ⇄ Snare</button>';
/* Im gewaehlten Platz Bassdrum und Snare vertauschen (Noten mit beidem bleiben). */
function bwTauschen() {
    const eb = bwAktiv.ebene, platz = bwAktiv.platz;
    const roh = bwDaten(eb)[platz];
    if (eb === 'oben' || !roh || !roh.inst.some(i => i.includes('b') || i.includes('s'))) {
        zeigeToast('Erst einen Platz mit Bassdrum oder Snare antippen.', 'info');
        return;
    }
    const neu = { code: roh.code, inst: roh.inst.map(i => instSortieren(i.map(x => x === 'b' ? 's' : x === 's' ? 'b' : x))) };
    bwSetzen(eb, platz, neu);
    bwVorhoeren(abgeleitet(eb, platz));
    bwAenderung();
}
/* Baustein in den gewaehlten Platz setzen, danach zum naechsten Platz. */
function bwBausteinSetzen(code) {
    const eb = bwAktiv.ebene;
    const slot = { code, inst: stiftInst(eb, code) };
    bwZuletzt[eb] = slot;
    if (eb === 'easy') {
        // Easy: der Baustein ersetzt nur die Becken - schon gesetzte
        // Bassdrum/Snare (samt Ghost) bleiben an ihrer Stelle stehen
        const m = platzKarte(slot);
        platzKarte(bwDaten(eb)[bwAktiv.platz]).forEach((inst, k) => {
            const trommeln = inst.filter(x => BEAT_TROMMEL[x]);
            if (!trommeln.length) return;
            m.set(k, instSortieren([...(m.get(k) || []), ...trommeln, ...ghostMarken(inst)]));
        });
        bwSetzen(eb, bwAktiv.platz, platzAusKarte(m));
    } else {
        bwSetzen(eb, bwAktiv.platz, slot);
    }
    bwVorhoeren(abgeleitet(eb, bwAktiv.platz));
    if (bwAktiv.platz < bwPlaetze() - 1) bwAktiv.platz++;
    bwAenderung();
}

/* ---------- Tastatur (nur im Beat-Reiter) ----------
   Bausteine in der Reihenfolge von BEAT_FORMEN: die zehn immer sichtbaren
   auf der mittleren Buchstabenreihe (A S D F G H J K L Ö), die sechs
   "Mehr"-Bausteine darueber (Q W E R T Z) - die gehen auch, wenn sie
   gerade eingeklappt sind. */
const BW_TASTEN = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö', 'q', 'w', 'e', 'r', 't', 'z'];
function bwTasteFuer(code) { return BW_TASTEN[BEAT_FORMEN.findIndex(f => f.code === code)] || ''; }
function bwTaste(e) {
    if (document.getElementById('reiter-beat').classList.contains('hidden')) return;
    if (verlaufTaste(e, bwVerlauf)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const ziel = e.target;
    if (ziel && (ziel.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(ziel.tagName) && ziel.type !== 'checkbox' && ziel.type !== 'range')) return;
    const taste = e.key.toLowerCase();
    let fertig = true;
    if (e.key === ' ') {
        // Sonst loest die Leertaste zusaetzlich den zuletzt angeklickten Knopf aus
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        BeatSpieler.umschalten();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const neu = bwAktiv.platz + (e.key === 'ArrowLeft' ? -1 : 1);
        bwAktiv.platz = Math.max(0, Math.min(bwPlaetze() - 1, neu));
        bwZeichnen();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const ebenen = bwEbenen();
        const i = ebenen.indexOf(bwAktiv.ebene) + (e.key === 'ArrowUp' ? -1 : 1);
        if (i >= 0 && i < ebenen.length) { bwAktiv.ebene = ebenen[i]; bwZeichnen(); }
    } else if (taste === 'x') {
        bwTauschen();
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
        bwSetzen(bwAktiv.ebene, bwAktiv.platz, null);
        bwAenderung();
    } else if (BW_TASTEN.includes(taste)) {
        bwBausteinSetzen(BEAT_FORMEN[BW_TASTEN.indexOf(taste)].code);
    } else {
        fertig = false;
    }
    if (fertig) e.preventDefault();
}

const BW_EBENEN_NAME = { oben: 'Ebene 1 · Hi-Hat / Becken', unten: 'Ebene 2 · Bassdrum & Snare', easy: 'Eine Ebene · Becken, Snare, Bassdrum' };
function bwPaletteZeichnen() {
    const eb = bwAktiv.ebene;
    const chip = (gruppe, wert, text, klasse) =>
        `<button type="button" class="btn bw-chip${beat.stift[gruppe] === wert ? ' an' : ''}" data-stift="${gruppe}" data-wert="${wert}">` +
        (klasse ? `<span class="bw-punkt ${klasse}"></span>` : '') + `${text}</button>`;
    let stifte = `<span class="bw-ziel">Bausteine für <b>${BW_EBENEN_NAME[eb]}</b></span>`;
    if (eb === 'oben' || eb === 'easy') {
        stifte += '<span class="schalter-feld">Becken</span>' +
            Object.entries(BEAT_BECKEN).map(([w, t]) => chip('becken', w, t, 'bw-becken')).join('');
    }
    if (eb === 'unten') {
        stifte += '<span class="schalter-feld">Trommel</span>' +
            chip('trommel', 'b', 'Bassdrum', 'bw-bass') + chip('trommel', 's', 'Snare', 'bw-snare') +
            chip('trommel', 'w', 'Wechsel B–S', 'bw-wechsel') + BW_TAUSCH_KNOPF;
    }
    if (eb === 'easy') {
        stifte += '<span class="schalter-feld">auf die 1. Note dazu</span>' +
            chip('dazu', '', 'nichts') + chip('dazu', 'b', 'Bassdrum', 'bw-bass') +
            chip('dazu', 's', 'Snare', 'bw-snare') + chip('dazu', 'bs', 'beides', 'bw-wechsel') + BW_TAUSCH_KNOPF;
    }
    document.getElementById('bw-stifte').innerHTML = stifte;
    document.getElementById('bw-palette').innerHTML = BEAT_FORMEN
        .filter(f => beat.mehr || !f.mehr)
        .map(f => {
            const taste = bwTasteFuer(f.code).toUpperCase();
            return `<button type="button" class="palette-baustein bw-baustein" data-code="${f.code}" title="${f.wort} – Taste ${taste}">` +
                `${bwPlatzSvg({ code: f.code, inst: stiftInst(eb, f.code) }, eb, false)}<span class="bw-taste">${taste}</span></button>`;
        })
        .join('');
    document.getElementById('bw-mehr').innerHTML = beat.mehr
        ? '<i class="fa-solid fa-minus"></i> Weniger Bausteine'
        : '<i class="fa-solid fa-plus"></i> Mehr Bausteine (mit Pausen)';
}

/* Natuerliche Groesse (Massstab 1) einer Zeile mit p Takten bzw. des
   ganzen Stuecks - passend zu bwSystemSvg (Schluessel, Taktangabe,
   Taktstriche, Schluss-Wiederholung). */
const BW_SYSTEM_HOEHE = 128;
let bwFitProzent = 0;   // berechnete Groesse bei beat.fit (Anzeige im Wert)
function bwSystemBreite(p) { return 116 + (beat.alsUebung ? 26 : 0) + p * bwS() * BW_SCHLAG + (p - 1) * 6; }
function bwZeilen(proZeile) {
    const zeilen = [];
    for (let t = 0; t < beat.takte; t += proZeile) {
        const liste = [];
        for (let i = t; i < Math.min(beat.takte, t + proZeile); i++) liste.push(i);
        zeilen.push(liste);
    }
    return zeilen;
}
/* Takte je Zeile und Massstab so waehlen, dass alles in w × h passt.
   Erst die meisten Takte je Zeile, die noch mindestens minSkala gross
   bleiben (Druck: lieber zwei Takte nebeneinander als riesige Noten);
   gibt es das nicht, die Aufteilung mit den groessten Noten. */
function bwEinpassen(w, h, abstand, minSkala, maxSkala) {
    let bestes = null;
    // Feste Takte je Zeile: nur noch der Massstab wird gesucht
    const fest = beat.proZeile ? Math.min(beat.proZeile, beat.takte) : 0;
    const stufen = fest ? [fest] : [4, 2, 1].filter(p => p <= autoTakteProZeile(beat.takte));
    for (const p of stufen) {
        const n = Math.ceil(beat.takte / p);
        const skala = Math.min(maxSkala, w / bwSystemBreite(Math.min(p, beat.takte)), (h - (n - 1) * abstand) / (n * BW_SYSTEM_HOEHE));
        if (skala >= minSkala) return { p, skala };
        if (!bestes || skala > bestes.skala) bestes = { p, skala };
    }
    return bestes;
}
function bwSystemeHtml(p, skala) {
    const zeilen = bwZeilen(p);
    return zeilen.map((z, i) => bwSystemSvg(z, i === 0, i === zeilen.length - 1, skala, i)).join('');
}

function bwAnzeigeZeichnen() {
    const host = document.getElementById('bw-anzeige');
    const karte = document.getElementById('bw-anzeige-karte');
    if (karte.classList.contains('vollbild')) {
        // Vollbild (Beamer): so gross wie moeglich in den freien Platz
        const kopf = karte.querySelector('.bw-vollbild-kopf');
        const w = window.innerWidth * 0.94;
        const h = window.innerHeight - (kopf ? kopf.offsetHeight : 0) - 60;
        let { p, skala } = bwEinpassen(w, h, 12, 99, 6);
        // Groesse wirkt auch hier: 100 % = genau eingepasst, darueber groesser
        // (weniger Takte je Zeile, Rest scrollt), darunter kleiner.
        const g = beat.groesse / 100;
        if (g !== 1) {
            skala *= g;
            if (g > 1 && !beat.proZeile) {
                p = autoTakteProZeile(beat.takte, (q) => bwSystemBreite(Math.min(q, beat.takte)) * skala <= w);
            }
        }
        bwAnzeigeProZeile = p;
        host.innerHTML = bwSystemeHtml(p, skala);
        return;
    }
    const breite = host.clientWidth || 900;
    if (beat.fit && host.clientWidth) {
        // v95: Groesse automatisch - die breiteste Zeile fuellt genau die Breite
        const p = beat.proZeile || autoTakteProZeile(beat.takte);
        host.innerHTML = bwSystemeHtml(p, 1);
        const max = Math.max(0, ...[...host.querySelectorAll('svg.bw-system')].map(sv => sv.viewBox.baseVal.width));
        const sk = max > 0 ? Math.max(0.4, Math.min(4, (breite - 4) / max)) : BW_ANZEIGE_SKALA;
        bwFitProzent = Math.round(sk / BW_ANZEIGE_SKALA * 100);
        bwAnzeigeProZeile = p;
        host.innerHTML = bwSystemeHtml(p, sk);
        document.getElementById('bw-groesse-wert').textContent = bwFitProzent + '%';
        bwLoopInfoZeichnen();
        return;
    }
    const skala = BW_ANZEIGE_SKALA * beat.groesse / 100;
    const taktBreite = (bwS() * BW_SCHLAG + 6) * skala;
    const proZeile = beat.proZeile || autoTakteProZeile(beat.takte, (p) => Math.min(p, beat.takte) * taktBreite + 120 * skala <= breite);
    bwAnzeigeProZeile = proZeile;
    host.innerHTML = bwSystemeHtml(proZeile, skala);
    bwLoopInfoZeichnen();
}
function bwLoopInfoZeichnen() {
    const info = document.getElementById('bw-loop-info');
    if (!info) return;
    info.classList.toggle('hidden', !bwLoopAuswahl);
    if (bwLoopAuswahl) document.getElementById('bw-loop-text').textContent = loopText(bwLoopAuswahl, bwS());
}
/* ---------- Gemeinsam fuer Beat- und Drumset-Werkstatt ----------
   Loop-Bereich = { von, bis, s } in ACHTELN (0-basiert, Achtel = Platz × 2
   + 0 auf der Zaehlzeit bzw. 1 auf "+"), s = Schlaege je Takt beim Waehlen
   (aendert sich die Taktart, verfaellt die Auswahl). */
function loopTakte(von, bis, S) { return { von: von * S * 2, bis: (bis + 1) * S * 2 - 1, s: S }; }
function loopText(a, S) {
    const A = S * 2;
    const tv = Math.floor(a.von / A), tb = Math.floor(a.bis / A);
    if (a.von % A === 0 && a.bis % A === A - 1) return tv === tb ? `Takt ${tv + 1}` : `Takte ${tv + 1}–${tb + 1}`;
    const zz = (x) => `${Math.floor((x % A) / 2) + 1}${x % 2 ? '+' : ''}`;
    // Nur ganze Zaehlzeiten: "Zaehlzeit 2-3", sonst Achtel: "2+ bis 3"
    const ganz = a.von % 2 === 0 && a.bis % 2 === 1;
    const zv = Math.floor((a.von % A) / 2) + 1, zb = Math.floor((a.bis % A) / 2) + 1;
    if (tv === tb) {
        if (ganz) return zv === zb ? `Takt ${tv + 1}, Zählzeit ${zv}` : `Takt ${tv + 1}, Zählzeit ${zv}–${zb}`;
        return a.von === a.bis ? `Takt ${tv + 1}, nur ${zz(a.von)}` : `Takt ${tv + 1}, ${zz(a.von)} bis ${zz(a.bis)}`;
    }
    return `Takt ${tv + 1} ${zz(a.von)} bis Takt ${tb + 1} ${zz(a.bis)}`;
}
/* Antippen im Notenbild: Takt allein waehlen, ausserhalb der Auswahl bis
   dorthin erweitern, innerhalb aufheben; Uebungsnummer = ganze Zeile.
   Liefert { neu } oder null (nichts Passendes angetippt). */
function loopNachTippen(e, a, S) {
    const nrEl = e.target.closest('.uebung-nr');
    const feld = e.target.closest('.takt-feld');
    if (nrEl) {
        const z = loopTakte(Number(nrEl.dataset.von), Number(nrEl.dataset.bis), S);
        return { neu: a && a.von === z.von && a.bis === z.bis ? null : z };
    }
    if (!feld) return null;
    const z = loopTakte(Number(feld.dataset.takt), Number(feld.dataset.takt), S);
    const achtel = achtelAn(e.clientX, feld.ownerSVGElement);
    if (!a) return { neu: z };
    if (achtel !== null ? achtel >= a.von && achtel <= a.bis : z.von >= a.von && z.bis <= a.bis) return { neu: null };
    return { neu: { von: Math.min(a.von, z.von), bis: Math.max(a.bis, z.bis), s: S } };
}
/* Achtel unter einer Bildschirm-x-Stelle in einer Notenzeile - ueber die
   Spiel-Flaechen [data-spiel] (je eine Zaehlzeit breit): linke Haelfte =
   Zaehlzeit, rechte = "+". */
function achtelAn(x, svg) {
    if (!svg) return null;
    let best = null, abstand = Infinity;
    svg.querySelectorAll('.bw-spiel[data-spiel]').forEach(r => {
        const b = r.getBoundingClientRect();
        const d = x < b.left ? b.left - x : x > b.right ? x - b.right : 0;
        if (d < abstand) { abstand = d; best = Number(r.dataset.spiel) * 2 + (x >= b.left + b.width / 2 ? 1 : 0); }
    });
    return best;
}
/* Ziehen im Notenbild: vom Achtel unter dem Finger bis zum Achtel, wo
   losgelassen wird (auch ueber Zeilen hinweg). Erst ab 12 px Weg gilt es
   als Ziehen - sonst bleibt es ein Antippen; der Klick nach dem Ziehen
   wird verschluckt. touch-action: pan-y und user-select: none am
   Notenbild: senkrecht scrollen geht weiter, Text wird nicht markiert.
   o = { S(), aktuell(), vorschau(neu) (nur zeichnen), setzen(neu) } */
function loopZiehenEinrichten(host, o) {
    let start = null, gezogen = false;
    host.addEventListener('click', (e) => { if (gezogen) { gezogen = false; e.stopImmediatePropagation(); } }, true);
    host.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !e.target.closest('.takt-feld')) return;
        if (e.pointerType === 'mouse') e.preventDefault();   // keine Textauswahl beim Ziehen
        start = { x: e.clientX, y: e.clientY, achtel: achtelAn(e.clientX, e.target.closest('svg')), id: e.pointerId, zieht: false };
    });
    host.addEventListener('pointermove', (e) => {
        if (!start || e.pointerId !== start.id) return;
        if (!start.zieht && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) return;
        if (!start.zieht) { start.zieht = true; try { host.setPointerCapture(e.pointerId); } catch (f) { /* egal */ } }
        const unter = document.elementFromPoint(e.clientX, e.clientY);
        const svg = unter && unter.closest('svg.bw-system');
        const p = svg && host.contains(svg) ? achtelAn(e.clientX, svg) : null;
        if (p === null || start.achtel === null) return;
        const neu = { von: Math.min(start.achtel, p), bis: Math.max(start.achtel, p), s: o.S() };
        const a = o.aktuell();
        if (!a || a.von !== neu.von || a.bis !== neu.bis) o.vorschau(neu);
    });
    const ende = (e) => {
        if (!start || e.pointerId !== start.id) return;
        const zog = start.zieht;
        start = null;
        if (!zog) return;
        gezogen = e.type === 'pointerup';
        setTimeout(() => { gezogen = false; }, 400);
        const sel = window.getSelection && window.getSelection();
        if (sel) sel.removeAllRanges();
        o.setzen(o.aktuell());
    };
    host.addEventListener('pointerup', ende);
    host.addEventListener('pointercancel', ende);
}
/* Hervorhebung des Loop-Bereichs in Takt t (beginnt bei tx, endet bei x,
   je Zaehlzeit `schlag` breit, "+" ab der halben Breite). */
function loopAuswahlRect(aus, t, S, tx, x, schlag, y, h) {
    if (!aus) return '';
    const A = S * 2;
    const a = Math.max(aus.von, t * A) - t * A, b = Math.min(aus.bis, t * A + A - 1) - t * A;
    if (a > b) return '';
    const x1 = a === 0 ? tx - 3 : tx + a * schlag / 2, x2 = b === A - 1 ? x + 3 : tx + (b + 1) * schlag / 2;
    return `<rect class="takt-auswahl" x="${x1}" y="${y}" width="${x2 - x1}" height="${h}" rx="6"/>`;
}
/* Folge der Achtel fuer einen Durchlauf: Loop-Bereich, sonst die
   Abschnitte (Listen von Takten), jeder n-mal. */
function loopFolge(aus, abschnitte, n, S, plaetze) {
    const zuAchteln = (takte) => takte.flatMap(t => Array.from({ length: S * 2 }, (_, a) => t * S * 2 + a));
    const teile = aus && aus.bis < plaetze * 2
        ? [Array.from({ length: aus.bis - aus.von + 1 }, (_, i) => aus.von + i)]
        : abschnitte.map(zuAchteln);
    const folge = [];
    teile.forEach(a => { for (let d = 0; d < n; d++) folge.push(...a); });
    return folge;
}
/* Loop-Bereich waehrend des Abspielens geaendert: das naechste Achtel aus
   der neuen Folge - liegt es darin, geht es dort weiter, sonst am Anfang. */
function folgeUmstellen(folge, folgePos, neu) {
    const aktuell = folgePos < folge.length ? folge[folgePos] : null;
    const i = aktuell === null ? -1 : neu.indexOf(aktuell);
    return i >= 0 ? i : 0;
}
/* Cursor: senkrechter Strich in der Notenzeile des Platzes. f = Anteil
   der Zaehlzeit (0-1), r = Raster (Noten im Abstand zeit / r, die letzte
   Stelle reicht bis zur naechsten Zaehlzeit). */
function cursorImSchlag(f, r, einrueck, zeit, schlag) {
    const grenze = (r - 1) / r;
    return f <= grenze ? einrueck + f * zeit
        : einrueck + grenze * zeit + (f - grenze) / (1 - grenze) * (schlag - grenze * zeit);
}
function cursorWeg(hostId) { document.querySelectorAll(`#${hostId} .bw-cursor`).forEach(el => el.remove()); }
function cursorZeigen(hostId, platz, dx) {
    const feld = document.querySelector(`#${hostId} [data-spiel="${platz}"]`);
    if (!feld) { cursorWeg(hostId); return; }
    const svg = feld.ownerSVGElement;
    let strich = svg.querySelector('.bw-cursor');
    if (!strich) {
        cursorWeg(hostId);
        strich = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        strich.setAttribute('class', 'bw-cursor');
        const y = feld.y.baseVal.value;
        strich.setAttribute('y1', y); strich.setAttribute('y2', y + feld.height.baseVal.value - 2);
        svg.appendChild(strich);
    }
    const x = feld.x.baseVal.value - 2 + dx;
    strich.setAttribute('x1', x); strich.setAttribute('x2', x);
}
/* Letzte schon klingende Stelle aus einer Spur geplanter Noten. */
function spurJetzt(spur, ctx) {
    const jetzt = ctx.currentTime - (ctx.outputLatency || 0);
    for (let i = spur.length - 1; i >= 0; i--) if (spur[i].zeit <= jetzt) return { e: spur[i], f: Math.min(1, (jetzt - spur[i].zeit) / spur[i].dauer) };
    return null;
}

/* Mitlesen beim Abspielen: Cursor (Strich) oder Feld (Zaehlzeit farbig) -
   eins von beiden, gilt fuer Beat- und Drumset-Werkstatt, gemerkt in
   localStorage rw-mitlesen. Umgeschaltet wird nur per Klasse am <body>. */
let mitlesenArt = 'cursor';
try { if (localStorage.getItem('rw-mitlesen') === 'feld') mitlesenArt = 'feld'; } catch (e) { /* egal */ }
function mitlesenZeichnen() {
    document.body.classList.toggle('mitlesen-feld', mitlesenArt === 'feld');
    document.querySelectorAll('[data-mitlesen]').forEach(b => b.classList.toggle('an', b.dataset.mitlesen === mitlesenArt));
}
document.addEventListener('DOMContentLoaded', () => {
    mitlesenZeichnen();
    document.querySelectorAll('[data-mitlesen]').forEach(b => b.addEventListener('click', () => {
        mitlesenArt = b.dataset.mitlesen;
        try { localStorage.setItem('rw-mitlesen', mitlesenArt); } catch (e) { /* egal */ }
        mitlesenZeichnen();
    }));
});

/* Beat-Werkstatt: Antippen und Ziehen im Notenbild. */
function bwAnzeigeAngetippt(e) {
    const r = loopNachTippen(e, bwLoopAuswahl, bwS());
    if (r) bwLoopSetzen(r.neu);
}
function bwLoopSetzen(neu) {
    bwLoopAuswahl = neu;
    if (neu) beat.loop = true;
    bwAenderung();
    BeatSpieler.folgeNeu();
}
/* Reihenfolge der Plaetze fuer einen Durchlauf: Loop-Bereich oder ganzes
   Stueck, jeweils "durchgaenge"-mal - bei "Als Uebung" jede Zeile fuer sich. */
function bwPlatzFolge() {
    const abschnitte = beat.alsUebung ? bwZeilen(bwAnzeigeProZeile) : [Array.from({ length: beat.takte }, (_, t) => t)];
    return loopFolge(bwLoopAuswahl, abschnitte, beat.durchgaenge, bwS(), bwPlaetze());
}

/* ---------- Druckblatt (A4) und PDF ----------
   Eigenes Blatt #bw-druck ausserhalb von <main>: Kopfzeile wie in der
   Rhythmus-Werkstatt (Titel, Name/Klasse/Datum), darunter die Notenzeilen,
   auf eine Seite eingepasst. Farbig nur, wenn "Farbe an" - dann als feste
   Farben (das Blatt liegt ausserhalb von #reiter-beat, und das PDF hat
   gar kein Stylesheet). */
const BW_DRUCKFARBEN = { 'ellipse.bw-bass': '#2563eb', 'ellipse.bw-snare': '#ea580c', 'path.bw-becken': '#a16207' };
function bwTitel() { return (document.getElementById('bw-titel').value || '').trim(); }
function bwDruckZeichnen() {
    document.getElementById('bw-druck-titel').textContent = bwTitel() || '🥁 Beat-Werkstatt';
    const host = document.getElementById('bw-druck-noten');
    // Groesse aus der Druckvorschau: 100 % = Massstab 1,15; passt das nicht
    // auf eine Seite, wird so gross wie moeglich gedruckt (begrenzt)
    const ziel = 1.15 * druckGroesse('beat');
    const { p, skala } = bwEinpassen(DRUCK_BREITE, DRUCK_HOEHE, DRUCK_ZEILENABSTAND, ziel, ziel);
    host.innerHTML = bwSystemeHtml(p, skala);
    host.querySelectorAll('.bw-system').forEach(svg => {
        svg.style.width = svg.getAttribute('width') + 'px';
        svg.style.height = svg.getAttribute('height') + 'px';
        if (!beat.farbe) return;
        Object.entries(BW_DRUCKFARBEN).forEach(([sel, farbe]) =>
            svg.querySelectorAll(sel).forEach(el => el.setAttribute(sel.startsWith('path') ? 'stroke' : 'fill', farbe)));
    });
    return { begrenzt: skala < ziel - 1e-6 };
}
function bwDruckvorschauOeffnen() {
    Druckvorschau.oeffnen({
        werkstatt: 'beat',
        blatt: () => {
            const { begrenzt } = bwDruckZeichnen();
            return { svgs: [...document.querySelectorAll('#bw-druck-noten .bw-system')], begrenzt, titel: bwTitel(), kopfErsatz: '🥁 Beat-Werkstatt' };
        },
        pdf: bwPdfHerunterladen,
        drucken: () => { bwDruckZeichnen(); window.print(); }
    });
}
function bwDrucken() {
    bwDruckZeichnen();
    window.print();
}
async function bwPdfHerunterladen() {
    try {
        bwDruckZeichnen();
        const svgs = [...document.querySelectorAll('#bw-druck-noten .bw-system')];
        const pdf = await blattPdf(svgs, bwTitel(), '🥁 Beat-Werkstatt', 'Beat');
        const name = exportDateiname(bwTitel() || 'Beat', bwS() + '/4', beat.bpm, 'mp3').replace(/_\d+bpm\.mp3$/, '.pdf');
        blobHerunterladen(pdf, name);
    } catch (e) {
        zeigeToast(e.message, 'danger');
    }
}

function bwSchalterZeichnen() {
    document.querySelectorAll('[data-bw-modus]').forEach(b => b.classList.toggle('an', b.dataset.bwModus === beat.modus));
    document.getElementById('bw-backbeat').checked = beat.backbeat;
    document.getElementById('bw-backbeat-text').textContent = 'Snare auf ' + bwBackbeatText();
    const ta = document.getElementById('bw-taktart');
    const fest = [4, 3, 2].includes(bwS());
    if (document.activeElement !== ta) ta.value = fest && !bwTaktartEigen ? String(bwS()) : 'eigene';
    document.getElementById('bw-taktart-eigen').classList.toggle('hidden', ta.value !== 'eigene');
    const ez = document.getElementById('bw-zaehler');
    if (document.activeElement !== ez) ez.value = bwS();
    document.getElementById('bw-ghost').checked = bwGhostModus;
    document.getElementById('bw-offen').checked = bwOffenModus;
    document.getElementById('bw-editor').classList.toggle('ghost-modus', bwGhostModus || bwOffenModus);
    document.getElementById('bw-takte-anzeige').textContent = beat.takte;
    document.getElementById('bw-takte-minus').disabled = beat.takte <= 1;
    document.getElementById('bw-takte-plus').disabled = beat.takte >= BEAT_TAKTE_MAX;
    document.getElementById('bw-zaehlzeiten').checked = beat.zaehlzeiten;
    document.getElementById('bw-loop').checked = beat.loop;
    document.getElementById('bw-als-uebung').checked = beat.alsUebung;
    document.getElementById('bw-durchgaenge-wert').textContent = beat.durchgaenge + '×';
    document.getElementById('bw-pro-zeile-wert').textContent = beat.proZeile || 'auto';
    document.getElementById('bw-groesse-wert').textContent = (beat.fit && bwFitProzent ? bwFitProzent : beat.groesse) + '%';
    document.getElementById('bw-groesse-fit').classList.toggle('an', !!beat.fit);
    if (bwMetro) bwMetro.zeichnen();
    document.getElementById('reiter-beat').classList.toggle('bw-bunt', beat.farbe);
    document.getElementById('bw-farbe').innerHTML = beat.farbe
        ? '<i class="fa-solid fa-palette"></i> Farbe aus' : '<i class="fa-solid fa-palette"></i> Farbe an';
    document.querySelectorAll('[data-bw-stumm]').forEach(b => {
        const stumm = beat.stumm[b.dataset.bwStumm];
        b.classList.toggle('stumm', stumm);
        b.title = stumm ? 'Stumm – antippen zum Einschalten' : 'Hörbar – antippen zum Stummschalten';
    });
    const legende = beat.modus === 'easy'
        ? 'Eine Ebene: Hi-Hat-Rhythmus mit den Bausteinen setzen. Dann im Platz antippen – auf Höhe der Becken: Becken an/aus, Mitte: <span class="bw-punkt bw-snare"></span> Snare an/aus, unten: <span class="bw-punkt bw-bass"></span> Bassdrum an/aus. Das geht an jeder Sechzehntel-Stelle; oben bei den Balken nur auswählen.'
        : 'Ein Notensystem, zwei Ebenen: oben <span class="bw-punkt bw-becken"></span> Hi-Hat / Becken (Hälse nach oben), unten <span class="bw-punkt bw-bass"></span> Bassdrum und <span class="bw-punkt bw-snare"></span> Snare (Hälse nach unten). Oben oder unten in einen Platz tippen wählt die Ebene.';
    document.getElementById('bw-legende').innerHTML = legende +
        (beat.backbeat ? ` <span class="bw-hinweis-bb">Backbeat an: Snare auf ${bwBackbeatText()} kommt automatisch dazu (blass).</span>` : '') +
        (bwGhostModus ? ' <span class="bw-hinweis-bb">Ghost Notes an: Note antippen = leise, in Klammern.</span>' : '') +
        (bwOffenModus ? ' <span class="bw-hinweis-bb">Hi-Hat öffnen an: Hi-Hat antippen = offen (o) / zu.</span>' : '');
}

function bwZeichnen() {
    if (bwLoopAuswahl && (bwLoopAuswahl.bis >= bwPlaetze() * 2 || bwLoopAuswahl.s !== bwS())) bwLoopAuswahl = null;
    bwSchalterZeichnen();
    bwEditorZeichnen();
    bwPaletteZeichnen();
    bwAnzeigeZeichnen();
}

/* Moduswechsel: Ist der Ziel-Modus noch leer, wird der Beat uebernommen -
   zusammengelegt (zwei Ebenen -> Easy) bzw. aufgeteilt (Easy -> zwei Ebenen). */
function bwModusSetzen(modus) {
    if (modus === beat.modus) return;
    const n = bwPlaetze();
    const leer = (eb) => beat[eb].slice(0, n).every(s => !s);
    if (modus === 'easy' && leer('easy') && !(leer('oben') && leer('unten'))) {
        for (let p = 0; p < n; p++) {
            const m = platzKarte(beat.oben[p]);
            platzKarte(beat.unten[p]).forEach((inst, k) => m.set(k, [...(m.get(k) || []), ...inst]));
            beat.easy[p] = platzAusKarte(m);
        }
        zeigeToast('Beat in eine Ebene übernommen.', 'info');
    } else if (modus === 'profi' && leer('oben') && leer('unten') && !leer('easy')) {
        for (let p = 0; p < n; p++) {
            const mo = new Map(), mu = new Map();
            platzKarte(beat.easy[p]).forEach((inst, k) => {
                const g = ghostMarken(inst);
                const b = inst.filter(x => BEAT_BECKEN[x]), t = inst.filter(x => BEAT_TROMMEL[x]);
                if (b.length) mo.set(k, [...b, ...g]);
                if (t.length) mu.set(k, [...t, ...g]);
            });
            beat.oben[p] = platzAusKarte(mo);
            beat.unten[p] = platzAusKarte(mu);
        }
        zeigeToast('Beat auf zwei Ebenen aufgeteilt.', 'info');
    }
    beat.modus = modus;
    bwAktiv = { ebene: bwEbenen()[0], platz: 0 };
    bwAenderung();
}

/* Taktart wechseln: jeder Takt behaelt seine ersten Zaehlzeiten, neue
   bleiben leer. Was beim Verkleinern wegfaellt, merkt sich bwTaktRest -
   zurueck auf die groessere Taktart, und es ist wieder da (nur solange
   die Seite offen ist). */
const bwTaktRest = { oben: [], unten: [], easy: [] };
function bwTaktartSetzen(neu) {
    const S2 = Math.max(1, Math.min(BW_SCHLAEGE_MAX, Math.round(Number(neu) || 4)));
    const S1 = bwS();
    if (S2 === S1) return;
    ['oben', 'unten', 'easy'].forEach(eb => {
        const alt = beat[eb], liste = [];
        for (let t = 0; t < BEAT_TAKTE_MAX; t++) {
            const rest = bwTaktRest[eb][t] || [];
            for (let s = 0; s < S1; s++) rest[s] = alt[t * S1 + s] || null;
            bwTaktRest[eb][t] = rest;
            for (let s = 0; s < S2; s++) liste[t * S2 + s] = rest[s] || null;
        }
        beat[eb] = liste;
    });
    beat.schlaege = S2;
    bwAktiv.platz = Math.min(bwAktiv.platz, bwPlaetze() - 1);
    bwAenderung();
}

function bwVorlageLaden(nr) {
    const v = BEAT_VORLAGEN[nr];
    if (!v) return;
    const kopie = (s) => s ? { code: s.code, inst: s.inst.map(i => i.slice()) } : null;
    for (let p = 0; p < bwPlaetze(); p++) {
        const q = bwMusterPlatz(p);
        beat.oben[p] = kopie(v.oben[q]);
        beat.unten[p] = kopie(v.unten[q]);
        const m = platzKarte(v.oben[q]);
        platzKarte(v.unten[q]).forEach((inst, k) => m.set(k, [...(m.get(k) || []), ...inst]));
        beat.easy[p] = platzAusKarte(m);
    }
    beat.backbeat = v.backbeat;
    zeigeToast(`Vorlage „${v.name}“ geladen` + (v.backbeat ? ' – mit Backbeat.' : '.'), 'info');
    bwAenderung();
}

function bwNoteWechseln(ebene, platz, k, angetippt) {
    const roh = bwDaten(ebene)[platz];
    const m = platzKarte(roh);
    // Noch keine eigene Note an der Stelle (nur der automatische Backbeat):
    // dann wird sie zur eigenen - mit dem naechsten Instrument nach der Snare.
    const jetzt = m.get(k) || (ebene === 'easy' ? [beat.stift.becken] : ebene === 'unten' ? ['s'] : [beat.stift.becken]);
    if (bwOffenModus && ebene !== 'unten') {
        const neu = m.get(k) && hiHatOeffnen(m.get(k));
        if (!neu) { zeigeToast('Hi-Hat öffnen geht nur bei einer Hi-Hat.', 'info'); return; }
        m.set(k, instSortieren(neu));
    } else if (bwGhostModus) {
        // Ghost-Modus: nur das angetippte Instrument leise (in Klammern) an/aus;
        // eine nur automatische Backbeat-Snare wird dabei zur eigenen Note.
        // Daneben getippt (Hals): Snare, sonst das unterste Instrument.
        const basis = m.get(k) || ['s'];
        const echte = echteInst(basis);
        const x = echte.includes(angetippt) ? angetippt : echte.includes('s') ? 's' : echte[echte.length - 1];
        m.set(k, ghostUmschalten(basis, x));
    } else {
        m.set(k, instWeiter(ebene, jetzt));
    }
    const neu = platzAusKarte(m);
    bwSetzen(ebene, platz, neu);
    bwVorhoeren({ code: 'V', inst: [m.get(k)] });
}

/* Easy-Raster angetippt: an Sechzehntel-Stelle k das Instrument der Zeile
   an/aus (Becken mit dem gewaehlten Becken-Stift). Der Baustein ergibt sich
   aus den Einsaetzen von selbst. Im Ghost-Modus: Note leise an/aus. */
function bwRasterTippen(platz, k, reihe) {
    const m = platzKarte(bwDaten('easy')[platz]);
    let note = (m.get(k) || []).slice();
    const echt = echteInst(note);
    const auto = abgeleitet('easy', platz);
    if (!bwGhostModus && reihe === 's' && k === 0 && !note.includes('s') && auto && auto.auto) {
        zeigeToast('Diese Snare kommt vom Backbeat – zum Entfernen den Backbeat ausschalten.', 'info');
        return;
    }
    if (bwOffenModus && reihe === 'becken') {
        const neu = hiHatOeffnen(note);
        if (neu) note = neu;
        else if (!echt.some(x => BEAT_BECKEN[x])) note = [...note, 'ho'];
        else { zeigeToast('Hi-Hat öffnen geht nur bei einer Hi-Hat.', 'info'); return; }
    } else if (bwGhostModus) {
        // Nur das Instrument dieser Zeile leise machen
        const ziele = echt.filter(x => reihe === 'becken' ? BEAT_BECKEN[x] : x === reihe);
        if (!ziele.length) { zeigeToast('Ghost Notes: In dieser Zeile ist hier noch keine Note – erst Ghost Notes ausschalten und eine setzen.', 'info'); return; }
        ziele.forEach(x => { note = ghostUmschalten(note, x); });
    } else if (reihe === 'becken') {
        note = echt.some(x => BEAT_BECKEN[x]) ? note.filter(x => !BEAT_BECKEN[x]) : [...note, beat.stift.becken];
    } else if (note.includes(reihe)) {
        note = note.filter(x => x !== reihe);
    } else {
        note = [...note, reihe];
    }
    if (echteInst(note).length) m.set(k, instSortieren(note)); else m.delete(k);
    bwSetzen('easy', platz, platzAusKarte(m));
    if (m.get(k)) bwVorhoeren({ code: 'V', inst: [m.get(k)] });
}

/* ============================================================
   GEMEINSAM FUER BEAT- UND DRUMSET-WERKSTATT: Takte verschieben,
   benannte Blaetter, Link kopieren
   ============================================================ */

/* Taktkopf als Griff: anfassen und ziehen verschiebt den ganzen Takt.
   Zeigerereignisse wie im Rhythmus-Editor (HTML5-Drag feuert auf dem iPad
   nicht); der Editor wird bei jeder Aenderung neu gezeichnet, deshalb
   haengt alles am Editor-Kasten selbst. verschieben(von, nach): nach =
   neue Position des Takts (0-basiert). */
function taktGriffHtml(t) {
    return `<span class="bw-takt-griff" data-takt="${t}" title="Anfassen und ziehen: Takt an eine andere Stelle verschieben">` +
        `<i class="fa-solid fa-grip-vertical"></i> Takt ${t + 1}</span>`;
}
function taktZiehenEinrichten(host, verschieben) {
    let zug = null;
    const kaesten = () => [...host.querySelectorAll('.bw-takt')];
    const zielLoeschen = () => host.querySelectorAll('.bw-takt.ziel-vor, .bw-takt.ziel-nach')
        .forEach(k => k.classList.remove('ziel-vor', 'ziel-nach'));
    // Einfuegestelle 0..n (vor Takt i) fuer den Zeiger: naechster Kasten, linke/rechte Haelfte
    function stelleAn(x, y) {
        let bester = -1, besterAbstand = Infinity;
        kaesten().forEach((k, i) => {
            const r = k.getBoundingClientRect();
            const abstand = Math.max(0, r.top - y, y - r.bottom) + Math.max(0, r.left - x, x - r.right);
            if (abstand < besterAbstand) { besterAbstand = abstand; bester = i; }
        });
        if (bester < 0) return null;
        const r = kaesten()[bester].getBoundingClientRect();
        return x < r.left + r.width / 2 ? bester : bester + 1;
    }
    function aufraeumen() {
        if (!zug) return;
        if (zug.geist) zug.geist.remove();
        if (zug.kasten) zug.kasten.classList.remove('gezogen');
        zielLoeschen();
        document.removeEventListener('pointermove', bewegen);
        document.removeEventListener('pointerup', loslassen);
        document.removeEventListener('pointercancel', abbrechen);
        zug = null;
    }
    function bewegen(e) {
        if (!zug) return;
        if (!zug.gezogen && Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 8) return;
        e.preventDefault();
        if (!zug.gezogen) {
            zug.gezogen = true;
            zug.kasten.classList.add('gezogen');
            const r = zug.kasten.getBoundingClientRect();
            zug.geist = zug.kasten.cloneNode(true);
            zug.geist.classList.add('bw-takt-geist');
            zug.geist.style.width = r.width + 'px';
            zug.dx = zug.x - r.left; zug.dy = zug.y - r.top;
            document.body.appendChild(zug.geist);
        }
        zug.geist.style.left = (e.clientX - zug.dx) + 'px';
        zug.geist.style.top = (e.clientY - zug.dy) + 'px';
        zielLoeschen();
        const stelle = stelleAn(e.clientX, e.clientY);
        const k = kaesten();
        if (stelle === null || stelle === zug.von || stelle === zug.von + 1) return;
        if (stelle < k.length) k[stelle].classList.add('ziel-vor');
        else k[k.length - 1].classList.add('ziel-nach');
    }
    function loslassen(e) {
        if (!zug) return;
        const { von, gezogen } = zug;
        const stelle = gezogen ? stelleAn(e.clientX, e.clientY) : null;
        aufraeumen();
        if (stelle === null || stelle === von || stelle === von + 1) return;
        verschieben(von, stelle > von ? stelle - 1 : stelle);
    }
    function abbrechen() { aufraeumen(); }
    host.addEventListener('pointerdown', (e) => {
        const griff = e.target.closest('.bw-takt-griff');
        if (!griff || zug || e.button > 0) return;
        e.preventDefault();
        zug = { von: Number(griff.dataset.takt), x: e.clientX, y: e.clientY, gezogen: false, kasten: griff.closest('.bw-takt') };
        document.addEventListener('pointermove', bewegen, { passive: false });
        document.addEventListener('pointerup', loslassen);
        document.addEventListener('pointercancel', abbrechen);
    });
}
/* Liste in Takt-Stuecke zu je s Plaetzen, Takt von an Stelle nach. Takte
   hinter "takte" (beim Verkleinern versteckt) bleiben, wo sie sind. */
function plaetzeTaktVerschieben(liste, takte, s, von, nach) {
    const stuecke = [];
    for (let t = 0; t < takte; t++) stuecke.push(Array.from({ length: s }, (_, i) => liste[t * s + i] || null));
    const [takt] = stuecke.splice(von, 1);
    stuecke.splice(nach, 0, takt);
    const neu = liste.slice();
    stuecke.forEach((st, t) => st.forEach((p, i) => { neu[t * s + i] = p; }));
    return neu;
}
/* Takt t (je s Plaetze) aus der flachen Liste nehmen; alles dahinter -
   auch beim Verkleinern versteckte Takte - rueckt um einen Takt vor. */
/* Takt t kopieren: die Kopie steht direkt dahinter, alles danach rutscht
   einen Takt weiter (vorher wurde der naechste Takt ueberschrieben). */
function plaetzeTaktEinfuegen(liste, takte, s, t, kopie) {
    const neu = liste.slice(0, takte * s);
    while (neu.length < takte * s) neu.push(null);
    const takt = neu.slice(t * s, t * s + s).map(kopie);
    neu.splice((t + 1) * s, 0, ...takt);
    return neu;
}
function plaetzeTaktLoeschen(liste, s, t) {
    const neu = liste.slice();
    neu.splice(t * s, s);
    return neu;
}
function taktLoeschenHtml(t) {
    return `<button type="button" class="bw-kopieren bw-takt-weg" data-takt="${t}" title="Diesen Takt löschen (Strg+Z holt ihn zurück)" aria-label="Takt ${t + 1} löschen"><i class="fa-regular fa-trash-can"></i></button>`;
}

/* Benannte Blaetter je Reiter (nur in diesem Browser) und "Link kopieren".
   Ein Blatt ist einfach der Link-Text (Hash ohne #) - Laden = Link
   uebernehmen, so gibt es nur ein Format. o: { praefix ('bw'/'ds'),
   schluessel (localStorage), bauen() -> Hash, uebernehmen(hash), titel() }. */
function blattLeisteEinrichten(o) {
    const id = (n) => document.getElementById(o.praefix + '-' + n);
    const lesen = () => {
        try { const x = JSON.parse(localStorage.getItem(o.schluessel) || '{}'); return x && typeof x === 'object' ? x : {}; }
        catch (e) { return {}; }
    };
    const schreiben = (alle) => {
        try { localStorage.setItem(o.schluessel, JSON.stringify(alle)); return true; }
        catch (e) { zeigeToast('Speichern geht in diesem Browser nicht (privates Fenster?).', 'danger'); return false; }
    };
    const wahl = id('blatt-wahl');
    const auswahlZeichnen = (name) => {
        const namen = Object.keys(lesen()).sort((a, b) => a.localeCompare(b, 'de'));
        wahl.innerHTML = '<option value="">Blatt laden…</option>' +
            namen.map(n => `<option value="${n.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">${n.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</option>`).join('');
        wahl.value = name || '';
    };
    auswahlZeichnen();
    id('blatt-speichern').addEventListener('click', () => {
        const name = (prompt('Name für dieses Blatt:', wahl.value || o.titel()) || '').trim();
        if (!name) return;
        const alle = lesen();
        const ueberschreibt = Object.prototype.hasOwnProperty.call(alle, name);
        if (ueberschreibt && !confirm(`„${name}" gibt es schon – überschreiben?`)) return;
        alle[name] = o.bauen();
        if (!schreiben(alle)) return;
        auswahlZeichnen(name);
        zeigeToast(ueberschreibt ? `„${name}" überschrieben.` : `„${name}" gespeichert.`, 'success');
    });
    wahl.addEventListener('change', () => {
        const name = wahl.value;
        const blatt = name && lesen()[name];
        if (!blatt) return;
        o.uebernehmen(blatt);
        zeigeToast(`„${name}" geladen.`, 'info');
    });
    id('blatt-loeschen').addEventListener('click', () => {
        const name = wahl.value;
        if (!name) { zeigeToast('Wähle erst ein gespeichertes Blatt aus.', 'danger'); return; }
        if (!confirm(`„${name}" wirklich löschen?`)) return;
        const alle = lesen();
        delete alle[name];
        if (!schreiben(alle)) return;
        auswahlZeichnen();
        zeigeToast(`„${name}" gelöscht.`, 'info');
    });
    id('link-kopieren').addEventListener('click', () => urlKopieren(location.origin + location.pathname + '#' + o.bauen()));
}

/* ---------- Beat als Link (Format in link.js) ---------- */
function bwLinkStand() {
    const n = bwPlaetze();
    const liste = (eb) => Array.from({ length: n }, (_, p) => beat[eb][p] || null);
    const x = {
        modus: beat.modus, schlaege: beat.schlaege, takte: beat.takte,
        titel: beat.titel, bpm: beat.bpm, backbeat: beat.backbeat, zaehlzeiten: beat.zaehlzeiten,
        farbe: beat.farbe, metronom: beat.metronom, loop: beat.loop, alsUebung: beat.alsUebung,
        durchgaenge: beat.durchgaenge, proZeile: beat.proZeile
    };
    if (beat.modus === 'profi') { x.oben = liste('oben'); x.unten = liste('unten'); }
    else x.easy = liste('easy');
    return x;
}
function bwLinkUebernehmen(hash) {
    const x = beatLinkLesen(hash);
    if (!x) return false;
    ['schlaege', 'takte', 'titel', 'bpm', 'backbeat', 'zaehlzeiten', 'farbe', 'metronom', 'loop', 'alsUebung', 'durchgaenge', 'proZeile']
        .forEach(k => { beat[k] = x[k]; });
    beat.modus = x.modus;
    if (x.modus === 'profi') {
        // Eine Ebene schon mit dem zusammengelegten Beat fuellen - so stimmt
        // der Moduswechsel sofort und zeigt keinen alten Stand
        beat.oben = x.oben; beat.unten = x.unten;
        beat.easy = x.oben.map((o, p) => {
            const m = platzKarte(o);
            platzKarte(x.unten[p]).forEach((inst, k) => m.set(k, [...(m.get(k) || []), ...inst]));
            return platzAusKarte(m);
        });
    } else {
        // Zwei Ebenen leer: der Moduswechsel teilt den Beat dann selbst auf
        beat.easy = x.easy; beat.oben = []; beat.unten = [];
    }
    ['oben', 'unten', 'easy'].forEach(eb => { bwTaktRest[eb] = []; });
    bwLoopAuswahl = null;
    bwTaktartEigen = ![4, 3, 2].includes(beat.schlaege);
    bwAktiv = { ebene: bwEbenen()[0], platz: 0 };
    document.getElementById('bw-titel').value = beat.titel;
    x.unbekannt.forEach(u => zeigeToast(`Unbekannter Platz „${u.code}" in Takt ${u.takt} – übersprungen`, 'danger'));
    bwAenderung();
    return true;
}
/* Takt t ganz herausnehmen, die folgenden ruecken nach. Ist es der
   einzige Takt, wird er nur geleert. */
function bwTaktLoeschen(t) {
    const S = bwS();
    ['oben', 'unten', 'easy'].forEach(eb => {
        if (beat.takte > 1) {
            beat[eb] = plaetzeTaktLoeschen(beat[eb], S, t);
            bwTaktRest[eb].splice(t, 1);
        } else beat[eb] = beat[eb].map((p, i) => (i < S ? null : p));
    });
    if (beat.takte > 1) beat.takte--;
    bwLoopAuswahl = null;
    bwAktiv.platz = Math.min(t, beat.takte - 1) * S;
    zeigeToast(`Takt ${t + 1} gelöscht – Strg+Z holt ihn zurück.`, 'info');
    bwAenderung();
}
function bwTaktVerschieben(von, nach) {
    const S = bwS();
    ['oben', 'unten', 'easy'].forEach(eb => {
        beat[eb] = plaetzeTaktVerschieben(beat[eb], beat.takte, S, von, nach);
        const rest = bwTaktRest[eb];
        if (rest.length) { const [r] = rest.splice(von, 1); rest.splice(nach, 0, r); }
    });
    bwLoopAuswahl = null;
    bwAktiv.platz = nach * S + (bwAktiv.platz % S);
    zeigeToast(`Takt ${von + 1} ist jetzt Takt ${nach + 1}.`, 'info');
    bwAenderung();
}

function bwEinrichten() {
    beatLaden();
    if (!beat.oben.some(Boolean) && !beat.unten.some(Boolean) && !beat.easy.some(Boolean)) {
        // Erster Besuch: mit dem Grundbeat starten statt mit leerem Blatt
        beat.takte = 2;
        const v = BEAT_VORLAGEN[0];
        for (let p = 0; p < 8; p++) {
            beat.oben[p] = v.oben[p % 4];
            beat.unten[p] = v.unten[p % 4];
            const m = platzKarte(v.oben[p % 4]);
            platzKarte(v.unten[p % 4]).forEach((inst, k) => m.set(k, [...(m.get(k) || []), ...inst]));
            beat.easy[p] = platzAusKarte(m);
        }
        beat.backbeat = true;
    }
    // Start mit einer Ebene: ist die noch leer, aber zwei Ebenen nicht,
    // wird der Beat dorthin uebernommen
    const leer = (eb) => beat[eb].slice(0, bwPlaetze()).every(x => !x);
    if (leer('easy') && !(leer('oben') && leer('unten'))) {
        beat.modus = 'profi';
        bwModusSetzen('easy');
    }
    bwAktiv = { ebene: bwEbenen()[0], platz: 0 };
    bwTaktartEigen = ![4, 3, 2].includes(bwS());

    const vorlage = document.getElementById('bw-vorlage');
    BEAT_VORLAGEN.forEach((v, i) => {
        const o = document.createElement('option');
        o.value = i; o.textContent = v.name;
        vorlage.appendChild(o);
    });
    vorlage.addEventListener('change', () => { if (vorlage.value !== '') bwVorlageLaden(Number(vorlage.value)); vorlage.value = ''; });

    document.querySelectorAll('[data-bw-modus]').forEach(b => b.addEventListener('click', () => bwModusSetzen(b.dataset.bwModus)));
    document.getElementById('bw-backbeat').addEventListener('change', (e) => { beat.backbeat = e.target.checked; bwAenderung(); });
    document.getElementById('bw-ghost').addEventListener('change', (e) => {
        bwGhostModus = e.target.checked;
        if (bwGhostModus) bwOffenModus = false;
        if (bwGhostModus) zeigeToast('Ghost Notes: Note antippen macht sie leise (in Klammern) – nochmal antippen hebt es auf.', 'info');
        bwZeichnen();
    });
    document.getElementById('bw-offen').addEventListener('change', (e) => {
        bwOffenModus = e.target.checked;
        if (bwOffenModus) {
            bwGhostModus = false;
            zeigeToast('Hi-Hat öffnen: Hi-Hat antippen öffnet sie (o) – nochmal antippen schließt sie.', 'info');
        }
        bwZeichnen();
    });
    const taktart = document.getElementById('bw-taktart');
    taktart.addEventListener('change', () => {
        bwTaktartEigen = taktart.value === 'eigene';
        if (bwTaktartEigen) { bwSchalterZeichnen(); document.getElementById('bw-zaehler').focus(); return; }
        bwTaktartSetzen(Number(taktart.value));
    });
    document.getElementById('bw-zaehler').addEventListener('change', (e) => bwTaktartSetzen(e.target.value));
    document.getElementById('bw-takte-minus').addEventListener('click', () => { beat.takte = Math.max(1, beat.takte - 1); bwAenderung(); });
    document.getElementById('bw-takte-plus').addEventListener('click', () => { beat.takte = Math.min(BEAT_TAKTE_MAX, beat.takte + 1); bwAenderung(); });
    neuEinrichten({
        knopf: document.getElementById('bw-leeren'),
        hatInhalt: () => ['oben', 'unten', 'easy'].some(eb => (beat[eb] || []).some(Boolean)),
        speichernKnopf: document.getElementById('bw-blatt-speichern'),
        wahl: document.getElementById('bw-blatt-wahl'),
        leeren: () => {
            BeatSpieler.stoppen();
            bwLoopSetzen(null);
            ['oben', 'unten', 'easy'].forEach(eb => { beat[eb] = []; });
            bwAktiv.platz = 0;
            beat.titel = ''; document.getElementById('bw-titel').value = '';
            bwAenderung();
        }
    });

    // Editor: Platz waehlen, Note antippen = Instrument wechseln, × = leeren
    document.getElementById('bw-editor').addEventListener('click', (e) => {
        const weg = e.target.closest('.bw-takt-weg');
        if (weg) { bwTaktLoeschen(Number(weg.dataset.takt)); return; }
        const kop = e.target.closest('.bw-kopieren');
        if (kop) {
            // Kopie direkt dahinter einfuegen, die folgenden Takte rutschen weiter
            const t = Number(kop.dataset.takt);
            if (beat.takte >= BEAT_TAKTE_MAX) { zeigeToast('Mehr als ' + BEAT_TAKTE_MAX + ' Takte gehen nicht.', 'danger'); return; }
            ['oben', 'unten', 'easy'].forEach(eb => {
                beat[eb] = plaetzeTaktEinfuegen(beat[eb], beat.takte, bwS(), t, q => (q ? { code: q.code, inst: q.inst.map(i => i.slice()) } : null));
                const rest = bwTaktRest[eb];
                if (rest.length > t) { rest.splice(t + 1, 0, rest[t] ? rest[t].slice() : undefined); rest.length = Math.min(rest.length, BEAT_TAKTE_MAX); }
            });
            beat.takte++;
            bwLoopAuswahl = null;
            bwAenderung();
            return;
        }
        const el = e.target.closest('.bw-platz');
        if (!el) return;
        const ebEl = e.target.closest('[data-ebene]');
        const eb = ebEl ? ebEl.dataset.ebene : bwAktiv.ebene;
        const platz = Number(el.dataset.platz);
        bwAktiv = { ebene: eb, platz };
        if (e.target.closest('.bw-weg')) bwSetzen(eb, platz, null);
        else {
            const note = e.target.closest('[data-k]');
            if (note && note.dataset.reihe) bwRasterTippen(platz, Number(note.dataset.k), note.dataset.reihe);
            else if (note) bwNoteWechseln(eb, platz, Number(note.dataset.k), note.dataset.inst);
        }
        bwAenderung();
    });

    // Werkzeug: Stift waehlen, Baustein setzen
    document.getElementById('bw-stifte').addEventListener('click', (e) => {
        if (e.target.closest('#bw-tauschen')) { bwTauschen(); return; }
        const c = e.target.closest('[data-stift]');
        if (!c) return;
        beat.stift[c.dataset.stift] = c.dataset.wert;
        bwAenderung();
    });
    document.getElementById('bw-palette').addEventListener('click', (e) => {
        const b = e.target.closest('[data-code]');
        if (b) bwBausteinSetzen(b.dataset.code);
    });
    document.addEventListener('keydown', bwTaste);
    document.getElementById('bw-mehr').addEventListener('click', () => { beat.mehr = !beat.mehr; bwAenderung(); });
    document.getElementById('bw-auffuellen').addEventListener('click', () => {
        const eb = bwAktiv.ebene;
        const vorbild = bwZuletzt[eb] || bwDaten(eb)[bwAktiv.platz] || bwDaten(eb).find(Boolean);
        if (!vorbild) { zeigeToast('Setz erst einen Baustein – der wird dann in alle leeren Plätze kopiert.', 'info'); return; }
        let n = 0;
        for (let p = 0; p < bwPlaetze(); p++) {
            if (!bwDaten(eb)[p]) { bwDaten(eb)[p] = { code: vorbild.code, inst: vorbild.inst.map(i => i.slice()) }; n++; }
        }
        zeigeToast(n ? `${n} leere Plätze gefüllt.` : 'Keine leeren Plätze in dieser Reihe.', 'info');
        bwAenderung();
    });
    document.getElementById('bw-reihe-leeren').addEventListener('click', () => {
        beat[bwAktiv.ebene] = [];
        bwAenderung();
    });

    // Abspielen
    document.getElementById('bw-abspielen').addEventListener('click', () => BeatSpieler.umschalten());
    const titel = document.getElementById('bw-titel');
    titel.value = beat.titel;
    titel.addEventListener('input', () => { beat.titel = titel.value.slice(0, 80); beatSpeichern(); });
    document.getElementById('bw-druckvorschau').addEventListener('click', bwDruckvorschauOeffnen);
    window.addEventListener('beforeprint', () => { if (document.body.classList.contains('druck-beat')) bwDruckZeichnen(); });
    // Vollbild nur fuer das Notenbild samt Abspiel-Leiste (Beamer)
    const vollKarte = document.getElementById('bw-anzeige-karte');
    const vollKnopf = document.getElementById('bw-vollbild');
    vollbildEinrichten(vollKarte, vollKnopf, () => bwAnzeigeZeichnen());
    const bwVorspielen = document.getElementById('bw-vorspielen');
    vorspielenKnopfZeichnen(bwVorspielen, true);
    bwVorspielen.addEventListener('click', () => { bwSelbst = !bwSelbst; vorspielenKnopfZeichnen(bwVorspielen, !bwSelbst); });
    bwMetro = werkstattMetronomBauen(document.getElementById('bw-metronom-kasten'), {
        bpm: () => beat.bpm, bpmSetzen: (x) => { beat.bpm = Math.max(BW_BPM_MIN, x); beatSpeichern(); },
        an: () => beat.metronom, anSetzen: (b) => { beat.metronom = b; beatSpeichern(); },
        vorlauf: () => beat.vorlauf, vorlaufSetzen: (n) => { beat.vorlauf = n; beatSpeichern(); },
        schlaege: bwS
    });
    vorlaufKnopfEinrichten(document.getElementById('bw-vorlauf'), () => beat.vorlauf, (n) => { beat.vorlauf = n; beatSpeichern(); });
    document.getElementById('bw-zaehlzeiten').addEventListener('change', (e) => { beat.zaehlzeiten = e.target.checked; bwAenderung(); });
    document.getElementById('bw-loop').addEventListener('change', (e) => { beat.loop = e.target.checked; beatSpeichern(); });
    document.getElementById('bw-als-uebung').addEventListener('change', (e) => { beat.alsUebung = e.target.checked; bwAenderung(); });
    stufenBinden('bw-durchgaenge-minus', 'bw-durchgaenge-plus', (r) => { beat.durchgaenge = Math.max(1, Math.min(10, beat.durchgaenge + r)); bwAenderung(); });
    stufenBinden('bw-pro-zeile-minus', 'bw-pro-zeile-plus', (r) => { beat.proZeile = Math.max(0, Math.min(BEAT_TAKTE_MAX, beat.proZeile + r)); bwAenderung(); });
    document.getElementById('bw-groesse-fit').addEventListener('click', () => { beat.fit = !beat.fit; beatSpeichern(); bwAnzeigeZeichnen(); bwSchalterZeichnen(); });
    stufenBinden('bw-groesse-minus', 'bw-groesse-plus', (r) => {
        // −/+ beendet die Automatik und macht ab der passenden Groesse weiter
        if (beat.fit) { beat.fit = false; if (bwFitProzent) beat.groesse = Math.round(bwFitProzent / 10) * 10; }
        beat.groesse = Math.max(60, Math.min(300, beat.groesse + 10 * r)); beatSpeichern(); bwSchalterZeichnen(); bwAnzeigeZeichnen(); });
    document.getElementById('bw-verdecken').addEventListener('click', (e) => {
        const an = vollKarte.classList.toggle('anzeige-verdeckt');
        e.currentTarget.innerHTML = an ? '<i class="fa-solid fa-eye"></i>' : '<i class="fa-solid fa-eye-slash"></i>';
        e.currentTarget.classList.toggle('an', an);
        e.currentTarget.title = an ? 'Notenbild zeigen' : 'Notenbild verdecken - erst hören, dann zeigen';
    });
    document.getElementById('bw-titel-speichern').addEventListener('click', () => document.getElementById('bw-blatt-speichern').click());
    document.getElementById('bw-farbe-anzeige').addEventListener('click', () => document.getElementById('bw-farbe').click());
    document.getElementById('bw-anzeige').addEventListener('click', bwAnzeigeAngetippt);
    loopZiehenEinrichten(document.getElementById('bw-anzeige'), {
        S: bwS, aktuell: () => bwLoopAuswahl,
        vorschau: (neu) => { bwLoopAuswahl = neu; bwAnzeigeZeichnen(); },
        setzen: bwLoopSetzen
    });
    document.getElementById('bw-loop-weg').addEventListener('click', () => bwLoopSetzen(null));
    document.getElementById('bw-farbe').addEventListener('click', () => { beat.farbe = !beat.farbe; bwAenderung(); });
    document.querySelectorAll('[data-bw-stumm]').forEach(b => b.addEventListener('click', () => {
        beat.stumm[b.dataset.bwStumm] = !beat.stumm[b.dataset.bwStumm];
        beatSpeichern(); bwSchalterZeichnen();
    }));

    taktZiehenEinrichten(document.getElementById('bw-editor'), bwTaktVerschieben);
    blattLeisteEinrichten({
        praefix: 'bw', schluessel: 'rw-beat-blaetter', titel: () => beat.titel,
        bauen: () => beatLinkBauen(bwLinkStand()), uebernehmen: bwLinkUebernehmen
    });
    window.addEventListener('hashchange', () => bwLinkUebernehmen(location.hash));

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { if (!document.getElementById('reiter-beat').classList.contains('hidden')) bwAnzeigeZeichnen(); }, 150);
    });
    // Beat-Link (#b=...) geht vor dem gespeicherten Stand
    if (!bwLinkUebernehmen(location.hash)) bwZeichnen();
    bwVerlauf = verlaufAnlegen(bwVerlaufStand, bwVerlaufSetzen);
}

document.addEventListener('DOMContentLoaded', () => {
    if (ANSICHT && ANSICHT !== 'werkstatt') return;   // Einbett-Ansichten zeigen nur die Rhythmus-Uebung (?ansicht=werkstatt: alles)
    bwEinrichten();
});
