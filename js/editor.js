/* ============================================================
   EDITOR: das Eingabefeld fuer einen Rhythmus mit beliebig vielen
   Takten. Jeder Takt ist ein eigener, nicht umbrechender Kasten;
   die Kaesten selbst duerfen als Ganzes umbrechen (CSS flex-wrap) -
   so entsteht der Systemumbruch ganz ohne eigene Layout-Rechnung.
   Getippt wird an die naechste freie Stelle, gezogen wird mit
   Zeigerereignissen (kein HTML5-Drag, das feuert auf dem iPad
   nicht) an eine bestimmte Stelle innerhalb eines Taktes.
   wurzel: Kasten fuer die Takte. paletteWurzel: Kasten fuer die
   ziehbaren Bausteine - beide zusammen bilden ein Eingabefeld.
   erlaubt (optional): Liste von Baustein-Kuerzeln - nur die stehen dann
   in der Palette (Rhythmus-Diktat: nur die Werte, die vorkommen duerfen).
   ============================================================ */
function rhythmusEditor(wurzel, paletteWurzel, zeichenStart, erlaubt) {
    let zeichen = zeichenStart || '4/4';
    let takte = [{ bausteine: [] }];
    let onAenderung = null;
    // Aus: antippen haengt auch dann ans Taktende an, wenn der Takt dadurch
    // ueberlang wird - gewollt fuer Uebungen, bei denen die Klasse die
    // Taktstriche selbst einzeichnen soll. An: passt ein Baustein nicht mehr
    // in den angefangenen Takt, beginnt automatisch ein neuer.
    let autoNeuerTakt = false;
    // 0 = so viele Takte nebeneinander, wie reinpassen; sonst fester Umbruch
    // nach jedem n-ten Takt - wie in der Anzeige, damit Eingabe und Notenbild
    // dieselbe Zeilenaufteilung haben.
    let takteProZeile = 0;

    wurzel.innerHTML = '<div class="editor-takte"></div>';
    const anzeige = wurzel.querySelector('.editor-takte');

    function soll() { return taktSoll(zeichen); }
    function dauer(t) { return rhythmusDauer(t.bausteine); }

    function naechsteFreieStelle(baustein) {
        if (autoNeuerTakt && baustein) {
            for (let i = 0; i < takte.length; i++) {
                const rest = soll() - dauer(takte[i]);
                if (rest > 0.001 && baustein.dauer <= rest + 0.001) return { taktNr: i, index: takte[i].bausteine.length };
            }
            takte.push({ bausteine: [] });
            return { taktNr: takte.length - 1, index: 0 };
        }
        for (let i = 0; i < takte.length; i++) {
            if (dauer(takte[i]) < soll() - 0.001) return { taktNr: i, index: takte[i].bausteine.length };
        }
        return { taktNr: takte.length - 1, index: takte[takte.length - 1].bausteine.length };
    }
    function einfuegenAmEnde(baustein) {
        const stelle = naechsteFreieStelle(baustein);
        takte[stelle.taktNr].bausteine.splice(stelle.index, 0, baustein);
        zeichnen();
    }
    function einfuegenBei(taktNr, index, baustein) {
        takte[taktNr].bausteine.splice(index, 0, baustein);
        zeichnen();
    }
    function entfernenBei(taktNr, index) {
        takte[taktNr].bausteine.splice(index, 1);
        zeichnen();
    }
    function akzentBei(taktNr, index, teil) {
        const t = takte[taktNr];
        if (!t || !t.bausteine[index]) return;
        t.bausteine[index] = akzentUmschalten(t.bausteine[index], teil);
        zeichnen();
    }
    function zurueck() {
        for (let i = takte.length - 1; i >= 0; i--) {
            if (takte[i].bausteine.length) { takte[i].bausteine.pop(); break; }
        }
        zeichnen();
    }
    function leeren() { takte.forEach(t => t.bausteine = []); zeichnen(); }
    function taktHinzufuegen() { takte.push({ bausteine: [] }); zeichnen(); }
    // Letzten Takt samt Inhalt weg; ist nur noch einer da, wird er geleert.
    function letztenTaktLoeschen() {
        if (takte.length > 1) takte.pop();
        else takte[0].bausteine = [];
        zeichnen();
    }
    function taktEntfernenBei(nr) {
        if (takte.length <= 1) return;
        takte.splice(nr, 1);
        zeichnen();
    }
    function taktartSetzen(z) { zeichen = z; zeichnen(); }

    function stelleAn(x, y) {
        const kaesten = [...anzeige.querySelectorAll('.editor-takt')];
        let bester = -1, besterAbstand = Infinity;
        kaesten.forEach((k, taktNr) => {
            const r = k.getBoundingClientRect();
            const abstand = Math.max(0, r.top - y, y - r.bottom) + Math.max(0, r.left - x, x - r.right);
            if (abstand < besterAbstand) { besterAbstand = abstand; bester = taktNr; }
        });
        if (bester < 0 || besterAbstand > 60) return null;
        const plaetze = [...kaesten[bester].querySelectorAll('.editor-platz')];
        for (let i = 0; i < plaetze.length; i++) {
            const pr = plaetze[i].getBoundingClientRect();
            if (x < pr.left + pr.width / 2) return { taktNr: bester, index: i };
        }
        return { taktNr: bester, index: takte[bester].bausteine.length };
    }
    function zielZeigen(x, y) {
        zielLoeschen();
        const stelle = stelleAn(x, y);
        if (!stelle) return;
        const kasten = anzeige.querySelectorAll('.editor-takt')[stelle.taktNr];
        const plaetze = kasten ? [...kasten.querySelectorAll('.editor-platz')] : [];
        const ziel = plaetze[stelle.index] || plaetze[plaetze.length - 1];
        if (ziel) ziel.classList.add('ziel');
    }
    function zielLoeschen() { anzeige.querySelectorAll('.editor-platz.ziel').forEach(p => p.classList.remove('ziel')); }

    /* Ziehen und Tippen aus einer Hand: kurzer Tipper haengt hinten an,
       Ziehen setzt an die Stelle, auf die gezeigt wird. */
    function ziehenEinrichten(knopf, baustein) {
        let geist = null, gezogen = false, start = null;
        knopf.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            start = { x: e.clientX, y: e.clientY };
            gezogen = false;
            try { knopf.setPointerCapture(e.pointerId); } catch (_) { /* kein echter Zeiger - dann ohne */ }
        });
        knopf.addEventListener('pointermove', (e) => {
            if (!start) return;
            if (!gezogen && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
            gezogen = true;
            knopf.classList.add('gezogen');
            if (!geist) {
                geist = document.createElement('div');
                geist.className = 'rhy-geist';
                geist.innerHTML = bausteinSvg(baustein);
                document.body.appendChild(geist);
            }
            geist.style.left = (e.clientX - 30) + 'px';
            geist.style.top = (e.clientY - 34) + 'px';
            zielZeigen(e.clientX, e.clientY);
        });
        const loslassen = (e) => {
            if (!start) return;
            start = null;
            knopf.classList.remove('gezogen');
            if (geist) { geist.remove(); geist = null; }
            if (!gezogen) { einfuegenAmEnde(baustein); return; }
            const stelle = stelleAn(e.clientX, e.clientY);
            zielLoeschen();
            if (stelle) einfuegenBei(stelle.taktNr, stelle.index, baustein);
        };
        knopf.addEventListener('pointerup', loslassen);
        knopf.addEventListener('pointercancel', () => {
            start = null; gezogen = false; knopf.classList.remove('gezogen');
            if (geist) { geist.remove(); geist = null; }
            zielLoeschen();
        });
    }

    /* Palette: eingebaute Bausteine, dahinter die eigenen (eigene.js) -
       bei einer festen Auswahl (erlaubt) nur, was darin steht. Neu zeichnen,
       sobald sich die eigenen aendern (paletteZeichnen). */
    /* Triolen stehen in einem eigenen Bereich unter den binaeren Bausteinen,
       ein- und ausblendbar (Schalter, gemerkt in rw-triolen-zeigen) - sonst
       wird die Palette zu voll. Bei fester Auswahl (erlaubt) alles in einer
       Reihe, ohne Schalter. */
    const TRIOLEN_SCHLUESSEL = 'rw-triolen-zeigen';
    function triolenZeigen() { try { return localStorage.getItem(TRIOLEN_SCHLUESSEL) === '1'; } catch (e) { return false; } }
    function paletteKnopf(b, ziel) {
        const knopf = document.createElement('button');
        knopf.type = 'button';
        knopf.className = 'palette-baustein' + (b.eigen ? ' palette-eigen' : '');
        knopf.title = b.wort;
        knopf.innerHTML = bausteinSvg(b);
        ziehenEinrichten(knopf, b);
        ziel.appendChild(knopf);
    }
    function paletteZeichnen() {
        if (!paletteWurzel) return;
        paletteWurzel.innerHTML = '';
        const alle = RHYTHMUS_BAUSTEINE.concat(typeof eigeneBausteine === 'function' ? eigeneBausteine() : [])
            .filter(b => !erlaubt || erlaubt.includes(b.code));
        if (erlaubt) { alle.forEach(b => paletteKnopf(b, paletteWurzel)); return; }
        alle.filter(b => !(b.triole && !b.eigen)).forEach(b => paletteKnopf(b, paletteWurzel));
        const kopf = document.createElement('div');
        kopf.className = 'leiste palette-triolen-kopf';
        kopf.innerHTML = '<label class="schalter"><input type="checkbox" id="opt-triolen"><span class="schalter-schieber"></span></label>' +
            '<span class="schalter-feld">Triolen</span>';
        const schalter = kopf.querySelector('input');
        schalter.checked = triolenZeigen();
        schalter.addEventListener('change', () => {
            try { localStorage.setItem(TRIOLEN_SCHLUESSEL, schalter.checked ? '1' : '0'); } catch (e) { /* privates Fenster */ }
            paletteZeichnen();
        });
        paletteWurzel.appendChild(kopf);
        if (!schalter.checked) return;
        const bereich = document.createElement('div');
        bereich.className = 'leiste palette-triolen';
        alle.filter(b => b.triole && !b.eigen).forEach(b => paletteKnopf(b, bereich));
        paletteWurzel.appendChild(bereich);
    }
    paletteZeichnen();

    function zeichnen() {
        anzeige.innerHTML = '';
        takte.forEach((takt, taktNr) => {
            const box = document.createElement('div');
            // Nicht nur "zu viel" - auch "zu wenig" ist beim Abspielen schon als
            // leere Kaestchen zu sehen, aber "zu viel" sah bisher aus wie ein
            // ganz normaler voller Takt. Deshalb hier zusaetzlich markieren.
            box.className = 'editor-takt' + (dauer(takt) > soll() + 0.001 ? ' ueberlang' : '');
            const nr = document.createElement('span');
            nr.className = 'takt-nr'; nr.textContent = taktNr + 1;
            box.appendChild(nr);

            // Note antippen = Akzent an/aus, das kleine × entfernt den Baustein
            takt.bausteine.forEach((b, i) => {
                const platz = document.createElement('div');
                platz.className = 'editor-platz';
                platz.title = b.wort + ' – Note antippen: Akzent an/aus';
                platz.innerHTML = bausteinSvg(b, true) +
                    '<button type="button" class="platz-weg" title="Baustein entfernen" aria-label="Baustein entfernen">×</button>';
                platz.addEventListener('click', (e) => {
                    if (e.target.closest('.platz-weg')) { entfernenBei(taktNr, i); return; }
                    const note = e.target.closest('[data-teil]');
                    if (note) akzentBei(taktNr, i, Number(note.dataset.teil));
                });
                box.appendChild(platz);
            });
            let frei = Math.max(0, soll() - dauer(takt));
            while (frei > 0.001) {
                const platz = document.createElement('div');
                platz.className = 'editor-platz leer';
                box.appendChild(platz);
                frei -= Math.min(1, frei);
            }
            const entf = document.createElement('button');
            entf.type = 'button'; entf.className = 'takt-entfernen'; entf.innerHTML = '×';
            entf.title = 'Diesen Takt entfernen';
            entf.addEventListener('click', () => taktEntfernenBei(taktNr));
            box.appendChild(entf);

            anzeige.appendChild(box);
            if (takteProZeile > 0 && (taktNr + 1) % takteProZeile === 0 && taktNr < takte.length - 1) {
                const umbruch = document.createElement('div');
                umbruch.className = 'editor-umbruch';
                anzeige.appendChild(umbruch);
            }
        });
        if (typeof onAenderung === 'function') onAenderung();
    }

    zeichnen();

    return {
        stueck: () => ({ zeichen, takte: takte.map(t => ({ bausteine: t.bausteine.slice() })) }),
        setzen: (neuesZeichen, neueTakte) => {
            zeichen = neuesZeichen || zeichen;
            takte = (neueTakte && neueTakte.length) ? neueTakte.map(t => ({ bausteine: t.bausteine.slice() })) : [{ bausteine: [] }];
            zeichnen();
        },
        akzentUmschalten: akzentBei,
        paletteZeichnen,
        leeren, zurueck, taktHinzufuegen, letztenTaktLoeschen, taktartSetzen,
        takteProZeileSetzen: (n) => { takteProZeile = n; zeichnen(); },
        zeichen: () => zeichen,
        anzahlTakte: () => takte.length,
        aufAenderung: (fn) => { onAenderung = fn; },
        autoNeuerTaktSetzen: (an) => { autoNeuerTakt = !!an; }
    };
}
