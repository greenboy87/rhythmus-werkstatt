/* ============================================================
   DRUMSET-WERKSTATT: das ganze Schlagzeug in EINEM Notensystem -
   zuerst fuer Fills. Eigener Reiter neben Rhythmus- und Beat-Werkstatt.

   Instrumente (Lage wie im ueblichen Drum-Notensatz): Crash (Hilfslinie),
   Hi-Hat (ueber dem System), Ride (oberste Linie), Tom 1 (4. Zwischenraum),
   Tom 2 (4. Linie), Snare (3. Zwischenraum), Tom 3 (2. Zwischenraum),
   Bassdrum (1. Zwischenraum). Eine Stimme, alle Haelse nach oben.

   Ein Platz = eine Zaehlzeit = { r, n }: r ist das Raster (4 = Sechzehntel,
   3 = Achteltriolen, 6 = Sextolen), n[i] die Instrumente an Stelle i
   (leer = Pause). Das Raster haengt am Platz, nicht am Baustein - so geht
   jede Einsatzfolge, auch Triolen gemischt mit geraden Zaehlzeiten.
   Wie die Noten aussehen, ergibt sich erst beim Zeichnen (dsNotation):
   alles, was ins Sechzehntelraster passt, wird mit den Beat-Bausteinen
   notiert, eine Sextole aus lauter Achteltriolen als Triole.

   Bedienung: Instrument waehlen ("Stift"), dann
   - Baustein antippen: die gewaehlte Zaehlzeit bekommt diesen Rhythmus
     auf dem Instrument (Trommeln ersetzen Trommeln, Becken Becken; die
     anderen Instrumente bleiben stehen), danach naechster Platz.
   - im Platz an eine Stelle tippen: Instrument dort an/aus. Gleiche
     Familie wird ersetzt (Snare -> Tom 1), andere kommt dazu (Crash +
     Bassdrum).
   ============================================================ */

/* Reihenfolge = Knoepfe und Tasten, wie das Set vor einem steht:
   Zahlenreihe die Becken, obere Buchstabenreihe die Trommeln von der
   Snare zur Standtom, B die Bassdrum. */
const DS_INST = [
    { k: 'crash', name: 'Crash',        y: -8, fam: 'becken',  taste: '1' },
    { k: 'hh',    name: 'Hi-Hat',       y: -4, fam: 'becken',  taste: '2' },
    { k: 'ho',    name: 'Hi-Hat offen', y: -4, fam: 'becken',  taste: '3' },
    { k: 'ride',  name: 'Ride',         y: 0,  fam: 'becken',  taste: '4' },
    { k: 's',     name: 'Snare',        y: 12, fam: 'trommel', taste: 'q' },
    { k: 't1',    name: 'Tom 1',        y: 4,  fam: 'trommel', taste: 'w' },
    { k: 't2',    name: 'Tom 2',        y: 8,  fam: 'trommel', taste: 'e' },
    { k: 't3',    name: 'Tom 3',        y: 20, fam: 'trommel', taste: 'r' },
    { k: 'b',     name: 'Bassdrum',     y: 28, fam: 'bass',    taste: 'b' }
];
const DS = {};
DS_INST.forEach(i => { DS[i.k] = i; });
const DS_REIHE = DS_INST.map(i => i.k);
function dsSortieren(liste) {
    return [...new Set(liste)].filter(x => DS[x]).sort((a, b) => DS_REIHE.indexOf(a) - DS_REIHE.indexOf(b));
}
/* Farbe (nur mit "Farbe an"): Becken, Snare, Toms, Bassdrum */
function dsFarbe(k) { return DS[k].fam === 'becken' ? 'becken' : k === 's' ? 'snare' : k === 'b' ? 'bass' : 'tom'; }

/* Bausteine: alle 16 Einsatzfolgen im Sechzehntelraster (wie in der
   Beat-Werkstatt) und Triolen/Sextolen. m = Einsatz je Rasterstelle. */
const DS_BAUSTEINE = [
    ...BEAT_FORMEN.map(f => {
        const m = [0, 0, 0, 0];
        formEinsaetze(f.code).forEach(e => { m[e.k] = 1; });
        return { id: f.code, wort: f.wort, r: 4, m, mehr: !!f.mehr };
    }),
    { id: 'T',   wort: 'Achteltriole',                     r: 3, m: [1, 1, 1] },
    { id: 'TpT', wort: 'Triole mit Pause in der Mitte (Shuffle)', r: 3, m: [1, 0, 1] },
    { id: 'X',   wort: 'Sextole (Sechzehnteltriolen)',     r: 6, m: [1, 1, 1, 1, 1, 1] },
    { id: 'pTT', wort: 'Triole mit Pause am Anfang',       r: 3, m: [0, 1, 1], mehr: true },
    { id: 'TTp', wort: 'Triole mit Pause am Ende',         r: 3, m: [1, 1, 0], mehr: true },
    { id: 'ppT', wort: 'Triole: nur die letzte Note',      r: 3, m: [0, 0, 1], mehr: true },
    { id: 'Xa',  wort: 'Halbe Sextole vorn',               r: 6, m: [1, 1, 1, 0, 0, 0], mehr: true },
    { id: 'Xb',  wort: 'Halbe Sextole hinten',             r: 6, m: [0, 0, 0, 1, 1, 1], mehr: true }
];
const DS_BAUSTEIN = {};
DS_BAUSTEINE.forEach(b => { DS_BAUSTEIN[b.id] = b; });
/* Tasten der Bausteine: die geraden wie in der Beat-Werkstatt auf der
   mittleren Reihe (A S D F G H J K L Ö, Viertelpause = L, Achtelpause +
   Achtel = Ö), Triolen T Z U. P = ganze Zaehlzeit Pause. */
const DS_BAUSTEIN_TASTEN = { V: 'a', AA: 's', SSSS: 'd', AdS: 'f', SAd: 'g', ASS: 'h', SSA: 'j', SAS: 'k', Vp: 'l', pA: 'ö', T: 't', TpT: 'z', X: 'u' };

/* Zaehlsilben je Rasterstelle (die Zahl steht auf der Zaehlzeit selbst) */
const DS_SILBEN = { 4: ['', 'e', '+', 'e'], 3: ['', 'ta', 'ti'], 6: ['', 'ta', 'ti', '+', 'ta', 'ti'] };

/* ---------- Zustand ---------- */
const DS_SCHLUESSEL = 'rw-drumset';
const DS_TAKTE_MAX = 24;
const DS_SCHLAEGE_MAX = 12;
const ds = {
    titel: '', takte: 2, schlaege: 4, bpm: 90,
    plaetze: [], zaehlzeiten: true, farbe: false, metronom: false,
    loop: true, alsUebung: false, durchgaenge: 1, proZeile: 0,
    stift: 's', mehr: false,
    vorlauf: 0, groesse: 100
};
let dsMetro = null;   // Metronom-Kasten der Spieler-Leiste (js/spieler.js)
let dsAktiv = 0;
let dsLoopAuswahl = null;      // Loop-Bereich { von, bis, s } in Plaetzen (nicht gespeichert)
let dsAnzeigeProZeile = 4;     // zuletzt gezeichnete Takte je Zeile (fuer "Als Uebung" im auto-Modus)
let dsTaktartEigen = false;

function dsS() { return ds.schlaege; }
function dsPlaetze() { return ds.takte * dsS(); }
function dsLeer(r) { return { r, n: Array.from({ length: r }, () => []) }; }
function dsKopie(p) { return p ? { r: p.r, n: p.n.map(x => x.slice()) } : null; }
function dsPlatzGueltig(p) {
    if (!p || typeof p !== 'object' || ![3, 4, 6].includes(p.r) || !Array.isArray(p.n) || p.n.length !== p.r) return null;
    const n = p.n.map(x => dsSortieren(Array.isArray(x) ? x : []));
    return n.some(x => x.length) ? { r: p.r, n } : null;
}

function dsLaden() {
    try {
        const x = JSON.parse(localStorage.getItem(DS_SCHLUESSEL) || 'null');
        if (!x || typeof x !== 'object') return false;
        ds.takte = Math.max(1, Math.min(DS_TAKTE_MAX, Math.round(Number(x.takte) || 2)));
        ds.schlaege = Math.max(1, Math.min(DS_SCHLAEGE_MAX, Math.round(Number(x.schlaege) || 4)));
        ds.bpm = Math.max(20, Math.min(200, Math.round(Number(x.bpm) || 90)));
        ['zaehlzeiten', 'farbe', 'metronom', 'mehr', 'loop', 'alsUebung', 'fit'].forEach(k => { if (typeof x[k] === 'boolean') ds[k] = x[k]; });
        ds.durchgaenge = Math.max(1, Math.min(10, Math.round(Number(x.durchgaenge) || 1)));
        ds.vorlauf = Math.max(0, Math.min(VORLAUF_MAX_TAKTE, Math.round(Number(x.vorlauf) || 0)));
        ds.groesse = Math.max(60, Math.min(300, Math.round(Number(x.groesse) || 100)));
        ds.proZeile = Math.max(0, Math.min(DS_TAKTE_MAX, Math.round(Number(x.proZeile) || 0)));
        if (DS[x.stift]) ds.stift = x.stift;
        if (typeof x.titel === 'string') ds.titel = x.titel.slice(0, 80);
        ds.plaetze = Array.isArray(x.plaetze) ? x.plaetze.slice(0, DS_TAKTE_MAX * DS_SCHLAEGE_MAX).map(dsPlatzGueltig) : [];
        return true;
    } catch (e) { return false; }
}
function dsSpeichern() {
    try { localStorage.setItem(DS_SCHLUESSEL, JSON.stringify(ds)); } catch (e) { /* privates Fenster - dann eben nicht */ }
    if (dsVerlauf) dsVerlauf.merken();
}
/* Strg+Z: Noten, Takte und Taktart - nicht Tempo, Titel oder Stift. */
let dsVerlauf = null;
function dsVerlaufStand() { return JSON.stringify([ds.takte, ds.schlaege, ds.plaetze]); }
function dsVerlaufSetzen(text) {
    [ds.takte, ds.schlaege, ds.plaetze] = JSON.parse(text);
    dsTaktartEigen = ![4, 3, 2].includes(ds.schlaege);
    dsAenderung();
}

/* ---------- Vorlagen: Takt 1 Groove (Crash auf 1), Takt 2 Fill ----------
   Im Loop landet der Fill so auf dem Crash - wie in echt. */
function dsG(code, ...noten) {   // Sechzehntelraster aus Beat-Baustein
    const p = dsLeer(4);
    formEinsaetze(code).forEach((e, i) => { p.n[e.k] = dsSortieren([].concat(noten.length === 1 ? noten[0] : noten[i])); });
    return p;
}
function dsT(r, ...noten) {      // Triole (3) / Sextole (6), null = Pause
    const p = dsLeer(r);
    for (let i = 0; i < r; i++) {
        const x = noten.length === 1 ? noten[0] : noten[i];
        p.n[i] = x ? dsSortieren([].concat(x)) : [];
    }
    return p;
}
const DS_GROOVE = [dsG('AA', ['crash', 'b'], 'hh'), dsG('AA', ['hh', 's'], 'hh'), dsG('AA', ['hh', 'b'], 'hh'), dsG('AA', ['hh', 's'], 'hh')];
const DS_GROOVE_OHNE_CRASH = [dsG('AA', ['hh', 'b'], 'hh'), DS_GROOVE[1]];
const DS_VORLAGEN = [
    { name: 'Sechzehntel: Snare → Toms', fill: [dsG('SSSS', 's'), dsG('SSSS', 't1'), dsG('SSSS', 't2'), dsG('SSSS', 't3')] },
    { name: 'Achtel rund um die Toms', fill: [dsG('AA', 's'), dsG('AA', 't1'), dsG('AA', 't2'), dsG('AA', 't3')] },
    { name: 'Halber Takt (ab Zählzeit 3)', fill: [...DS_GROOVE_OHNE_CRASH, dsG('SSSS', 's', 's', 't1', 't1'), dsG('SSSS', 't2', 't2', 't3', 't3')] },
    { name: 'Triolen: Snare → Toms', fill: [dsT(3, 's'), dsT(3, 't1'), dsT(3, 't2'), dsT(3, 't3')] },
    { name: 'Sextolen (ab Zählzeit 3)', fill: [...DS_GROOVE_OHNE_CRASH, dsT(6, 's'), dsT(6, 't1', 't1', 't2', 't2', 't3', 't3')] },
    { name: 'Hände und Bassdrum', fill: [dsG('SSSS', 's', 's', 'b', 'b'), dsG('SSSS', 't1', 't1', 'b', 'b'), dsG('SSSS', 't2', 't2', 'b', 'b'), dsG('SSSS', 't3', 't3', 'b', 'b')] }
];

/* ============================================================
   NOTENSCHRIFT
   Etwas breiter als in der Beat-Werkstatt, damit auch sechs Noten
   einer Sextole nebeneinander Platz haben.
   ============================================================ */
const DS_ZEIT = 92, DS_SCHLAG = 108, DS_EINRUECK = 12;
const DS_HALS = 26, DS_BALKEN = 4.5, DS_PAUSE_Y = 14;
const DS_ANZEIGE_SKALA = 1.15;
const DS_SYSTEM_OBEN = -74, DS_SYSTEM_HOEHE = 122;

/* Wie ein Platz notiert wird: { tuplet (0, 3 oder 6), teile: [{ d Dauer in
   Schlaegen, w Notenwert fuers Zeichnen, inst, silbe }] } oder null (leer).
   Passt alles ins Sechzehntelraster, kommen die Beat-Bausteine zum Zug
   (Viertel, punktierte Achtel usw.); eine Sextole nur aus Achteltriolen
   wird als Triole notiert. */
function dsNotation(p) {
    if (!p) return null;
    const ein = [];
    p.n.forEach((x, i) => { if (x.length) ein.push(i); });
    if (!ein.length) return null;
    if (ein.every(i => (i * 4) % p.r === 0)) {
        const m = new Map();
        ein.forEach(i => m.set(i * 4 / p.r, p.n[i]));
        const code = FORM_NACH_MUSTER[[...m.keys()].sort((a, b) => a - b).join(',')];
        let v = 0;
        return {
            tuplet: 0,
            teile: BEAT_FORM[code].teile.map(t => {
                const k = Math.round(v * 4);
                v += t.d;
                return { d: t.d, w: t.d, inst: t.p ? [] : m.get(k), silbe: k ? DS_SILBEN[4][k] : null };
            })
        };
    }
    let r = p.r, schritt = 1;
    if (r === 6 && ein.every(i => i % 2 === 0)) { r = 3; schritt = 2; }
    const teile = [];
    for (let i = 0; i < r; i++) {
        teile.push({ d: 1 / r, w: r === 3 ? 0.5 : 0.25, inst: p.n[i * schritt], silbe: i ? DS_SILBEN[r][i] : null });
    }
    return { tuplet: r, teile };
}

function dsKopf(x, y, k) {
    const kl = `ds-kopf ds-${dsFarbe(k)}`;
    if (DS[k].fam === 'becken') {
        return `<path class="${kl}" d="M${x - 4.5} ${y - 4.5} L${x + 4.5} ${y + 4.5} M${x + 4.5} ${y - 4.5} L${x - 4.5} ${y + 4.5}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
    }
    return `<ellipse class="${kl}" cx="${x}" cy="${y}" rx="6.2" ry="4.5" transform="rotate(-18 ${x} ${y})" fill="currentColor"/>`;
}

/* Eine Zaehlzeit ab x0 zeichnen (eine Stimme, Haelse nach oben).
   Liegen zwei Koepfe eine Sekunde auseinander (z.B. Tom 1 + Tom 2),
   rutscht der obere wie ueblich rechts neben den Hals. */
function dsStimme(no, x0) {
    const teile = [];
    const noten = [];
    let v = 0;
    no.teile.forEach(t => {
        const px = x0 + DS_EINRUECK + v * DS_ZEIT;
        t.px = px;
        v += t.d;
        if (!t.inst || !t.inst.length) { teile.push(bwPause(px, t.w, DS_PAUSE_Y)); noten.push(null); return; }
        const ys = t.inst.map(x => DS[x].y);
        noten.push({ px, w: t.w, inst: t.inst, oben: Math.min(...ys), unten: Math.max(...ys) });
    });

    // Balkengruppen: aufeinanderfolgende Achtel/Sechzehntel, eine Pause trennt
    const gruppen = [];
    let g = [];
    noten.forEach(n => {
        if (n && n.w <= 0.75) { g.push(n); return; }
        if (g.length) gruppen.push(g);
        g = [];
        if (n) gruppen.push([n]);
    });
    if (g.length) gruppen.push(g);

    let ganzOben = DS_PAUSE_Y - 16;
    gruppen.forEach(gr => {
        const spitze = Math.min(...gr.map(n => n.oben)) - DS_HALS;
        ganzOben = Math.min(ganzOben, spitze);
        gr.forEach(n => {
            n.hx = n.px + 4.6;
            // von unten nach oben: Sekunde zum vorigen (nicht verschobenen) Kopf -> rechts daneben
            const reihe = n.inst.slice().sort((a, b) => DS[b].y - DS[a].y);
            let vorY = null, vorRechts = false;
            reihe.forEach(k => {
                const y = DS[k].y;
                const rechts = vorY !== null && vorY - y === 4 && !vorRechts;
                const x = rechts ? n.px + 10 : n.px;
                if (k === 'crash') teile.push(`<line x1="${Math.min(x, n.px) - 9}" y1="${y}" x2="${Math.max(x, n.px) + 9}" y2="${y}" stroke="currentColor" stroke-width="1.3"/>`);
                teile.push(dsKopf(x, y, k));
                if (n.w > 0.5 && n.w < 1) {
                    const aufLinie = y % 8 === 0;
                    teile.push(`<circle cx="${n.px + 11}" cy="${aufLinie ? y - 4 : y}" r="2.4" fill="currentColor"/>`);
                }
                vorY = y; vorRechts = rechts;
            });
            // Hals beim untersten Kopf: bei einem Becken-Kreuz am rechten oberen Arm
            const untenKreuz = DS[reihe[0]].fam === 'becken';
            teile.push(`<line x1="${n.hx}" y1="${untenKreuz ? n.unten - 4.5 : n.unten}" x2="${n.hx}" y2="${spitze}" stroke="currentColor" stroke-width="2.2" stroke-linecap="butt"/>`);
            if (n.inst.includes('ho')) {
                teile.push(`<circle cx="${n.hx}" cy="${spitze - 8}" r="3.3" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
                ganzOben = Math.min(ganzOben, spitze - 12);
            }
        });
        const y1 = spitze, y2 = spitze + 7;
        if (gr.length >= 2) {
            const a = gr[0].hx, b = gr[gr.length - 1].hx;
            teile.push(`<rect x="${a - 1.1}" y="${y1}" width="${b - a + 2.2}" height="${DS_BALKEN}" fill="currentColor"/>`);
            for (let i = 0; i < gr.length; i++) {
                if (gr[i].w > 0.25) continue;
                const rechts = i < gr.length - 1 && gr[i + 1].w <= 0.25;
                const links = i > 0 && gr[i - 1].w <= 0.25;
                let von, bis;
                if (rechts) { von = gr[i].hx; bis = gr[i + 1].hx; }
                else if (links) continue;
                else if (i > 0) { von = gr[i].hx - 8; bis = gr[i].hx; }
                else { von = gr[i].hx; bis = gr[i].hx + 8; }
                teile.push(`<rect x="${von - 1.1}" y="${y2}" width="${bis - von + 2.2}" height="${DS_BALKEN}" fill="currentColor"/>`);
            }
        } else if (gr[0].w <= 0.75) {
            const hx = gr[0].hx;
            const fahne = (y) => `<path d="M${hx} ${y} q 11 5 9 16 q -2 -8 -9 -9" fill="currentColor"/>`;
            teile.push(fahne(spitze));
            if (gr[0].w <= 0.25) teile.push(fahne(spitze + 8));
        }
    });

    // Triole/Sextole: Zahl ueber den Balken, Klammer, wenn nicht alles an einem Balken haengt
    if (no.tuplet) {
        const a = no.teile[0].px + 4.6, b = no.teile[no.teile.length - 1].px + 4.6;
        const mitte = (a + b) / 2, y = ganzOben - 8;
        const klammer = gruppen.length !== 1 || noten.some(n => !n);
        if (klammer) {
            teile.push(`<path d="M${a - 3} ${y + 4} V${y} H${mitte - 7} M${mitte + 7} ${y} H${b + 3} V${y + 4}" fill="none" stroke="currentColor" stroke-width="1.2"/>`);
        }
        teile.push(`<text class="ds-tuplet" x="${mitte}" y="${y + 4}" font-size="12" font-weight="800" font-style="italic" text-anchor="middle" font-family="DM Sans, sans-serif">${no.tuplet}</text>`);
    }
    return teile;
}

/* Ein Platz klein (Palette, Stift-Vorschau) - mit Notenlinien */
function dsPlatzSvg(p, breite) {
    const no = dsNotation(p);
    const linien = BW_LINIEN.map(y => `<line x1="0" y1="${y}" x2="${DS_SCHLAG}" y2="${y}" class="bw-linie" stroke="currentColor" stroke-width="1"/>`).join('');
    const inhalt = no ? dsStimme(no, 0).join('') : bwPause(DS_EINRUECK, 1, DS_PAUSE_Y);
    return `<svg viewBox="0 -62 ${DS_SCHLAG} 106" width="${breite || DS_SCHLAG}" class="bw-platz-svg">${linien}${inhalt}</svg>`;
}
/* Mini-Notensystem fuer den Instrument-Knopf: wo steht das Instrument? */
function dsLageSvg(k) {
    const y = DS[k].y;
    const linien = BW_LINIEN.map(l => `<line x1="-9" y1="${l}" x2="9" y2="${l}" stroke="currentColor" stroke-width="1" opacity=".45"/>`).join('');
    const hilfs = k === 'crash' ? `<line x1="-8" y1="-8" x2="8" y2="-8" stroke="currentColor" stroke-width="1.2"/>`
        : k === 'ho' ? `<circle cx="0" cy="-11" r="2.4" fill="none" stroke="currentColor" stroke-width="1.2"/>` : '';
    return `<svg class="ds-lage" viewBox="-10 -14 20 50" width="16" height="40" aria-hidden="true">${linien}${hilfs}${dsKopf(0, y, k)}</svg>`;
}

/* Eine Notenzeile mit den Takten aus taktListe */
/* Eine Notenzeile wie in der Beat-Werkstatt: Anfangsstrich, Taktangabe in
   der ersten Zeile (bei "Als Uebung" in jeder, dazu Nummer und
   Doppelstriche), ab 2 Durchgaengen Wiederholungszeichen. Je Takt eine
   Tippflaeche (data-takt) fuer den Loop-Bereich. nr = Zeilennummer. */
function dsSystemSvg(taktListe, erstes, letztes, skala, nr) {
    const sk = skala || DS_ANZEIGE_SKALA;
    const vorn = [], teile = [], felder = [];
    const wdh = ds.durchgaenge > 1, uebung = ds.alsUebung;
    const strich = (x, breite) => `<line x1="${x}" y1="0" x2="${x}" y2="32" stroke="currentColor" stroke-width="${breite}"/>`;
    const punkte = (x) => `<circle cx="${x}" cy="12" r="2.2" fill="currentColor"/><circle cx="${x}" cy="20" r="2.2" fill="currentColor"/>`;
    const feldY = DS_SYSTEM_OBEN + 4, feldH = DS_SYSTEM_HOEHE - 8;
    let x = 8;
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
        teile.push(`<text class="kopf" x="${x + 8}" y="8" font-size="17" font-weight="900" text-anchor="middle" dominant-baseline="middle" font-family="DM Sans, sans-serif">${dsS()}</text>`);
        teile.push(`<text class="kopf" x="${x + 8}" y="25" font-size="17" font-weight="900" text-anchor="middle" dominant-baseline="middle" font-family="DM Sans, sans-serif">4</text>`);
        x += 22;
    }
    if (uebung) {
        const von = taktListe[0], bis = taktListe[taktListe.length - 1];
        teile.push(uebungNrSvg(-15, 16, (nr || 0) + 1, von, bis, 'currentColor'));
    }
    if (erstes && wdh && !uebung) {
        teile.push(strich(x + 2, 4), strich(x + 7, 1.5), punkte(x + 13));
        x += 16;
    }
    x += 4;
    const aus = dsLoopAuswahl;
    taktListe.forEach((t, i) => {
        if (i > 0) {
            teile.push(strich(x, 1.6));
            x += 6;
        }
        const tx = x;
        for (let s = 0; s < dsS(); s++) {
            const platz = t * dsS() + s, sx = x + s * DS_SCHLAG;
            vorn.push(`<rect class="bw-spiel" data-spiel="${platz}" x="${sx + 2}" y="${DS_SYSTEM_OBEN + 18}" width="${DS_SCHLAG - 4}" height="${DS_SYSTEM_HOEHE - 22}" rx="6"/>`);
            const no = dsNotation(ds.plaetze[platz]);
            if (!no) { teile.push(bwPause(sx + DS_EINRUECK, 1, DS_PAUSE_Y)); }
            else teile.push(...dsStimme(no, sx));
            if (ds.zaehlzeiten) {
                const zy = DS_SYSTEM_OBEN + 12;
                teile.push(`<text class="zaehlzeit" x="${sx + DS_EINRUECK}" y="${zy}" font-size="11" font-weight="700" text-anchor="middle" font-family="DM Sans, sans-serif" opacity="${no && no.teile[0].inst && no.teile[0].inst.length ? 1 : .45}">${s + 1}</text>`);
                if (no) no.teile.forEach(tl => {
                    if (!tl.silbe || !tl.inst || !tl.inst.length) return;
                    teile.push(`<text class="zaehlzeit" x="${tl.px}" y="${zy}" font-size="11" font-weight="700" text-anchor="middle" font-family="DM Sans, sans-serif" opacity=".6">${tl.silbe}</text>`);
                });
            }
        }
        x += dsS() * DS_SCHLAG;
        const hell = loopAuswahlRect(aus, t, dsS(), tx, x, DS_SCHLAG, feldY, feldH);
        if (hell) vorn.unshift(hell);
        felder.push(`<rect class="takt-feld" data-takt="${t}" x="${tx - 3}" y="${feldY}" width="${x - tx + 6}" height="${feldH}" fill="transparent"/>`);
    });
    if ((letztes || uebung) && wdh) {
        // Punkte, duenn, dick - die Linien enden genau am dicken Strich (v91)
        teile.push(punkte(x + 1), strich(x + 7, 1.5), strich(x + 12, 4));
        if (ds.durchgaenge > 2) teile.push(`<text class="kopf" x="${x + 14}" y="-6" font-size="12" font-weight="800" text-anchor="end" font-family="DM Sans, sans-serif">${ds.durchgaenge}×</text>`);
        x += 14;
    } else if (letztes || uebung) {
        teile.push(strich(x + 2, 1.5), strich(x + 8, 4));
        x += 10;
    } else {
        teile.push(strich(x + 2, 1.6));
        x += 2;
    }
    const linien = BW_LINIEN.map(y => `<line x1="${linienVon}" y1="${y}" x2="${x}" y2="${y}" class="bw-linie-anzeige" stroke="currentColor" stroke-width="1.2"/>`).join('');
    const breite = x + 8;
    const links = uebung ? 26 : 0;   // Platz fuer die eingekreiste Uebungsnummer vor der Zeile
    return `<svg class="bw-system ds-system" viewBox="${-links} ${DS_SYSTEM_OBEN} ${breite + links} ${DS_SYSTEM_HOEHE}" width="${Math.round((breite + links) * sk)}" height="${Math.round(DS_SYSTEM_HOEHE * sk)}">${vorn.join('')}${linien}${teile.join('')}${felder.join('')}</svg>`;
}

/* ============================================================
   KLANG - Becken, Bassdrum und Summe aus der Beat-Werkstatt,
   Snare aus audio.js, Toms neu: Sinus mit Tonhoehenabfall wie die
   Bassdrum, nur hoeher und mit etwas Fell-Rauschen.
   ============================================================ */
const DS_TOM_HZ = { t1: 210, t2: 155, t3: 105 };
function dsTom(ctx, zeit, ziel, k, staerke) {
    const f = DS_TOM_HZ[k], st = staerke || 1;
    const dauer = k === 't3' ? 0.7 : 0.5;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 1.6, zeit);
    o.frequency.exponentialRampToValueAtTime(f, zeit + 0.06);
    o.frequency.exponentialRampToValueAtTime(f * 0.85, zeit + dauer);
    const g = bwHuelle(ctx, zeit, 0.95 * st, dauer);
    o.connect(g); g.connect(ziel);
    o.start(zeit); o.stop(zeit + dauer + 0.05);
    const rausch = bwRauschen(ctx, 0.08);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = f * 8; band.Q.value = 0.9;
    const rg = bwHuelle(ctx, zeit, 0.35 * st, 0.07);
    rausch.connect(band); band.connect(rg); rg.connect(ziel);
    rausch.start(zeit);
}
function dsNoteSpielen(ctx, zeit, ziel, inst, aufSchlag) {
    inst.forEach(k => {
        if (k === 'b') bwBassdrum(ctx, zeit, ziel, 1);
        else if (k === 's') snareKlang(ctx, zeit, 'akzent', ziel);
        else if (DS_TOM_HZ[k]) dsTom(ctx, zeit, ziel, k, 1);
        else bwBecken(ctx, zeit, ziel, k, aufSchlag ? 1 : 0.7);
    });
}
/* Kurz vorhoeren (Note gesetzt, Baustein gesetzt) */
let dsVorhoerSumme = null;
function dsVorhoeren(p) {
    if (!p || DrumSpieler.istAn()) return;
    const ctx = tonBereit(() => dsVorhoeren(p));
    if (!ctx) return;
    if (!dsVorhoerSumme || dsVorhoerSumme.context !== ctx) dsVorhoerSumme = bwSummeBauen(ctx);
    const t0 = ctx.currentTime + 0.03, schlag = 60 / ds.bpm;
    p.n.forEach((inst, i) => { if (inst.length) dsNoteSpielen(ctx, t0 + i / p.r * schlag, dsVorhoerSumme, inst, i === 0); });
}

/* Abspielen: wie BeatSpieler - Achtel fuer Achtel erst 0,12 s vorher aus
   dem aktuellen Stand geplant, Tempo und Metronom wirken sofort. Gespielt
   wird eine Folge von Achteln (Loop-Bereich, "Als Uebung", Durchgaenge);
   ohne Loop ist danach Schluss. Cursor wie in der Beat-Werkstatt. */
let dsSelbst = false;   // Vorspielen aus: nur Metronom + Mitlesen (nicht gespeichert)
const DrumSpieler = (function () {
    let laeuft = false, ctx = null, summe = null, uhr = null, bild = null;
    let naechsteZeit = 0, folge = [], folgePos = 0, endeTimer = null, anzeigeTimer = [], spur = [];

    function markieren(platz) {
        document.querySelectorAll('#reiter-drumset [data-spiel].jetzt').forEach(el => el.classList.remove('jetzt'));
        if (platz === null) return;
        document.querySelectorAll(`#reiter-drumset [data-spiel="${platz}"]`).forEach(el => el.classList.add('jetzt'));
    }
    /* Ein Achtel planen (achtel = Platz × 2 + Haelfte): alle Rasterstellen,
       die in diese Haelfte der Zaehlzeit fallen (Triolen: 0 und 1/3 in der
       ersten, 2/3 in der zweiten), jeweils zu ihrer genauen Zeit. */
    function achtelPlanen(achtel, t) {
        const platz = Math.floor(achtel / 2), h = achtel % 2;
        const schlag = 60 / ds.bpm;
        if (h === 0) {
            if (ds.metronom || dsSelbst) metronomKlick(ctx, t, platz % dsS() === 0);
            anzeigeTimer.push(setTimeout(() => { if (laeuft) { markieren(platz); if (dsMetro) dsMetro.puls(platz % dsS()); } }, Math.max(0, (t - ctx.currentTime) * 1000)));
            if (anzeigeTimer.length > 64) anzeigeTimer = anzeigeTimer.slice(-16);
        }
        const p = ds.plaetze[platz];
        if (p) p.n.forEach((inst, i) => {
            const v = i / p.r;
            if (!dsSelbst && inst.length && v >= h / 2 - 1e-9 && v < h / 2 + 0.5 - 1e-9) dsNoteSpielen(ctx, t + (v - h / 2) * schlag, summe, inst, i === 0);
        });
        spur.push({ zeit: t, platz, h, r: p ? p.r : 4, dauer: schlag / 2 });
        if (spur.length > 48) spur = spur.slice(-24);
        return schlag / 2;
    }
    function tick() {
        if (!laeuft) return;
        if (ctx.state !== 'running') { stoppen(); zeigeToast('Der Ton ist weggebrochen - gestoppt.', 'danger'); return; }
        audioCtxZeitmarke = ctx.currentTime; audioCtxWanduhr = Date.now();
        while (naechsteZeit < ctx.currentTime + 0.12 && !endeTimer) {
            if (folgePos >= folge.length) {
                if (!ds.loop) {
                    endeTimer = setTimeout(stoppen, Math.max(0, (naechsteZeit - ctx.currentTime) * 1000) + 150);
                    break;
                }
                folge = dsPlatzFolge(); folgePos = 0;
            }
            naechsteZeit += achtelPlanen(Math.min(folge[folgePos], dsPlaetze() * 2 - 1), naechsteZeit);
            folgePos++;
        }
    }
    function cursorZeichnen() {
        if (!laeuft) return;
        bild = requestAnimationFrame(cursorZeichnen);
        const j = spurJetzt(spur, ctx);
        if (j) cursorZeigen('ds-anzeige', j.e.platz, cursorImSchlag((j.e.h + j.f) / 2, j.e.r, DS_EINRUECK, DS_ZEIT, DS_SCHLAG));
    }
    function folgeNeu() {
        if (!laeuft || endeTimer) return;
        const neu = dsPlatzFolge();
        folgePos = folgeUmstellen(folge, folgePos, neu);
        folge = neu;
    }
    function starten() {
        const c = tonBereit(starten);
        if (!c) return;
        Vorklatschen.stoppen(true);
        Metronom.stoppen();
        if (typeof UebeMetronom !== 'undefined') UebeMetronom.stoppen();
        BeatSpieler.stoppen();
        ctx = c;
        bwRideLaden(ctx);
        summe = bwSummeBauen(ctx);
        laeuft = true;
        folge = dsPlatzFolge(); folgePos = 0; spur = [];
        if (endeTimer) { clearTimeout(endeTimer); endeTimer = null; }
        naechsteZeit = ctx.currentTime + 0.12;
        // Einzaehlen wie in der Rhythmus-Werkstatt (Vorlauf)
        if (ds.vorlauf > 0) naechsteZeit = vorlaufPlanen(ctx, naechsteZeit, ds.bpm, dsS(), ds.vorlauf, (s) => { if (laeuft && dsMetro) dsMetro.puls(s); }, anzeigeTimer);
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
        if (dsMetro) dsMetro.puls(-1);
        cursorWeg('ds-anzeige');
        knopf();
    }
    function knopf() {
        const b = document.getElementById('ds-abspielen');
        if (b) b.innerHTML = laeuft ? '<i class="fa-solid fa-stop"></i> Stopp' : '<i class="fa-solid fa-play"></i> Abspielen';
    }
    return { starten, stoppen, folgeNeu, umschalten: () => (laeuft ? stoppen() : starten()), istAn: () => laeuft };
})();

/* ============================================================
   EINGABE
   ============================================================ */
function dsAenderung() {
    dsSpeichern();
    dsZeichnen();
}

/* Baustein in den gewaehlten Platz: das Instrument des Stifts bekommt
   diesen Rhythmus, die eigene Familie (Trommeln bzw. Becken) wird dabei
   ersetzt, alles andere bleibt - soweit es ins neue Raster passt. */
function dsBausteinSetzen(id) {
    const b = DS_BAUSTEIN[id];
    const alt = ds.plaetze[dsAktiv];
    const fam = DS[ds.stift].fam;
    const neu = dsLeer(b.r);
    let verloren = 0;
    if (alt) {
        alt.n.forEach((inst, i) => {
            const bleibt = inst.filter(k => DS[k].fam !== fam);
            if (!bleibt.length) return;
            const j = i * b.r / alt.r;
            if (Number.isInteger(j)) neu.n[j] = bleibt.slice();
            else verloren++;
        });
    }
    b.m.forEach((an, i) => { if (an) neu.n[i] = dsSortieren([...neu.n[i], ds.stift]); });
    if (verloren) zeigeToast(`${verloren} Note${verloren > 1 ? 'n passten' : ' passte'} nicht ins neue Raster und ${verloren > 1 ? 'sind' : 'ist'} weg.`, 'info');
    ds.plaetze[dsAktiv] = dsPlatzGueltig(neu);
    dsVorhoeren(neu);
    if (dsAktiv < dsPlaetze() - 1) dsAktiv++;
    dsAenderung();
}

/* Stelle i im Platz angetippt: Stift-Instrument an/aus. Gleiche Familie
   wird ersetzt (Snare -> Tom), eine andere kommt dazu (Crash + Bassdrum). */
function dsTippen(platz, i) {
    const p = dsKopie(ds.plaetze[platz]) || dsLeer(4);
    const x = ds.stift, fam = DS[x].fam;
    let note = p.n[i];
    if (note.includes(x)) note = note.filter(k => k !== x);
    else note = dsSortieren([...note.filter(k => DS[k].fam !== fam), x]);
    p.n[i] = note;
    ds.plaetze[platz] = dsPlatzGueltig(p);
    if (note.length) dsVorhoeren({ r: 1, n: [note] });
}

/* Ein Platz im Editor: Notensystem, darueber nur Auswahl, im System je
   Rasterstelle eine Tippflaeche (Punkte unten zeigen das Raster). */
const DS_ZELLE = [-62, 106];
function dsZelleSvg(platz) {
    const [y0, h] = DS_ZELLE;
    const p = ds.plaetze[platz];
    const r = p ? p.r : 4;
    const teile = [];
    teile.push(`<rect class="bw-band${p ? '' : ' leer'}${dsAktiv === platz ? ' aktiv' : ''}" x="1.5" y="${y0 + 1.5}" width="${DS_SCHLAG - 3}" height="${h - 3}" rx="4"/>`);
    teile.push(...BW_LINIEN.map(y => `<line x1="0" y1="${y}" x2="${DS_SCHLAG}" y2="${y}" class="bw-linie" stroke="currentColor" stroke-width="1"/>`));
    const no = dsNotation(p);
    if (no) teile.push(...dsStimme(no, 0));
    const mitte = (i) => DS_EINRUECK + i * DS_ZEIT / r;
    for (let i = 0; i < r; i++) {
        const x0 = i ? (mitte(i - 1) + mitte(i)) / 2 : 0;
        const x1 = i < r - 1 ? (mitte(i) + mitte(i + 1)) / 2 : DS_SCHLAG;
        teile.push(`<circle class="ds-raster-punkt" cx="${mitte(i)}" cy="39" r="${i ? 1.6 : 2.4}"/>`);
        teile.push(`<rect class="noten-feld bw-raster" data-i="${i}" x="${x0}" y="-15" width="${x1 - x0}" height="${y0 + h + 15}" fill="transparent"><title>${DS[ds.stift].name} an/aus</title></rect>`);
    }
    return `<svg viewBox="0 ${y0} ${DS_SCHLAG} ${h}" width="${DS_SCHLAG}" height="${h}" class="bw-platz-svg">${teile.join('')}</svg>`;
}

function dsEditorZeichnen() {
    if (dsAktiv >= dsPlaetze()) dsAktiv = dsPlaetze() - 1;
    let html = '';
    for (let t = 0; t < ds.takte; t++) {
        html += `<div class="bw-takt" data-takt="${t}"><div class="bw-takt-kopf">${taktGriffHtml(t)}` +
            `<span><button type="button" class="bw-kopieren" data-takt="${t}" title="Diesen Takt kopieren – die Kopie kommt direkt dahinter, die folgenden Takte rutschen weiter"><i class="fa-regular fa-copy"></i> kopieren</button>` +
            `${taktLoeschenHtml(t)}</span></div>` +
            `<div class="bw-reihe" style="grid-template-columns: repeat(${dsS()}, minmax(64px, ${DS_SCHLAG}px))">`;
        for (let s = 0; s < dsS(); s++) {
            const platz = t * dsS() + s;
            const weg = ds.plaetze[platz] ? '<button type="button" class="bw-weg" title="Zählzeit leeren" aria-label="Zählzeit leeren">×</button>' : '';
            html += `<div class="bw-platz" data-platz="${platz}" data-spiel="${platz}" title="Oben antippen: Zählzeit wählen – im Notensystem: ${DS[ds.stift].name} an dieser Stelle an/aus">` +
                `<span class="bw-schlag-nr">${s + 1}</span>${dsZelleSvg(platz)}${weg}</div>`;
        }
        html += '</div></div>';
    }
    document.getElementById('ds-editor').innerHTML = html;
}

function dsWerkzeugZeichnen() {
    document.getElementById('ds-stifte').innerHTML = '<span class="bw-ziel">Instrument</span>' + DS_INST.map((x, i) =>
        (i && DS_INST[i - 1].fam !== x.fam ? '<span class="ds-trenner"></span>' : '') +
        `<button type="button" class="btn bw-chip ds-stift${ds.stift === x.k ? ' an' : ''}" data-stift="${x.k}" title="${x.name} – Taste ${x.taste.toUpperCase()}">` +
        `${dsLageSvg(x.k)}<span class="ds-stift-name"><span class="bw-punkt ds-p-${dsFarbe(x.k)}"></span>${x.name}</span><span class="ds-taste">${x.taste.toUpperCase()}</span></button>`).join('');
    const knopf = (b) => {
        const p = dsLeer(b.r);
        b.m.forEach((an, i) => { if (an) p.n[i] = [ds.stift]; });
        const taste = (DS_BAUSTEIN_TASTEN[b.id] || '').toUpperCase();
        return `<button type="button" class="palette-baustein bw-baustein ds-baustein" data-baustein="${b.id}" title="${b.wort}${taste ? ' – Taste ' + taste : ''}">${dsPlatzSvg(p, 76)}${taste ? `<span class="bw-taste">${taste}</span>` : ''}</button>`;
    };
    const sichtbar = DS_BAUSTEINE.filter(b => ds.mehr || !b.mehr);
    document.getElementById('ds-palette').innerHTML =
        `<div class="palette-gruppe"><span class="ds-gruppe-name">Gerade</span>${sichtbar.filter(b => b.r === 4).map(knopf).join('')}</div>` +
        `<div class="palette-gruppe"><span class="ds-gruppe-name">Triolen</span>${sichtbar.filter(b => b.r !== 4).map(knopf).join('')}</div>`;
    document.getElementById('ds-mehr').innerHTML = ds.mehr
        ? '<i class="fa-solid fa-minus"></i> Weniger Bausteine'
        : '<i class="fa-solid fa-plus"></i> Mehr Bausteine (mit Pausen)';
    document.getElementById('ds-ziel').innerHTML = `Bausteine spielen auf <b>${DS[ds.stift].name}</b> – Ziel: Takt ${Math.floor(dsAktiv / dsS()) + 1}, Zählzeit ${dsAktiv % dsS() + 1}`;
}

/* ---------- Notenbild, Vollbild, Druck ---------- */
let dsFitProzent = 0;   // berechnete Groesse bei ds.fit (Anzeige im Wert)
function dsSystemBreite(p) { return 80 + (ds.alsUebung ? 26 : 0) + p * dsS() * DS_SCHLAG + (p - 1) * 6; }
function dsZeilen(proZeile) {
    const zeilen = [];
    for (let t = 0; t < ds.takte; t += proZeile) {
        const liste = [];
        for (let i = t; i < Math.min(ds.takte, t + proZeile); i++) liste.push(i);
        zeilen.push(liste);
    }
    return zeilen;
}
function dsEinpassen(w, h, abstand, minSkala, maxSkala) {
    let bestes = null;
    // Feste Takte je Zeile: nur noch der Massstab wird gesucht
    const fest = ds.proZeile ? Math.min(ds.proZeile, ds.takte) : 0;
    const stufen = fest ? [fest] : [4, 2, 1].filter(p => p <= autoTakteProZeile(ds.takte));
    for (const p of stufen) {
        const n = Math.ceil(ds.takte / p);
        const skala = Math.min(maxSkala, w / dsSystemBreite(Math.min(p, ds.takte)), (h - (n - 1) * abstand) / (n * DS_SYSTEM_HOEHE));
        if (skala >= minSkala) return { p, skala };
        if (!bestes || skala > bestes.skala) bestes = { p, skala };
    }
    return bestes;
}
function dsSystemeHtml(p, skala) {
    const zeilen = dsZeilen(p);
    return zeilen.map((z, i) => dsSystemSvg(z, i === 0, i === zeilen.length - 1, skala, i)).join('');
}
function dsAnzeigeZeichnen() {
    const host = document.getElementById('ds-anzeige');
    const karte = document.getElementById('ds-anzeige-karte');
    if (karte.classList.contains('vollbild')) {
        const kopf = karte.querySelector('.bw-vollbild-kopf');
        const w = window.innerWidth * 0.94;
        const h = window.innerHeight - (kopf ? kopf.offsetHeight : 0) - 60;
        let { p, skala } = dsEinpassen(w, h, 12, 99, 6);
        // Groesse wirkt auch hier: 100 % = genau eingepasst, darueber groesser
        // (weniger Takte je Zeile, Rest scrollt), darunter kleiner.
        const g = ds.groesse / 100;
        if (g !== 1) {
            skala *= g;
            if (g > 1 && !ds.proZeile) {
                p = autoTakteProZeile(ds.takte, (q) => dsSystemBreite(Math.min(q, ds.takte)) * skala <= w);
            }
        }
        dsAnzeigeProZeile = p;
        host.innerHTML = dsSystemeHtml(p, skala);
        return;
    }
    const breite = host.clientWidth || 900;
    if (ds.fit && host.clientWidth) {
        // v95: Groesse automatisch - die breiteste Zeile fuellt genau die Breite
        const p = ds.proZeile || autoTakteProZeile(ds.takte);
        host.innerHTML = dsSystemeHtml(p, 1);
        const max = Math.max(0, ...[...host.querySelectorAll('svg.bw-system')].map(sv => sv.viewBox.baseVal.width));
        const sk = max > 0 ? Math.max(0.4, Math.min(4, (breite - 4) / max)) : DS_ANZEIGE_SKALA;
        dsFitProzent = Math.round(sk / DS_ANZEIGE_SKALA * 100);
        dsAnzeigeProZeile = p;
        host.innerHTML = dsSystemeHtml(p, sk);
        document.getElementById('ds-groesse-wert').textContent = dsFitProzent + '%';
        dsLoopInfoZeichnen();
        return;
    }
    const skala = DS_ANZEIGE_SKALA * ds.groesse / 100;
    const taktBreite = (dsS() * DS_SCHLAG + 6) * skala;
    const proZeile = ds.proZeile || autoTakteProZeile(ds.takte, (p) => Math.min(p, ds.takte) * taktBreite + 80 * skala <= breite);
    dsAnzeigeProZeile = proZeile;
    host.innerHTML = dsSystemeHtml(proZeile, skala);
    dsLoopInfoZeichnen();
}
function dsLoopInfoZeichnen() {
    const info = document.getElementById('ds-loop-info');
    if (!info) return;
    info.classList.toggle('hidden', !dsLoopAuswahl);
    if (dsLoopAuswahl) document.getElementById('ds-loop-text').textContent = loopText(dsLoopAuswahl, dsS());
}
function dsLoopSetzen(neu) {
    dsLoopAuswahl = neu;
    if (neu) ds.loop = true;
    dsAenderung();
    DrumSpieler.folgeNeu();
}
/* Reihenfolge der Plaetze fuer einen Durchlauf (wie bwPlatzFolge). */
function dsPlatzFolge() {
    const abschnitte = ds.alsUebung ? dsZeilen(dsAnzeigeProZeile) : [Array.from({ length: ds.takte }, (_, t) => t)];
    return loopFolge(dsLoopAuswahl, abschnitte, ds.durchgaenge, dsS(), dsPlaetze());
}

const DS_DRUCKFARBEN = { 'ellipse.ds-bass': '#2563eb', 'ellipse.ds-snare': '#ea580c', 'ellipse.ds-tom': '#16a34a', 'path.ds-becken': '#a16207' };
function dsTitel() { return (document.getElementById('ds-titel').value || '').trim(); }
function dsDruckZeichnen() {
    document.getElementById('ds-druck-titel').textContent = dsTitel() || '🥁 Drumset-Werkstatt';
    const host = document.getElementById('ds-druck-noten');
    // Groesse aus der Druckvorschau: 100 % = Massstab 1,15; passt das nicht
    // auf eine Seite, wird so gross wie moeglich gedruckt (begrenzt)
    const ziel = 1.15 * druckGroesse('drumset');
    const { p, skala } = dsEinpassen(DRUCK_BREITE, DRUCK_HOEHE, DRUCK_ZEILENABSTAND, ziel, ziel);
    host.innerHTML = dsSystemeHtml(p, skala);
    host.querySelectorAll('.bw-system').forEach(svg => {
        svg.style.width = svg.getAttribute('width') + 'px';
        svg.style.height = svg.getAttribute('height') + 'px';
        if (!ds.farbe) return;
        Object.entries(DS_DRUCKFARBEN).forEach(([sel, farbe]) =>
            svg.querySelectorAll(sel).forEach(el => el.setAttribute(sel.startsWith('path') ? 'stroke' : 'fill', farbe)));
    });
    return { begrenzt: skala < ziel - 1e-6 };
}
function dsDruckvorschauOeffnen() {
    Druckvorschau.oeffnen({
        werkstatt: 'drumset',
        blatt: () => {
            const { begrenzt } = dsDruckZeichnen();
            return { svgs: [...document.querySelectorAll('#ds-druck-noten .bw-system')], begrenzt, titel: dsTitel(), kopfErsatz: '🥁 Drumset-Werkstatt' };
        },
        pdf: dsPdfHerunterladen,
        drucken: () => { dsDruckZeichnen(); window.print(); }
    });
}
async function dsPdfHerunterladen() {
    try {
        dsDruckZeichnen();
        const svgs = [...document.querySelectorAll('#ds-druck-noten .bw-system')];
        const pdf = await blattPdf(svgs, dsTitel(), '🥁 Drumset-Werkstatt', 'Drumset');
        const name = exportDateiname(dsTitel() || 'Drumset', dsS() + '/4', ds.bpm, 'mp3').replace(/_\d+bpm\.mp3$/, '.pdf');
        blobHerunterladen(pdf, name);
    } catch (e) {
        zeigeToast(e.message, 'danger');
    }
}

function dsSchalterZeichnen() {
    const ta = document.getElementById('ds-taktart');
    const fest = [4, 3, 2].includes(dsS());
    if (document.activeElement !== ta) ta.value = fest && !dsTaktartEigen ? String(dsS()) : 'eigene';
    document.getElementById('ds-taktart-eigen').classList.toggle('hidden', ta.value !== 'eigene');
    const ez = document.getElementById('ds-zaehler');
    if (document.activeElement !== ez) ez.value = dsS();
    document.getElementById('ds-takte-anzeige').textContent = ds.takte;
    document.getElementById('ds-takte-minus').disabled = ds.takte <= 1;
    document.getElementById('ds-takte-plus').disabled = ds.takte >= DS_TAKTE_MAX;
    document.getElementById('ds-zaehlzeiten').checked = ds.zaehlzeiten;
    document.getElementById('ds-loop').checked = ds.loop;
    document.getElementById('ds-als-uebung').checked = ds.alsUebung;
    document.getElementById('ds-durchgaenge-wert').textContent = ds.durchgaenge + '×';
    document.getElementById('ds-pro-zeile-wert').textContent = ds.proZeile || 'auto';
    document.getElementById('ds-groesse-wert').textContent = (ds.fit && dsFitProzent ? dsFitProzent : ds.groesse) + '%';
    document.getElementById('ds-groesse-fit').classList.toggle('an', !!ds.fit);
    if (dsMetro) dsMetro.zeichnen();
    document.getElementById('reiter-drumset').classList.toggle('ds-bunt', ds.farbe);
    document.getElementById('ds-farbe').innerHTML = ds.farbe
        ? '<i class="fa-solid fa-palette"></i> Farbe aus' : '<i class="fa-solid fa-palette"></i> Farbe an';
}

function dsZeichnen() {
    if (dsLoopAuswahl && (dsLoopAuswahl.bis >= dsPlaetze() * 2 || dsLoopAuswahl.s !== dsS())) dsLoopAuswahl = null;
    dsSchalterZeichnen();
    dsEditorZeichnen();
    dsWerkzeugZeichnen();
    dsAnzeigeZeichnen();
}

/* Taktart wechseln: jeder Takt behaelt seine ersten Zaehlzeiten */
function dsTaktartSetzen(neu) {
    const S2 = Math.max(1, Math.min(DS_SCHLAEGE_MAX, Math.round(Number(neu) || 4)));
    const S1 = dsS();
    if (S2 === S1) return;
    const liste = [];
    for (let t = 0; t < DS_TAKTE_MAX; t++) {
        for (let s = 0; s < S2; s++) liste[t * S2 + s] = s < S1 ? ds.plaetze[t * S1 + s] || null : null;
    }
    ds.plaetze = liste;
    ds.schlaege = S2;
    dsAktiv = Math.min(dsAktiv, dsPlaetze() - 1);
    dsAenderung();
}

function dsVorlageLaden(nr) {
    const v = DS_VORLAGEN[nr];
    if (!v) return;
    ds.schlaege = 4; ds.takte = 2;
    dsTaktartEigen = false;
    ds.plaetze = [...DS_GROOVE, ...v.fill].map(dsKopie);
    dsAktiv = 4;
    zeigeToast(`Vorlage „${v.name}“ geladen – Takt 1 Groove, Takt 2 Fill.`, 'info');
    dsAenderung();
}

/* Tastatur (nur im Drumset-Reiter): Instrumente auf ihren Tasten (1-4
   Becken, Q W E R Trommeln, B Bassdrum), Bausteine auf DS_BAUSTEIN_TASTEN,
   P Pause (ganze Zaehlzeit leer, weiter), Leertaste, ←/→, ⌫. */
function dsTaste(e) {
    if (document.getElementById('reiter-drumset').classList.contains('hidden')) return;
    if (verlaufTaste(e, dsVerlauf)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const ziel = e.target;
    if (ziel && (ziel.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(ziel.tagName) && ziel.type !== 'checkbox' && ziel.type !== 'range')) return;
    const taste = e.key.toLowerCase();
    const inst = DS_INST.find(x => x.taste === taste);
    const baustein = Object.keys(DS_BAUSTEIN_TASTEN).find(id => DS_BAUSTEIN_TASTEN[id] === taste);
    let fertig = true;
    if (e.key === ' ') {
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        DrumSpieler.umschalten();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        dsAktiv = Math.max(0, Math.min(dsPlaetze() - 1, dsAktiv + (e.key === 'ArrowLeft' ? -1 : 1)));
        dsZeichnen();
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
        ds.plaetze[dsAktiv] = null;
        dsAenderung();
    } else if (taste === 'p') {
        ds.plaetze[dsAktiv] = null;
        if (dsAktiv < dsPlaetze() - 1) dsAktiv++;
        dsAenderung();
    } else if (inst) {
        ds.stift = inst.k;
        dsVorhoeren({ r: 1, n: [[inst.k]] });
        dsAenderung();
    } else if (baustein) {
        dsBausteinSetzen(baustein);
    } else {
        fertig = false;
    }
    if (fertig) e.preventDefault();
}

/* ---------- Fill als Link (Format in link.js), Takte verschieben ---------- */
function dsLinkStand() {
    return {
        schlaege: ds.schlaege, takte: ds.takte, titel: ds.titel, bpm: ds.bpm,
        zaehlzeiten: ds.zaehlzeiten, farbe: ds.farbe, metronom: ds.metronom,
        einmal: !ds.loop, alsUebung: ds.alsUebung, durchgaenge: ds.durchgaenge, proZeile: ds.proZeile,
        plaetze: Array.from({ length: dsPlaetze() }, (_, p) => ds.plaetze[p] || null)
    };
}
function dsLinkUebernehmen(hash) {
    const x = drumLinkLesen(hash);
    if (!x) return false;
    ['schlaege', 'takte', 'titel', 'bpm', 'zaehlzeiten', 'farbe', 'metronom', 'plaetze', 'alsUebung', 'durchgaenge', 'proZeile'].forEach(k => { ds[k] = x[k]; });
    ds.loop = !x.einmal;
    dsLoopAuswahl = null;
    dsTaktartEigen = ![4, 3, 2].includes(ds.schlaege);
    dsAktiv = 0;
    document.getElementById('ds-titel').value = ds.titel;
    x.unbekannt.forEach(u => zeigeToast(`Unbekannter Platz „${u.code}" in Takt ${u.takt} – übersprungen`, 'danger'));
    dsAenderung();
    return true;
}
/* Takt t ganz herausnehmen (wie bwTaktLoeschen), der einzige wird geleert. */
function dsTaktLoeschen(t) {
    const S = dsS();
    if (ds.takte > 1) {
        ds.plaetze = plaetzeTaktLoeschen(ds.plaetze, S, t);
        dsLoopAuswahl = null;
        ds.takte--;
    } else ds.plaetze = ds.plaetze.map((p, i) => (i < S ? null : p));
    dsAktiv = Math.min(t, ds.takte - 1) * S;
    zeigeToast(`Takt ${t + 1} gelöscht – Strg+Z holt ihn zurück.`, 'info');
    dsAenderung();
}
function dsTaktVerschieben(von, nach) {
    ds.plaetze = plaetzeTaktVerschieben(ds.plaetze, ds.takte, dsS(), von, nach);
    dsLoopAuswahl = null;
    dsAktiv = nach * dsS() + (dsAktiv % dsS());
    zeigeToast(`Takt ${von + 1} ist jetzt Takt ${nach + 1}.`, 'info');
    dsAenderung();
}

/* Beat -> Drumset: die Takte der Beat-Werkstatt (mit Loop-Bereich nur
   dessen Takte, angeschnittene ganz) werden HINTEN angehaengt - im
   Drumset wird nichts ueberschrieben. Beide Ebenen samt Backbeat werden
   zu einer Stimme im Sechzehntelraster; Ghost Notes gibt es im Drumset
   nicht, die Note bleibt als normale Snare. Ist das Drumset leer, uebernimmt
   es die Taktart des Beats, sonst muss sie gleich sein. */
function dsBeatAnhaengen() {
    const S = bwS();
    const inhalt = ds.plaetze.slice(0, dsPlaetze()).some(Boolean);
    if (inhalt && dsS() !== S) {
        zeigeToast(`Taktart passt nicht: Beat ${S}/4, Drumset ${dsS()}/4 – erst im Drumset umstellen.`, 'danger');
        return;
    }
    let von = 0, bis = beat.takte - 1;
    if (bwLoopAuswahl) { von = Math.floor(bwLoopAuswahl.von / (2 * S)); bis = Math.floor(bwLoopAuswahl.bis / (2 * S)); }
    const start = inhalt ? ds.takte : 0;
    const frei = DS_TAKTE_MAX - start;
    if (frei <= 0) { zeigeToast(`Das Drumset hat schon ${DS_TAKTE_MAX} Takte – mehr gehen nicht.`, 'danger'); return; }
    const anzahl = Math.min(bis - von + 1, frei);
    if (!inhalt) { ds.schlaege = S; dsTaktartEigen = ![4, 3, 2].includes(S); }
    for (let t = 0; t < anzahl; t++) {
        for (let s = 0; s < S; s++) {
            const platz = (von + t) * S + s, karte = new Map();
            bwEbenen().forEach(eb => platzKarte(abgeleitet(eb, platz)).forEach((inst, k) => {
                karte.set(k, (karte.get(k) || []).concat(inst.filter(x => x !== 'g' && DS[x])));
            }));
            ds.plaetze[(start + t) * S + s] = dsPlatzGueltig({ r: 4, n: [0, 1, 2, 3].map(k => karte.get(k) || []) });
        }
    }
    ds.takte = start + anzahl;
    dsLoopAuswahl = null;
    dsAktiv = start * S;
    if (typeof reiterZeigen === 'function') reiterZeigen('drumset');
    dsAenderung();
    const welche = anzahl === 1 ? `Takt ${start + 1}` : `Takt ${start + 1}–${start + anzahl}`;
    zeigeToast(`${anzahl === 1 ? 'Ein Takt' : anzahl + ' Takte'} angehängt (${welche})` +
        (anzahl < bis - von + 1 ? ` – mehr als ${DS_TAKTE_MAX} Takte gehen nicht, der Rest fehlt.` : '.') + ' Strg+Z macht es rückgängig.', 'success');
}

/* Rhythmus -> Drumset: die Takte der Rhythmus-Werkstatt (mit Loop-Bereich
   nur diese) werden wie beim Beat HINTEN angehaengt, auf dem gewaehlten
   Instrument (Stift, sonst Snare). Jede Zaehlzeit bekommt das Raster, in das
   ihre Einsaetze passen (Sechzehntel, Triole, Sextole); lange Noten zaehlen
   nur mit ihrem Einsatz, Akzente gibt es im Drumset nicht. So kommen auch
   gespeicherte Blaetter, Links und Dateien ins Drumset: erst in der
   Rhythmus-Werkstatt oeffnen, dann anhaengen. */
function dsRhythmusAnhaengen() {
    const stueck = editor.stueck();
    const S = taktSoll(stueck.zeichen);
    if (Math.abs(S - Math.round(S)) > 1e-6) {
        zeigeToast(`${stueck.zeichen}-Takt geht im Drumset nicht – dort zählen nur ganze Viertel.`, 'danger');
        return;
    }
    const inhalt = ds.plaetze.slice(0, dsPlaetze()).some(Boolean);
    if (inhalt && dsS() !== S) {
        zeigeToast(`Taktart passt nicht: Rhythmus ${S}/4, Drumset ${dsS()}/4 – erst im Drumset umstellen.`, 'danger');
        return;
    }
    let von = 0, bis = stueck.takte.length - 1;
    if (typeof loopAuswahl !== 'undefined' && loopAuswahl) { von = loopAuswahl.von; bis = loopAuswahl.bis; }
    const quelle = stueck.takte.slice(von, bis + 1);
    if (!quelle.some(t => t.bausteine.length)) { zeigeToast('In der Rhythmus-Werkstatt steht noch nichts.', 'danger'); return; }
    const inst = DS[ds.stift] ? ds.stift : 's';
    // Erst alles umrechnen - passt ein Takt nicht, bleibt das Drumset unberuehrt
    const neu = [];
    for (let t = 0; t < quelle.length; t++) {
        const schlaege = Array.from({ length: S }, () => []);
        let v = 0;
        quelle[t].bausteine.forEach(b => b.teile.forEach(teil => {
            const schlag = Math.floor(v + 1e-6);
            if (!teil.p && schlag < S) schlaege[schlag].push(v - schlag);
            v += teil.d;
        }));
        for (let s = 0; s < S; s++) {
            const rel = schlaege[s];
            if (!rel.length) { neu.push(null); continue; }
            const r = [4, 3, 6].find(x => rel.every(w => Math.abs(w * x - Math.round(w * x)) < 0.01));
            if (!r) {
                zeigeToast(`Takt ${von + t + 1}, Zählzeit ${s + 1}: diesen Rhythmus kann das Drumset nicht schreiben (nur Sechzehntel, Triolen, Sextolen).`, 'danger');
                return;
            }
            const p = dsLeer(r);
            rel.forEach(w => { p.n[Math.round(w * r)] = [inst]; });
            neu.push(p);
        }
    }
    const start = inhalt ? ds.takte : 0;
    const frei = DS_TAKTE_MAX - start;
    if (frei <= 0) { zeigeToast(`Das Drumset hat schon ${DS_TAKTE_MAX} Takte – mehr gehen nicht.`, 'danger'); return; }
    const anzahl = Math.min(quelle.length, frei);
    if (!inhalt) { ds.schlaege = S; dsTaktartEigen = ![4, 3, 2].includes(S); }
    for (let i = 0; i < anzahl * S; i++) ds.plaetze[start * S + i] = neu[i];
    ds.takte = start + anzahl;
    dsLoopAuswahl = null;
    dsAktiv = start * S;
    if (typeof reiterZeigen === 'function') reiterZeigen('drumset');
    dsAenderung();
    const welche = anzahl === 1 ? `Takt ${start + 1}` : `Takt ${start + 1}–${start + anzahl}`;
    zeigeToast(`${anzahl === 1 ? 'Ein Takt' : anzahl + ' Takte'} angehängt (${welche}, ${DS[inst].name})` +
        (anzahl < quelle.length ? ` – mehr als ${DS_TAKTE_MAX} Takte gehen nicht, der Rest fehlt.` : '.') + ' Strg+Z macht es rückgängig.', 'success');
}

function dsEinrichten() {
    dsLaden();
    if (!ds.plaetze.some(Boolean)) {
        // Erster Besuch: Groove + Fill statt leerem Blatt
        ds.takte = 2; ds.schlaege = 4;
        ds.plaetze = [...DS_GROOVE, ...DS_VORLAGEN[0].fill].map(dsKopie);
    }
    dsTaktartEigen = ![4, 3, 2].includes(dsS());

    const vorlage = document.getElementById('ds-vorlage');
    DS_VORLAGEN.forEach((v, i) => {
        const o = document.createElement('option');
        o.value = i; o.textContent = v.name;
        vorlage.appendChild(o);
    });
    vorlage.addEventListener('change', () => { if (vorlage.value !== '') dsVorlageLaden(Number(vorlage.value)); vorlage.value = ''; });

    const taktart = document.getElementById('ds-taktart');
    taktart.addEventListener('change', () => {
        dsTaktartEigen = taktart.value === 'eigene';
        if (dsTaktartEigen) { dsSchalterZeichnen(); document.getElementById('ds-zaehler').focus(); return; }
        dsTaktartSetzen(Number(taktart.value));
    });
    document.getElementById('ds-zaehler').addEventListener('change', (e) => dsTaktartSetzen(e.target.value));
    document.getElementById('ds-takte-minus').addEventListener('click', () => { ds.takte = Math.max(1, ds.takte - 1); dsAenderung(); });
    document.getElementById('ds-takte-plus').addEventListener('click', () => { ds.takte = Math.min(DS_TAKTE_MAX, ds.takte + 1); dsAenderung(); });
    neuEinrichten({
        knopf: document.getElementById('ds-leeren'),
        hatInhalt: () => ds.plaetze.some(Boolean),
        speichernKnopf: document.getElementById('ds-blatt-speichern'),
        wahl: document.getElementById('ds-blatt-wahl'),
        leeren: () => {
            DrumSpieler.stoppen();
            dsLoopSetzen(null);
            ds.plaetze = []; dsAktiv = 0;
            ds.titel = ''; document.getElementById('ds-titel').value = '';
            dsAenderung();
        }
    });
    document.getElementById('ds-farbe').addEventListener('click', () => { ds.farbe = !ds.farbe; dsAenderung(); });

    document.getElementById('ds-editor').addEventListener('click', (e) => {
        const weg = e.target.closest('.bw-takt-weg');
        if (weg) { dsTaktLoeschen(Number(weg.dataset.takt)); return; }
        const kop = e.target.closest('.bw-kopieren');
        if (kop) {
            // Kopie direkt dahinter, die folgenden Takte rutschen weiter
            const t = Number(kop.dataset.takt);
            if (ds.takte >= DS_TAKTE_MAX) { zeigeToast('Mehr als ' + DS_TAKTE_MAX + ' Takte gehen nicht.', 'danger'); return; }
            ds.plaetze = plaetzeTaktEinfuegen(ds.plaetze, ds.takte, dsS(), t, dsKopie);
            ds.takte++;
            dsLoopAuswahl = null;
            dsAenderung();
            return;
        }
        const el = e.target.closest('.bw-platz');
        if (!el) return;
        const platz = Number(el.dataset.platz);
        dsAktiv = platz;
        if (e.target.closest('.bw-weg')) ds.plaetze[platz] = null;
        else {
            const feld = e.target.closest('[data-i]');
            if (feld) dsTippen(platz, Number(feld.dataset.i));
        }
        dsAenderung();
    });
    document.getElementById('ds-stifte').addEventListener('click', (e) => {
        const c = e.target.closest('[data-stift]');
        if (!c) return;
        ds.stift = c.dataset.stift;
        dsVorhoeren({ r: 1, n: [[ds.stift]] });
        dsAenderung();
    });
    document.getElementById('ds-palette').addEventListener('click', (e) => {
        const b = e.target.closest('[data-baustein]');
        if (b) dsBausteinSetzen(b.dataset.baustein);
    });
    document.getElementById('ds-mehr').addEventListener('click', () => { ds.mehr = !ds.mehr; dsAenderung(); });
    document.addEventListener('keydown', dsTaste);

    document.getElementById('ds-abspielen').addEventListener('click', () => DrumSpieler.umschalten());
    document.getElementById('bw-ins-drumset').addEventListener('click', dsBeatAnhaengen);
    document.getElementById('rw-ins-drumset').addEventListener('click', dsRhythmusAnhaengen);
    const titel = document.getElementById('ds-titel');
    titel.value = ds.titel;
    titel.addEventListener('input', () => { ds.titel = titel.value.slice(0, 80); dsSpeichern(); });
    document.getElementById('ds-druckvorschau').addEventListener('click', dsDruckvorschauOeffnen);
    window.addEventListener('beforeprint', () => { if (document.body.classList.contains('druck-drumset')) dsDruckZeichnen(); });
    const vollKarte = document.getElementById('ds-anzeige-karte');
    const vollKnopf = document.getElementById('ds-vollbild');
    vollbildEinrichten(vollKarte, vollKnopf, () => dsAnzeigeZeichnen());
    const dsVorspielen = document.getElementById('ds-vorspielen');
    vorspielenKnopfZeichnen(dsVorspielen, true);
    dsVorspielen.addEventListener('click', () => { dsSelbst = !dsSelbst; vorspielenKnopfZeichnen(dsVorspielen, !dsSelbst); });
    dsMetro = werkstattMetronomBauen(document.getElementById('ds-metronom-kasten'), {
        bpm: () => ds.bpm, bpmSetzen: (x) => { ds.bpm = x; dsSpeichern(); },
        an: () => ds.metronom, anSetzen: (b) => { ds.metronom = b; dsSpeichern(); },
        vorlauf: () => ds.vorlauf, vorlaufSetzen: (n) => { ds.vorlauf = n; dsSpeichern(); },
        schlaege: dsS
    });
    vorlaufKnopfEinrichten(document.getElementById('ds-vorlauf'), () => ds.vorlauf, (n) => { ds.vorlauf = n; dsSpeichern(); });
    document.getElementById('ds-zaehlzeiten').addEventListener('change', (e) => { ds.zaehlzeiten = e.target.checked; dsAenderung(); });
    document.getElementById('ds-loop').addEventListener('change', (e) => { ds.loop = e.target.checked; dsSpeichern(); });
    document.getElementById('ds-als-uebung').addEventListener('change', (e) => { ds.alsUebung = e.target.checked; dsAenderung(); DrumSpieler.folgeNeu(); });
    stufenBinden('ds-durchgaenge-minus', 'ds-durchgaenge-plus', (r) => { ds.durchgaenge = Math.max(1, Math.min(10, ds.durchgaenge + r)); dsAenderung(); });
    stufenBinden('ds-pro-zeile-minus', 'ds-pro-zeile-plus', (r) => { ds.proZeile = Math.max(0, Math.min(DS_TAKTE_MAX, ds.proZeile + r)); dsAenderung(); });
    document.getElementById('ds-groesse-fit').addEventListener('click', () => { ds.fit = !ds.fit; dsSpeichern(); dsAnzeigeZeichnen(); dsSchalterZeichnen(); });
    stufenBinden('ds-groesse-minus', 'ds-groesse-plus', (r) => {
        // −/+ beendet die Automatik und macht ab der passenden Groesse weiter
        if (ds.fit) { ds.fit = false; if (dsFitProzent) ds.groesse = Math.round(dsFitProzent / 10) * 10; }
        ds.groesse = Math.max(60, Math.min(300, ds.groesse + 10 * r)); dsSpeichern(); dsSchalterZeichnen(); dsAnzeigeZeichnen(); });
    document.getElementById('ds-verdecken').addEventListener('click', (e) => {
        const an = vollKarte.classList.toggle('anzeige-verdeckt');
        e.currentTarget.innerHTML = an ? '<i class="fa-solid fa-eye"></i>' : '<i class="fa-solid fa-eye-slash"></i>';
        e.currentTarget.classList.toggle('an', an);
        e.currentTarget.title = an ? 'Notenbild zeigen' : 'Notenbild verdecken - erst hören, dann zeigen';
    });
    document.getElementById('ds-titel-speichern').addEventListener('click', () => document.getElementById('ds-blatt-speichern').click());
    document.getElementById('ds-farbe-anzeige').addEventListener('click', () => document.getElementById('ds-farbe').click());
    const anzeige = document.getElementById('ds-anzeige');
    anzeige.addEventListener('click', (e) => { const r = loopNachTippen(e, dsLoopAuswahl, dsS()); if (r) dsLoopSetzen(r.neu); });
    loopZiehenEinrichten(anzeige, {
        S: dsS, aktuell: () => dsLoopAuswahl,
        vorschau: (neu) => { dsLoopAuswahl = neu; dsAnzeigeZeichnen(); },
        setzen: dsLoopSetzen
    });
    document.getElementById('ds-loop-weg').addEventListener('click', () => dsLoopSetzen(null));

    taktZiehenEinrichten(document.getElementById('ds-editor'), dsTaktVerschieben);
    blattLeisteEinrichten({
        praefix: 'ds', schluessel: 'rw-drumset-blaetter', titel: () => ds.titel,
        bauen: () => drumLinkBauen(dsLinkStand()), uebernehmen: dsLinkUebernehmen
    });
    window.addEventListener('hashchange', () => dsLinkUebernehmen(location.hash));

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { if (!document.getElementById('reiter-drumset').classList.contains('hidden')) dsAnzeigeZeichnen(); }, 150);
    });
    // Drumset-Link (#d=...) geht vor dem gespeicherten Stand
    if (!dsLinkUebernehmen(location.hash)) dsZeichnen();
    dsVerlauf = verlaufAnlegen(dsVerlaufStand, dsVerlaufSetzen);
}

document.addEventListener('DOMContentLoaded', () => {
    if (ANSICHT && ANSICHT !== 'werkstatt') return;   // Einbett-Ansichten zeigen nur die Rhythmus-Uebung (?ansicht=werkstatt: alles)
    dsEinrichten();
});
