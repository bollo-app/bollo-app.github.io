/* incolla.js — incollare da Samsung Notes, Documenti, Word, siti… tenendo grassetto, colori, evidenziatore e grandezze.
   Dagli appunti arrivano due versioni dello stesso testo: una semplice e una "vestita" (HTML).
   Il testo lo prendo da quella semplice, identico; dall'altra leggo SOLO lo stile, lettera per lettera.
   L'HTML non viene mai messo nella pagina: si legge in un documento a parte, che non esegue e non scarica niente. */
"use strict";

/* ---------- colori: qualunque colore diventa il più vicino tra quelli dell'app (leggibili di giorno e di notte) ---------- */
const coloriVisti = new Map();
let tela = null;
function rgba(colore) {
  if (!colore || /^(inherit|initial|unset|revert|currentcolor|transparent|auto|none)$/i.test(colore) || /var\(/.test(colore)) return null;
  if (coloriVisti.has(colore)) return coloriVisti.get(colore);
  if (!tela) { const c = document.createElement("canvas"); c.width = c.height = 1; tela = c.getContext("2d", { willReadFrequently: true }); }
  let r = null;
  tela.fillStyle = "#010203"; tela.fillStyle = colore; const a = tela.fillStyle;
  tela.fillStyle = "#040506"; tela.fillStyle = colore;
  if (a === tela.fillStyle) { tela.clearRect(0, 0, 1, 1); tela.fillRect(0, 0, 1, 1); r = [...tela.getImageData(0, 0, 1, 1).data]; }
  if (coloriVisti.size > 500) coloriVisti.clear();
  coloriVisti.set(colore, r);
  return r;
}
function tinta([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
  const h = !c ? 0 : 60 * (max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4);
  return { h, c, l: (max + min) / 510 };
}
const scegli = (h, tab) => tab.find((x) => h < x[0])[1];
function coloreVicino(colore) {
  const p = rgba(colore); if (!p || p[3] < 40) return "";
  const { h, c, l } = tinta(p);
  if (c < 40) return l > 0.36 && l < 0.72 ? "grigio" : "";   // nero, bianco e quasi: è il colore normale
  return scegli(h, [[15, "rosso"], [38, "arancio"], [66, "oro"], [165, "verde"], [206, "azzurro"], [250, "blu"], [290, "viola"], [343, "rosa"], [361, "rosso"]]);
}
function pennaVicina(colore) {
  const p = rgba(colore); if (!p || p[3] < 40) return "";
  const { h, c, l } = tinta(p);
  if (c < 18 || l < 0.28) return "";   // sfondi bianchi, grigi o di pagine scure: non sono evidenziatore
  return scegli(h, [[12, "rosa"], [43, "arancio"], [70, "giallo"], [165, "verde"], [250, "azzurro"], [288, "viola"], [361, "rosa"]]);
}

/* ---------- l'HTML: testo e stile di ogni lettera ---------- */
const BLOCCHI = /^(P|DIV|LI|UL|OL|H[1-6]|TR|TABLE|BLOCKQUOTE|PRE|SECTION|ARTICLE|HEADER|FOOTER|DL|DT|DD|HR)$/;
const SALTA = /^(STYLE|SCRIPT|HEAD|TITLE|META|LINK|XML|TEMPLATE|NOSCRIPT|SVG|IMG|OBJECT|IFRAME)$/i;
const TITOLI = { H1: 1.8, H2: 1.45, H3: 1.2 };
const MISURA_FONT = [0, 10, 13, 16, 18, 24, 32, 48];

function inPixel(val, padre) {
  const m = /^([\d.]+)(px|pt|em|rem|%)$/.exec(String(val || "").trim()); if (!m) return 0;
  return +m[1] * { px: 1, pt: 4 / 3, em: padre, rem: 16, "%": padre / 100 }[m[2]];
}
function carattereVicino(f) {
  f = String(f || "").toLowerCase(); if (!f) return null;
  const nostro = /n-(lora|playfair|nunito|caveat|oswald|mono)/.exec(f);
  return nostro ? nostro[1] : /courier|consolas|monospace|menlo/.test(f.split(",")[0]) ? "mono" : "";
}
function stileDi(el, p) {
  const o = { ...p }, n = el.nodeName;
  if (/^(B|STRONG|TH|H[1-6])$/.test(n)) o.b = true;
  if (/^(I|EM|CITE)$/.test(n)) o.i = true;
  if (/^(U|INS)$/.test(n)) o.u = true;
  if (/^(S|DEL|STRIKE)$/.test(n)) o.s = true;
  if (/^(CODE|PRE|KBD|TT)$/.test(n)) o.f = "mono";
  if (n === "MARK") o.h = "giallo";
  if (TITOLI[n]) o.px = 16 * TITOLI[n];
  if (n === "FONT") {
    if (el.getAttribute("color")) o.c = coloreVicino(el.getAttribute("color"));
    const z = +el.getAttribute("size"); if (z >= 1 && z <= 7) o.px = MISURA_FONT[Math.round(z)];
  }
  // le regole scritte a parte (<style>, come fa Word) e poi quelle dell'elemento, che vincono
  for (const s of [...(el.regole || []), el.style]) {
    if (!s) continue;
    const w = s.fontWeight; if (w) o.b = w === "bold" || w === "bolder" || +w >= 600;
    if (s.fontStyle) o.i = /italic|oblique/.test(s.fontStyle);
    const d = s.textDecorationLine || s.textDecoration;
    if (/underline/.test(d)) o.u = true;
    if (/line-through/.test(d)) o.s = true;
    if (s.color && !/inherit/.test(s.color)) o.c = coloreVicino(s.color);
    // lo sfondo conta solo sulle parole, non sui riquadri interi
    if (!BLOCCHI.test(n) && !/^(TD|TH|BODY|TABLE)$/.test(n) && s.backgroundColor) { const h = pennaVicina(s.backgroundColor); if (h || !/transparent|, 0\)|inherit/.test(s.backgroundColor)) o.h = h; }
    if (s.fontSize) o.px = inPixel(s.fontSize, p.px) || o.px;
    const f = carattereVicino(s.fontFamily); if (f != null) o.f = f;
    if (/bold|black|heavy/i.test(s.fontFamily)) o.b = true;   // certi telefoni usano un carattere già grassetto
  }
  return o;
}
function daHtml(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const st of doc.querySelectorAll("style")) {
    try {
      const foglioCss = new CSSStyleSheet(); foglioCss.replaceSync(st.textContent.replace(/<!--|-->/g, "").slice(0, 60000));
      for (const r of [...foglioCss.cssRules].slice(0, 400)) if (r.selectorText && r.style) {
        try { doc.body.querySelectorAll(r.selectorText).forEach((el) => (el.regole = el.regole || []).push(r.style)); } catch { /* regola strana: pazienza */ }
      }
    } catch { /* niente regole */ }
  }
  let testo = ""; const st = [];
  const metti = (t, s) => { testo += t; for (let i = 0; i < t.length; i++) st.push(s); };
  const aCapo = () => { if (testo && !testo.endsWith("\n")) metti("\n", {}); };
  const gira = (nodo, s, pre) => {
    for (const f of nodo.childNodes) {
      if (f.nodeType === 3) {
        let t = f.data.replace(/\u00a0/g, " ");
        if (!pre) { t = t.replace(/[ \t\r\n]+/g, " "); if (!testo || /\s$/.test(testo)) t = t.replace(/^ /, ""); }
        metti(t, s);
      } else if (f.nodeName === "BR") metti("\n", {});
      else if (f.nodeType === 1 && !SALTA.test(f.nodeName)) {
        const blocco = BLOCCHI.test(f.nodeName), o = stileDi(f, s);
        if (f.dataset.s != null && f.classList.contains("r")) Object.assign(o, { fisso: scriviStile(leggiStile(f.dataset.s)) });   // copiato da questa stessa app
        if (blocco) aCapo();
        const ws = f.style.whiteSpace, prima = testo.length;
        gira(f, o, ws ? /^pre/.test(ws) : pre || f.nodeName === "PRE");
        if (blocco) { if (/^(P|DIV|LI)$/.test(f.nodeName) && testo.slice(prima) === "\n") continue; aCapo(); }
        else if (/^(TD|TH)$/.test(f.nodeName)) metti(" ", {});
      }
    }
  };
  gira(doc.body, { px: 16 }, false);
  // la grandezza più usata diventa quella normale dell'app; le altre crescono o calano in proporzione
  const quanti = new Map();
  st.forEach((s, i) => { if (s.px && /\S/.test(testo[i])) quanti.set(s.px, (quanti.get(s.px) || 0) + 1); });
  const normale = ([...quanti].sort((a, b) => b[1] - a[1])[0] || [16])[0];
  const daQui = st.some((s) => s.fisso != null);   // una nota dell'app: le grandezze le so già
  const memo = new Map();
  const lettere = st.map((s) => {
    if (!memo.has(s)) {
      const px = daQui ? MISURA_BASE : (s.px || normale) / normale * MISURA_BASE;
      const d = Math.abs(px - MISURA_BASE) < 1.2 ? MISURA_BASE : MISURE.reduce((a, b) => (Math.abs(b - px) < Math.abs(a - px) ? b : a));
      memo.set(s, s.fisso != null ? s.fisso : scriviStile({ ...s, d }));
    }
    return memo.get(s);
  });
  return { testo, lettere };
}

/* ---------- passare lo stile da un testo a un altro quasi uguale (spazi, puntini degli elenchi o righe in meno) ---------- */
function trasferisci(da, lettere, a) {
  const x = [], y = [];
  for (let i = 0; i < da.length; i++) if (/\S/.test(da[i])) x.push(i);
  for (let i = 0; i < a.length; i++) if (/\S/.test(a[i])) y.push(i);
  const sx = x.map((i) => da[i]).join(""), sy = y.map((i) => a[i]).join(""), r = new Array(a.length).fill("");
  let i = 0, j = 0, presi = 0;
  while (i < sx.length && j < sy.length) {
    if (sx[i] === sy[j]) { r[y[j]] = lettere[x[i]]; i++; j++; presi++; continue; }
    const p = sx.slice(i, i + 4000).indexOf(sy.slice(j, j + 8)), q = sy.slice(j, j + 4000).indexOf(sx.slice(i, i + 8));
    if (p < 0 && q < 0) { i++; j++; } else if (q < 0 || (p >= 0 && p <= q)) i += p; else j += q;
  }
  // gli spazi in mezzo a due pezzi uguali prendono lo stesso stile: l'evidenziatore non si spezza
  for (let k = 1; k < a.length; k++) if (/[^\S\n]/.test(a[k]) && r[k - 1]) {
    let z = k; while (z < a.length && /[^\S\n]/.test(a[z])) z++;
    if (r[z] === r[k - 1]) for (let w = k; w < z; w++) r[w] = r[z];
    k = z;
  }
  return { lettere: r, quota: sy.length ? presi / sy.length : 0 };
}

/* ---------- dagli appunti al testo con lo stile. vestito = false se non c'era nessuno stile ---------- */
function leggiAppunti(semplice, html) {
  const pulito = (t) => String(t || "").replace(/\r\n?/g, "\n").replace(/[\u200b\u0000]/g, "");
  let testo = pulito(semplice);
  if (html && html.length < 3e6) {
    try {
      const h = daHtml(html);
      if (!testo.trim()) { testo = h.testo.replace(/[ \t]+\n/g, "\n").replace(/\n+$/, ""); }
      const { lettere, quota } = trasferisci(h.testo, h.lettere, testo);
      // le due versioni non si somigliano: se quella vestita è completa, uso il suo testo
      if (quota <= 0.8 && h.lettere.some(Boolean) && h.testo.replace(/\s/g, "").length >= testo.replace(/\s/g, "").length * 0.8) {
        const t = h.testo.replace(/\n+$/, ""); return { testo: t, lettere: h.lettere.slice(0, t.length), vestito: true };
      }
      if (quota > 0.8) return { testo, lettere, vestito: lettere.some(Boolean) };
    } catch (e) { console.warn("Incollo senza stile", e); }
  }
  return { testo, lettere: new Array(testo.length).fill(""), vestito: false };
}
// il pulsante «Incolla»: legge gli appunti del telefono (la prima volta Chrome chiede il permesso)
async function prendiAppunti() {
  const tipi = { "text/plain": "", "text/html": "" };
  if (navigator.clipboard.read) {
    for (const el of await navigator.clipboard.read()) for (const t of Object.keys(tipi)) if (!tipi[t] && el.types.includes(t)) tipi[t] = await (await el.getType(t)).text();
  } else tipi["text/plain"] = await navigator.clipboard.readText();
  return leggiAppunti(tipi["text/plain"], tipi["text/html"]);
}

/* ---------- la barra in basso mostra solo testo semplice: lo stile di ciò che incollo lo ricordo qui ---------- */
let incollati = [];
function ricordaIncollato(e) {
  const p = leggiAppunti(e.clipboardData.getData("text/plain"), e.clipboardData.getData("text/html"));
  if (p.vestito) incollati.push(p);
}
// lo stile da dare a "finale", nato dal testo "scritto" nella barra
function stileIncollato(scritto, finale = scritto) {
  if (!incollati.length || !finale) return [];
  const l = new Array(scritto.length).fill("");
  for (const p of incollati) {
    const t = p.testo.trim(), salta = p.testo.indexOf(t), da = scritto.indexOf(t);
    if (t && da >= 0) for (let i = 0; i < t.length; i++) l[da + i] = p.lettere[salta + i];
  }
  return l.some(Boolean) ? aPezzi(trasferisci(scritto, l, finale).lettere) : [];
}

/* ---------- gli appunti della TASTIERA (Samsung, Gboard): il testo arriva come se fosse digitato, senza stile.
   Me ne accorgo perché entra tutto insieme, e lo stile lo riprendo dagli appunti del telefono. ---------- */
let offerte = 0;
async function recuperaStile(lunghezza, metti) {
  if (!navigator.clipboard || !navigator.clipboard.read) return;
  let stato = "prompt";
  try { stato = (await navigator.permissions.query({ name: "clipboard-read" })).state; } catch { /* lo chiederà Chrome */ }
  const prova = async () => { const p = await prendiAppunti(); return p.vestito && metti(p); };
  if (stato === "granted") { try { await prova(); } catch { /* resta il testo semplice */ } return; }
  if (stato === "denied" || lunghezza < 20 || offerte >= 3) return;
  offerte++;
  toast("Incollato senza colori e grassetto", "Recuperali", async () => {
    try { if (!(await prova())) toast("Negli appunti non c'è nessuno stile da recuperare"); }
    catch { toast("Serve il permesso «Appunti» di Chrome per questo sito.", null, null, 6000); }
  }, 9000);
}
// dove si trova un testo dentro un altro, senza badare a spazi e righe vuote: [inizio, fine] oppure null
function trovaPezzo(dentro, pezzo) {
  const dove = []; let s = "";
  for (let i = 0; i < dentro.length; i++) if (/\S/.test(dentro[i])) { dove.push(i); s += dentro[i]; }
  const c = pezzo.replace(/\s+/g, ""), k = c ? s.lastIndexOf(c) : -1;
  return k < 0 ? null : [dove[k], dove[k + c.length - 1] + 1];
}

/* ---------- controllo: mostra com'è fatto quello che arriva, con le parole nascoste ---------- */
function controllaIncolla() {
  const f = foglio(`<div class="prova-inc"><h2 class="f-tit">Prova l'incolla</h2>
    <p class="f-testo">Copia un pezzo con il grassetto da Samsung Notes e incollalo qui come fai di solito. Le parole nel risultato sono nascoste.</p>
    <div class="campo" id="pi" contenteditable="plaintext-only" role="textbox" aria-label="Incolla qui"></div>
    <div class="f-bottoni"><button class="btn sec" data-pi>${ico("incolla")} Incolla con il pulsante</button></div>
    <pre class="pi-esito" hidden></pre></div>`);
  const esito = $(".pi-esito", f), box = $("#pi", f), nascondi = (h) => h.replace(/<!--[^]*?-->/g, "").replace(/(^|>)([^<]+)/g, (_, a, t) => a + t.replace(/[^\s]/g, "x")).replace(/\b(href|src|id|title|alt|data-[\w-]+)="[^"]*"/g, '$1="…"').slice(0, 1800);
  const mostra = (come, tipi, semplice, html) => {
    const p = leggiAppunti(semplice, html), n = (k) => p.lettere.filter((l) => l.split(" ").some((x) => x === k || x.startsWith(k + "-"))).length;
    esito.hidden = false;
    esito.textContent = `Arrivato con: ${come}\nFormati: ${tipi || "solo testo"}\nLettere: ${p.testo.length} · grassetto ${n("b")} · colore ${n("c")} · evidenziate ${n("h")}\n\n${html ? nascondi(html) : "Nessuna versione con lo stile."}`;
  };
  box.addEventListener("paste", (e) => { e.preventDefault(); const d = e.clipboardData; mostra("menu Incolla", [...d.types].join(", "), d.getData("text/plain"), d.getData("text/html")); });
  box.addEventListener("input", (e) => { if (box.textContent.length > 5) { mostra("tastiera (" + e.inputType + ")", "", box.textContent, ""); box.textContent = ""; } });
  $("[data-pi]", f).addEventListener("click", async () => {
    try {
      let tipi = [], t = "", h = "";
      for (const el of await navigator.clipboard.read()) { tipi.push(...el.types); if (el.types.includes("text/plain")) t = await (await el.getType("text/plain")).text(); if (el.types.includes("text/html")) h = await (await el.getType("text/html")).text(); }
      mostra("pulsante", tipi.join(", "), t, h);
    } catch (e) { esito.hidden = false; esito.textContent = "Chrome non mi lascia leggere gli appunti: " + e.name; }
  });
}
