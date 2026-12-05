/* ---------- Reiter: Rhythmus-Werkstatt | Beat-Werkstatt | Drumset-Werkstatt | Zähl-Training ----------
   Eigene Datei, die als letzte geladen wird: so sind beat.js und
   drumset.js schon eingerichtet, wenn der zuletzt gewaehlte Reiter
   aufgeht. */
const REITER_SCHLUESSEL = 'rw-reiter';
const REITER = {
    rhythmus: { main: 'reiter-rhythmus', untertitel: 'Takte bauen · vorklatschen · einüben' },
    beat:     { main: 'reiter-beat',     untertitel: 'Hi-Hat · Bassdrum · Snare – Beats bauen', druck: 'druck-beat' },
    drumset:  { main: 'reiter-drumset',  untertitel: 'Snare · Toms · Bassdrum · Becken – Fills schreiben', druck: 'druck-drumset' },
    zaehlen:  { main: 'reiter-zaehlen',  untertitel: 'Zählzeiten & Rhythmus-Diktat – allein oder mit der Klasse' }
};
/* Editor ein-/ausblenden: Beim Aufruf (auch ueber einen Link) ist er zu -
   dann steht gleich der Notenbereich da. Aufgeklappt wird er zum Schreiben.
   Ist die gewaehlte Werkstatt leer, geht er von selbst auf, sonst saehe man
   nur ein leeres Blatt. Gilt fuer alle drei Werkstaetten, nicht gemerkt. */
let aktiverReiter = 'rhythmus';
function editorOffenSetzen(offen) {
    document.body.classList.toggle('editor-zu', !offen);
    const schalter = document.getElementById('opt-editor');
    if (schalter) schalter.checked = offen;
}
function werkstattLeer(name) {
    if (name === 'rhythmus') return !editor.stueck().takte.some(t => t.bausteine.length);
    if (name === 'beat') return !['oben', 'unten', 'easy'].some(eb => (beat[eb] || []).some(Boolean));
    if (name === 'drumset') return !ds.plaetze.some(Boolean);
    return false;
}
function editorPruefen(name) {
    document.body.classList.toggle('ohne-editor-schalter', name === 'zaehlen');
    if (document.body.classList.contains('editor-zu') && werkstattLeer(name)) editorOffenSetzen(true);
}

function reiterZeigen(name, nichtMerken) {
    if (!REITER[name]) name = 'rhythmus';
    aktiverReiter = name;
    editorPruefen(name);
    Object.entries(REITER).forEach(([n, r]) => {
        document.getElementById(r.main).classList.toggle('hidden', n !== name);
        // Drucken (⌘P) nimmt das Blatt des offenen Reiters
        if (r.druck) document.body.classList.toggle(r.druck, n === name);
    });
    document.querySelectorAll('[data-reiter]').forEach(b => {
        const an = b.dataset.reiter === name;
        b.classList.toggle('an', an);
        b.setAttribute('aria-selected', an ? 'true' : 'false');
    });
    document.getElementById('kopf-untertitel').textContent = REITER[name].untertitel;
    if (!nichtMerken) { try { localStorage.setItem(REITER_SCHLUESSEL, name); } catch (e) { /* egal */ } }
    if (typeof FreiesMetronom !== 'undefined') FreiesMetronom.stoppen();
    if (name !== 'beat') BeatSpieler.stoppen();
    if (name !== 'drumset') DrumSpieler.stoppen();
    if (name !== 'zaehlen') { zsStoppen(); dkStoppen(); }
    if (name !== 'rhythmus') {
        Vorklatschen.stoppen(true);
        Metronom.stoppen();
    }
    // Breite stimmt erst, wenn der Reiter sichtbar ist
    if (name === 'beat') bwAnzeigeZeichnen();
    else if (name === 'drumset') dsAnzeigeZeichnen();
    else if (name === 'zaehlen') { zsZeichnen(); dkZeichnen(); }
    else anzeigeNeuZeichnen();
}

document.addEventListener('DOMContentLoaded', () => {
    // Minispiele-Seite: nur das Zaehl-Training, ohne den gemerkten Reiter zu aendern
    if (ANSICHT === 'zaehlen' || ANSICHT === 'diktat' || ANSICHT === 'spiele') { reiterZeigen('zaehlen', true); return; }
    if (ANSICHT && ANSICHT !== 'werkstatt') return;   // Einbett-Ansichten zeigen nur die Rhythmus-Uebung (?ansicht=werkstatt: alles)
    document.querySelectorAll('[data-reiter]').forEach(b => b.addEventListener('click', () => reiterZeigen(b.dataset.reiter)));
    // Blatt laden im Notenbereich: Spiegel der Auswahl im Editor - gleiche
    // Liste, und Waehlen loest genau dasselbe Laden aus wie dort.
    document.querySelectorAll('.blatt-wahl-spiegel').forEach(spiegel => {
        const original = document.getElementById(spiegel.dataset.spiegel);
        if (!original) return;
        const abgleichen = () => { spiegel.innerHTML = original.innerHTML; spiegel.value = ''; };
        abgleichen();
        new MutationObserver(abgleichen).observe(original, { childList: true });
        ['pointerdown', 'focus'].forEach(ev => spiegel.addEventListener(ev, () => { if (spiegel.options.length !== original.options.length) abgleichen(); }));
        spiegel.addEventListener('change', () => {
            if (!spiegel.value) return;
            original.value = spiegel.value;
            original.dispatchEvent(new Event('change'));
            spiegel.value = '';
        });
    });
    editorOffenSetzen(false);
    document.getElementById('opt-editor').addEventListener('change', (e) => {
        editorOffenSetzen(e.target.checked);
        if (e.target.checked) reiterZeigen(aktiverReiter, true);   // Breiten neu messen
    });
    let start = 'rhythmus';
    try { start = localStorage.getItem(REITER_SCHLUESSEL) || 'rhythmus'; } catch (e) { /* egal */ }
    // Direktlink auf einen Reiter: ?reiter=zaehlen (bzw. beat, drumset)
    const gewuenscht = new URLSearchParams(location.search).get('reiter');
    if (REITER[gewuenscht]) start = gewuenscht;
    // Ein Link oeffnet immer seinen Reiter: r= Rhythmus, b= Beat, d= Drumset
    const linkReiter = () => /(^|[#&])r=/.test(location.hash) ? 'rhythmus'
        : /(^|[#&])b=/.test(location.hash) ? 'beat'
        : /(^|[#&])d=/.test(location.hash) ? 'drumset' : null;
    start = linkReiter() || start;
    if (start !== 'rhythmus') reiterZeigen(start);
    else editorPruefen('rhythmus');
    window.addEventListener('hashchange', () => { if (linkReiter()) reiterZeigen(linkReiter()); });
});
