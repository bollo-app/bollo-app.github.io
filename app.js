/* app.js — Note: la home a riquadri, le sezioni, l'editor, la barra per scrivere. */
"use strict";

let D = caricaDati();
let vista = { n: "home" };      // home | cat
let inModifica = false;          // modalità "personalizza la home"
let filtro = "tutti";            // nella sezione: tutti | 0 | 1 | 2 | arch
let entrata = true;              // animazione d'ingresso dei riquadri
let primoAvvio = true;
let scrollHome = 0;
const presiAperti = new Set();   // liste con i "presi" aperti
const timerListe = new Map();
let timerRifai = null;

const app = $("#app");
const cat = (id) => D.cats.find((c) => c.id === id);
const catO = (id) => cat(id) || cat("sparse") || D.cats[0];
const voce = (id) => D.voci.find((v) => v.id === id);
const col = (c) => COLORI[c.colore] || COLORI.notte;
const stileCat = (c) => { const k = col(c); return `--a:${k.a};--b:${k.b};--tx:${k.scuro ? "#211a02" : "#fff"}`; };
const statiDi = (c) => (STATI_TIPO[c.tipo] ? (c.stati && c.stati.length === 3 ? c.stati : STATI_TIPO[c.tipo]) : null);
const titoloVoce = (v) => v.titolo || (v.testo || "").split("\n")[0] || (v.righe[0] ? v.righe[0].t : "") || "Senza titolo";
// Il testo da mostrare sotto al titolo, senza ripetere il titolo se il testo comincia proprio così
function sottoTitolo(v) {
  const t = (v.testo || "").trimStart(), inizio = v.titolo.replace(/…$/, "");
  return (inizio && t.startsWith(inizio) ? t.slice(inizio.length).trimStart() : t).slice(0, 400);
}
// Quello che scrivi viene salvato alla prima pausa, non a ogni lettera. fissaScrittura() lo salva subito:
// succede prima di ogni tocco su un pulsante, alla chiusura della scheda e quando esci dall'app.
let scritturaDaFissare = null, scritturaT = null, scritturaDa = 0;
function scritturaPresto(fn) {
  if (!scritturaDaFissare) scritturaDa = Date.now();
  scritturaDaFissare = fn;
  clearTimeout(scritturaT); scritturaT = setTimeout(fissaScrittura, Math.max(0, Math.min(600, scritturaDa + 3000 - Date.now())));
}
function fissaScrittura() {
  clearTimeout(scritturaT);
  const f = scritturaDaFissare; scritturaDaFissare = null;
  if (f) f();
}
document.addEventListener("click", fissaScrittura, true);
document.addEventListener("visibilitychange", () => { if (document.hidden) fissaScrittura(); });
addEventListener("pagehide", fissaScrittura);

function salva() { if (!salvaDati(D)) toast("La memoria del telefono è piena: non riesco a salvare."); }

/* ================= numeri e anteprime dei riquadri ================= */
function aperte(c) {
  if (c.lock) return 0;
  const vs = D.voci.filter((v) => v.cat === c.id && !v.arch);
  if (c.tipo === "lista") return vs.reduce((n, v) => n + v.righe.filter((r) => !r.f).length, 0);
  if (c.tipo === "media") return vs.filter((v) => (v.stato || 0) === 0).length;
  if (STATI_TIPO[c.tipo]) return vs.filter((v) => (v.stato || 0) !== 2).length;
  return vs.length;
}
function etichetta(c, n) {
  const st = statiDi(c);
  if (c.tipo === "lista") return "da spuntare";
  if (c.tipo === "media" || c.tipo === "parole") return st[0];
  if (c.tipo === "idea") return n === 1 ? "aperta" : "aperte";
  return n === 1 ? "nota" : "note";
}
function anteprime(c, quante) {
  if (c.lock) return [];
  const vs = D.voci.filter((v) => v.cat === c.id && !v.arch).sort((a, b) => b.mod - a.mod);
  if (c.tipo === "lista") return vs.flatMap((v) => v.righe.filter((r) => !r.f).map((r) => ({ t: r.t }))).slice(0, quante);
  if (STATI_TIPO[c.tipo]) {
    const ord = { 1: 0, 0: 1, 2: 2 };
    return vs.filter((v) => v.stato !== 2).sort((a, b) => ord[a.stato || 0] - ord[b.stato || 0] || b.mod - a.mod)
      .slice(0, quante).map((v) => ({ t: c.tipo === "parole" && v.testo ? `${v.titolo} → ${v.testo}` : titoloVoce(v), on: v.stato === 1 }));
  }
  return vs.slice(0, quante).map((v) => ({ t: titoloVoce(v) }));
}
function statistiche(c) {
  const vs = D.voci.filter((v) => v.cat === c.id && !v.arch), st = statiDi(c);
  if (c.tipo === "lista") {
    const r = vs.flatMap((v) => v.righe), da = r.filter((x) => !x.f).length;
    return r.length ? (da ? `${da} da spuntare su ${r.length}` : "Tutto spuntato") : "Ancora vuota";
  }
  if (st) {
    const p = [0, 1, 2].map((i) => [vs.filter((v) => (v.stato || 0) === i).length, st[i]]).filter((x) => x[0]);
    return p.length ? p.map((x) => `${x[0]} ${x[1]}`).join(" · ") : "Ancora vuota";
  }
  const nomi = c.tipo === "segreti" ? ["credenziale", "credenziali"] : ["nota", "note"];
  return vs.length ? `${vs.length} ${vs.length === 1 ? nomi[0] : nomi[1]}` : "Ancora vuota";
}

/* ================= HOME ================= */
function saluto(d) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return "Buongiorno";
  if (h >= 12 && h < 18) return "Buon pomeriggio";
  if (h >= 18 && h < 23) return "Buonasera";
  return "Notte fonda";
}

function htmlTile(c, i, { finto = false } = {}) {
  const full = c.size === "full", k = col(c), n = aperte(c);
  const prev = anteprime(c, full ? 4 : 1);
  const vuota = !D.voci.some((v) => v.cat === c.id && !v.arch);
  const tutto = !vuota && n === 0;
  const lista = prev.length ? prev.map((p) => `<span class="t-r${p.on ? " on" : ""}"><i></i><span>${esc(p.t)}</span></span>`).join("")
    : `<span class="t-vuoto">${c.lock ? "Tocca per sbloccare" : vuota ? "Ancora vuota" : "Tutto fatto ✓"}</span>`;
  return `<div class="cella ${full ? "full" : "half"}${c.hidden ? " nascosta" : ""}" data-id="${c.id}" data-k="${c.id}" style="--i:${i};--dl:${-(hash(c.id) % 300)}ms;${stileCat(c)}">
    <button class="tile${k.scuro ? " scuro" : ""}" ${finto ? 'tabindex="-1"' : 'data-az="tile"'} >
      <span class="t-sx">
        <span class="t-ico">${ico(c.icona)}</span>
        <span class="t-nome">${esc(c.nome || "Nuova sezione")}</span>
        <span class="t-giu">${c.lock ? `<span class="t-lucch">${ico("lucchetto")}</span><span class="t-lab">bloccata</span></span>` : `<span class="t-num" data-n="${n}">${n}</span><span class="t-lab">${esc(tutto && c.tipo === "lista" ? "tutto fatto" : etichetta(c, n))}</span></span>`}
        ${full ? "" : `<span class="t-prev">${c.lock ? "Tocca per sbloccare" : prev[0] ? esc(prev[0].t) : vuota ? "Tocca per iniziare" : "Tutto fatto ✓"}</span>`}
      </span>
      ${full ? `<span class="t-lista">${lista}</span>` : ""}
      <span class="t-deco" aria-hidden="true">${ico(c.icona)}</span>
    </button>
    ${finto ? "" : `<div class="ctrl">
      <button class="c-btn" data-az="dimensione" aria-label="${full ? "Metà riga" : "Riga intera"}">${ico(full ? "meta" : "intera")}</button>
      <button class="c-btn c-man" aria-label="Tieni premuto e trascina per spostare">${ico("maniglia")}</button></div>`}
  </div>`;
}

function htmlHome() {
  const ora = new Date();
  const vis = D.cats.filter((c) => !c.hidden), nas = D.cats.filter((c) => c.hidden);
  const daSpuntare = D.cats.filter((c) => c.tipo === "lista" && !c.hidden).reduce((n, c) => n + aperte(c), 0);
  const riass = daSpuntare ? `${daSpuntare} ${daSpuntare === 1 ? "cosa" : "cose"} da spuntare` : "";
  const recenti = D.voci.filter((v) => !v.arch && !bloccata(v.cat)).sort((a, b) => b.mod - a.mod).slice(0, 5);
  const data = ora.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  return `<div class="home${inModifica ? " modifica" : ""}${entrata ? " entra" : ""}">
    <header class="testa">
      <div class="saluto">
        <div class="marchio"><canvas class="logo" width="28" height="28"></canvas><span>Note</span></div>
        ${inModifica
          ? `<h1>La tua home</h1><p>Trascina con ${ico("maniglia", "in-linea")} per spostare un riquadro.<br>Toccalo per le altre opzioni.</p>`
          : `<h1>${saluto(ora)}</h1><p>${esc(data)}${riass ? ` · <b>${esc(riass)}</b>` : ""}</p>`}
      </div>
      <div class="azioni-testa">${inModifica
        ? `<button class="btn pri piccolo" data-az="fine">${ico("check")} Fatto</button>`
        : `<button class="tondo-s" data-az="cerca" aria-label="Cerca">${ico("cerca")}</button><button class="tondo-s" data-az="altro" aria-label="Impostazioni">${ico("impost")}</button>`}</div>
    </header>
    <section class="griglia" id="griglia">${vis.map((c, i) => htmlTile(c, i)).join("")}
      ${inModifica ? `<button class="cella half nuova-cella" data-az="nuovacat" style="--i:${vis.length}"><span class="nc-piu">${ico("piu")}</span><span>Nuova sezione</span></button>` : ""}
    </section>
    ${inModifica && nas.length ? `<h2 class="sez-tit">Nascoste <small>toccane una per rimetterla</small></h2><section class="griglia nascoste">${nas.map((c, i) => htmlTile(c, i)).join("")}</section>` : ""}
    ${inModifica ? "" : `
      <button class="personalizza" data-az="personalizza">${ico("griglia")}<span>Personalizza la home</span></button>
      ${recenti.length ? `<h2 class="sez-tit">Ultime cose</h2><section class="recenti">${recenti.map((v) => {
        const c = catO(v.cat);
        return `<button class="rec" data-az="apri" data-id="${v.id}" style="${stileCat(c)}"><span class="rec-ico">${ico(c.icona)}</span>
          <span class="rec-t"><strong>${esc(titoloVoce(v))}</strong><small>${esc(c.nome)} · ${quando(v.mod)}</small></span>${ico("indietro", "rec-freccia")}</button>`;
      }).join("")}</section>` : ""}`}
  </div>`;
}

function dopoHome() {
  const logo = $(".logo", app);
  if (logo) nodoSu(logo, { anima: primoAvvio, spess: 0.12 });
  if (entrata) {
    $$(".t-num", app).forEach((el) => contaSu(el, 0, +el.dataset.n, 800));
    setTimeout(() => { entrata = false; $(".home", app) && $(".home", app).classList.remove("entra"); }, 1200);
  }
  primoAvvio = false;
  const vis = D.cats.filter((c) => !c.hidden);
  colori(vis[0], vis[1], vis[2]);
}

function colori(c1, c2, c3) {
  const r = document.documentElement.style;
  const a = (c, x) => (c ? col(c)[x] : null);
  r.setProperty("--au1", a(c1, "a") || "#6A5BFF");
  r.setProperty("--au2", a(c2, "a") || a(c1, "b") || "#FF4566");
  r.setProperty("--au3", a(c3, "b") || a(c1, "a") || "#16C79A");
  r.setProperty("--ba", vista.n === "cat" ? a(c1, "a") : "#7C6CFF");
  r.setProperty("--bb", vista.n === "cat" ? a(c1, "b") : "#FF4D8D");
}

/* ================= SEZIONE ================= */
function htmlFiltri(c) {
  const st = statiDi(c), tutte = D.voci.filter((v) => v.cat === c.id);
  const attive = tutte.filter((v) => !v.arch), arch = tutte.length - attive.length;
  const chip = (f, testo, n) => `<button class="chip${filtro === f ? " on" : ""}" data-az="filtro" data-f="${f}">${esc(testo)}${n != null ? `<small>${n}</small>` : ""}</button>`;
  let filtri = "";
  if (st) filtri += chip("tutti", "Tutti", attive.length) + st.map((s, i) => chip(i, s, attive.filter((v) => (v.stato || 0) === i).length)).join("");
  if (arch || filtro === "arch") filtri += (st ? "" : chip("tutti", "Attive", attive.length)) + chip("arch", "Archivio", arch);
  let extra = "";
  if (c.tipo === "parole" && attive.some((v) => v.stato !== 2)) extra += `<button class="chip speciale" data-az="ripassa">${ico("carte")} Ripassa</button>`;
  if (chiaveIA() && c.id === "sparse" && attive.length) extra += `<button class="chip speciale" data-az="ordina">${ico("scintilla")} Metti in ordine</button>`;
  return filtri || extra ? `<nav class="filtri">${extra}${filtri}</nav>` : "";
}
function htmlCat(c) {
  const k = col(c);
  return `<div class="vista-cat" style="${stileCat(c)}">
    <div class="barretta${k.scuro ? " scuro" : ""}"><button class="tondo-s" data-az="indietro" aria-label="Indietro">${ico("indietro")}</button>
      <span class="b-ico">${ico(c.icona)}</span><strong>${esc(c.nome)}</strong><span class="spazio"></span>
      <button class="tondo-s" data-az="modcat" aria-label="Modifica sezione">${ico("altro")}</button></div>
    <header class="hero${k.scuro ? " scuro" : ""}">
      <div class="hero-bar"><button class="tondo" data-az="indietro" aria-label="Indietro">${ico("indietro")}</button>
        <button class="tondo" data-az="modcat" aria-label="Modifica sezione">${ico("altro")}</button></div>
      <div class="hero-ico">${ico(c.icona)}</div>
      <h1>${esc(c.nome)}</h1><p class="hero-stat">${esc(statistiche(c))}</p>
      <span class="hero-deco" aria-hidden="true">${ico(c.icona)}</span>
    </header>
    ${htmlFiltri(c)}
    <section class="voci entra" id="voci">${htmlVoci(c)}</section>
  </div>`;
}

function vociVisibili(c) {
  let vs = D.voci.filter((v) => v.cat === c.id && (filtro === "arch" ? v.arch : !v.arch));
  if (typeof filtro === "number") vs = vs.filter((v) => (v.stato || 0) === filtro);
  if (statiDi(c)) { const ord = { 1: 0, 0: 1, 2: 2 }; vs.sort((a, b) => ord[a.stato || 0] - ord[b.stato || 0] || b.mod - a.mod); }
  else vs.sort((a, b) => b.mod - a.mod);
  return vs;
}

function htmlVoci(c) {
  const vs = vociVisibili(c);
  if (!vs.length) {
    const arch = filtro === "arch", f = typeof filtro === "number";
    return `<div class="vuoto"><div class="v-ico">${ico(arch ? "archivio" : c.icona)}</div>
      <h3>${arch ? "L'archivio è vuoto" : f ? "Qui non c'è niente" : "Ancora niente qui"}</h3>
      <p>${arch ? "Scorri una scheda verso destra per archiviarla." : f ? "Cambia filtro qui sopra." : `Scrivi nella barra qui sotto: finisce dritto in ${esc(c.nome)}.`}</p></div>`;
  }
  return vs.map((v, i) => (c.tipo === "lista" ? htmlLista(v, c, i) : htmlCard(v, c, i))).join("");
}

function chipStato(v, st) {
  const s = v.stato || 0;
  return `<button class="stato s${s}" data-az="stato" aria-label="Stato: ${esc(st[s])}. Tocca per cambiare"><i></i><span>${esc(st[s])}</span></button>`;
}
function stelle(v, grandi = false) {
  return `<span class="stelle${grandi ? " grandi" : ""}">${[1, 2, 3, 4, 5].map((n) =>
    `<button data-az="voto" data-n="${n}" class="${n <= (v.voto || 0) ? "on" : ""}" aria-label="${n} stelle">${ico("stellapiena")}</button>`).join("")}</span>`;
}

function htmlCard(v, c, i = 0) {
  const st = statiDi(c);
  const corpo = c.tipo === "parole"
    ? `<div class="parola">${esc(v.titolo || "—")}</div>${v.testo ? `<div class="trad">${esc(v.testo)}</div>` : ""}`
    : c.tipo === "segreti" ? `<h3>${esc(titoloVoce(v))}</h3>${v.utente ? `<p class="c-sub">${esc(v.utente)}</p>` : ""}`
    : `<h3>${esc(titoloVoce(v))}</h3>${v.titolo && sottoTitolo(v) ? `<p class="c-sub">${esc(sottoTitolo(v))}</p>` : ""}`;
  const meta = [];
  if (st) meta.push(chipStato(v, st));
  if (c.tipo === "media" && (v.stato === 2 || v.voto)) meta.push(stelle(v));
  if (v.utente) meta.push(`<button class="chip-copia" data-az="copiacampo" data-c="utente">${ico("copia")}Utente</button>`);
  if (v.pass) meta.push(`<button class="chip-copia" data-az="copiacampo" data-c="pass">${ico("copia")}Password</button>`);
  (v.tag || []).slice(0, 3).forEach((t) => meta.push(`<span class="tag">#${esc(t)}</span>`));
  meta.push(`<span class="quando">${quando(v.mod)}</span>`);
  return `<article class="card" data-tipo="voce" data-id="${v.id}" data-k="${v.id}" style="--i:${i}">
    <div class="dietro"><span class="d-sx">${ico("archivio")}${v.arch ? "Ripristina" : "Archivia"}</span><span class="d-dx">Elimina${ico("cestino")}</span></div>
    <div class="card-in scorri"><div class="c-apri" data-az="apri">${corpo}</div><div class="c-meta">${meta.join("")}</div></div>
  </article>`;
}

function htmlLista(v, c, i = 0) {
  const da = v.righe.filter((r) => !r.f), fatte = v.righe.filter((r) => r.f), tot = v.righe.length;
  const perc = tot ? fatte.length / tot : 0;
  const aperto = presiAperti.has(v.id);
  return `<article class="lista" data-id="${v.id}" data-k="${v.id}" style="--i:${i}">
    <header class="l-testa">
      <div class="anello${tot && !da.length ? " pieno" : ""}"><svg viewBox="0 0 44 44"><circle class="a-fondo" cx="22" cy="22" r="18"/><circle class="a-su" cx="22" cy="22" r="18" pathLength="100" style="stroke-dashoffset:${100 - perc * 100}"/></svg><span>${tot && !da.length ? ico("check") : `${fatte.length}/${tot}`}</span></div>
      <div class="l-tit" data-az="apri"><h3>${esc(v.titolo || c.nome)}</h3><p>${da.length ? `${da.length} da spuntare` : tot ? "Tutto fatto, bravo!" : "Lista vuota"}</p></div>
      <button class="tondo-s piccolo" data-az="apri" aria-label="Modifica lista">${ico("penna")}</button>
    </header>
    <form class="agg-riga"><input placeholder="Aggiungi alla lista…" aria-label="Aggiungi alla lista" enterkeyhint="done" autocomplete="off"><button class="agg-piu" aria-label="Aggiungi">${ico("piu")}</button></form>
    <div class="righe">${da.map((r) => htmlRiga(v, r)).join("")}</div>
    ${fatte.length ? `<div class="presi${aperto ? " aperto" : ""}">
      <div class="p-testa"><button class="p-tit" data-az="presi">${ico("giu")}<span>Spuntate · ${fatte.length}</span></button><button class="p-togli" data-az="svuota">Togli dalla lista</button></div>
      <div class="p-corpo"><div class="righe">${fatte.map((r) => htmlRiga(v, r)).join("")}</div></div></div>` : ""}
  </article>`;
}
function htmlRiga(v, r) {
  return `<div class="riga-box${r.f ? " f" : ""}" data-tipo="riga" data-id="${v.id}" data-r="${r.id}" data-k="${r.id}">
    <div class="dietro"><span class="d-sx">${ico("check")}</span><span class="d-dx">${ico("cestino")}</span></div>
    <button class="riga scorri" data-az="spunta"><span class="cb"><svg viewBox="0 0 24 24"><path d="m5.5 12.5 4 4 9-9"/></svg></span><span class="txt"><span>${esc(r.t)}</span></span></button>
  </div>`;
}

/* ================= DISEGNARE ================= */
function render() {
  if (vista.n === "cat" && (!cat(vista.id) || (bloccata(vista.id) && !cassaAperta()))) vista = { n: "home" };
  document.body.classList.toggle("senza-mic", vista.n === "cat" && (bloccata(vista.id) || cat(vista.id).tipo === "segreti"));
  document.body.classList.toggle("in-cat", vista.n === "cat");
  if (vista.n === "cat") {
    const c = cat(vista.id);
    app.innerHTML = htmlCat(c);
    colori(c, { colore: c.colore }, c);
    $("#scrivi").placeholder = c.tipo === "lista" ? `Aggiungi a ${c.nome}…` : c.tipo === "segreti" ? "Nome del sito o dell'app…" : `Scrivi in ${c.nome}…`;
  } else {
    app.innerHTML = htmlHome();
    dopoHome();
    $("#scrivi").placeholder = "Scrivi qualcosa…";
  }
  aggiornaBarretta();
}
function rifai() {
  if (vista.n === "home") flip(app, ".cella[data-k]", () => { render(); });
  else {
    const c = cat(vista.id);
    if (!c) { render(); return; }
    flip(app, "#voci > [data-k]", () => {
      $("#voci").classList.remove("entra");   // l'ingresso animato c'è solo la prima volta
      $("#voci").innerHTML = htmlVoci(c);
      const hs = $(".hero-stat"); if (hs) hs.textContent = statistiche(c);
      const fl = $(".filtri"), nuovo = document.createElement("div");
      nuovo.innerHTML = htmlFiltri(c);
      const nf = $(".filtri", nuovo);
      if (fl && nf) fl.innerHTML = nf.innerHTML;
      else if (fl) fl.remove();
      else if (nf) $(".hero").after(nf);
    });
  }
}
function rifaiPresto(ms = 900) { clearTimeout(timerRifai); timerRifai = setTimeout(rifai, ms); }

let barrettaOn = null, scrollInAttesa = false;
function aggiornaBarretta() {
  scrollInAttesa = false;
  const b = $(".barretta"); if (!b) { barrettaOn = null; return; }
  const on = scrollY > 150;
  if (on !== barrettaOn || !b.classList.contains("on") === on) { b.classList.toggle("on", on); barrettaOn = on; }
}
addEventListener("scroll", () => { if (!scrollInAttesa) { scrollInAttesa = true; requestAnimationFrame(aggiornaBarretta); } }, { passive: true });

/* ================= NAVIGARE ================= */
async function apriCat(id, { senzaStrato = false } = {}) {
  if (!cat(id)) return;
  if (bloccata(id) && !(await sblocca(cat(id)))) return;
  scrollHome = scrollY;
  filtro = "tutti";
  transizione(() => { vista = { n: "cat", id }; render(); scrollTo(0, 0); });
  if (!senzaStrato) spingi({ tipo: "cat", id, chiudi: () => tornaHome() });
}
function tornaHome() {
  vista = { n: "home" };   // subito: la cassaforte non deve aspettare l'animazione
  transizione(() => { entrata = false; render(); scrollTo(0, scrollHome); });
  chiudiCassa();
}

/* ================= SCRIVERE DI GETTO ================= */
function mettiIn(catId, testo) {
  const c = catO(catId);
  const nuova = costruisciVoce(c, testo);
  if (nuova.testo && c.tipo !== "parole") nuova.stile = stileIncollato(testo, nuova.testo);   // se l'hai incollato, tiene i suoi colori
  const v = aggiungiA(c.id, nuova);
  salva();
  return v;
}
function aggiungiA(catId, voceNuova) {
  const c = catO(catId), ora = Date.now();
  if (c.tipo === "lista" && voceNuova.righe && voceNuova.righe.length) {
    const esiste = D.voci.filter((v) => v.cat === c.id && !v.arch).sort((a, b) => b.mod - a.mod)[0];
    if (esiste) { esiste.righe = esiste.righe.concat(voceNuova.righe); esiste.mod = ora; return esiste; }
  }
  const v = { id: uid(), cat: c.id, titolo: "", testo: "", righe: [], stato: 0, voto: 0, tag: [], arch: false, creata: ora, mod: ora, ...voceNuova };
  v.righe = (v.righe || []).map((r) => ({ id: r.id || uid(), t: r.t, f: !!r.f }));
  D.voci.push(v);
  return v;
}

let inAttesa = "";
function doveLaMetto(testo) {
  inAttesa = testo;
  const sug = suggerisci(D, testo);
  const prima = sug[0] ? cat(sug[0]) : null;
  const altre = D.cats.filter((c) => !prima || c.id !== prima.id);
  foglio(`<div class="dove">
    <h2 class="f-tit">Dove la metto?</h2>
    <blockquote class="citazione">${esc(testo.length > 300 ? testo.slice(0, 300) + "…" : testo)}</blockquote>
    ${prima ? `<button class="consigliata" data-az="casa" data-id="${prima.id}" style="${stileCat(prima)}"><span class="cs-ico">${ico(prima.icona)}</span>
      <span class="cs-t"><small>Ti consiglio</small><strong>${esc(prima.nome)}</strong></span>${ico("sposta", "cs-freccia")}</button>` : ""}
    <p class="f-sotto">${prima ? "Oppure scegli tu:" : "Scegli tu dove va:"}</p>
    <div class="scelte">${altre.map((c) => `<button class="scelta" data-az="casa" data-id="${c.id}" style="${stileCat(c)}"><span>${ico(c.icona)}</span>${esc(c.nome)}</button>`).join("")}</div>
    ${chiaveIA() && !(prima && prima.lock) ? `<button class="btn ia largo" data-az="ia1">${ico("scintilla")} Lascia fare all'IA</button>` : ""}
  </div>`);
}

async function nuovaIn(catId) {
  if (bloccata(catId) && !(await sblocca(cat(catId)))) return;
  const c = catO(catId);
  const v = aggiungiA(c.id, { titolo: c.tipo === "lista" ? "" : "" });
  salva();
  editor(v.id, true);
}
function sceltaNuova() {
  foglio(`<div class="dove"><h2 class="f-tit">Nuova… dove?</h2><div class="scelte grandi">${D.cats.map((c) =>
    `<button class="scelta" data-az="nuova-in" data-id="${c.id}" style="${stileCat(c)}"><span>${ico(c.icona)}</span>${esc(c.nome)}</button>`).join("")}</div></div>`);
}

const barra = $("#barra"), scrivi = $("#scrivi");
const CRESCE_DA_SOLO = CSS.supports("field-sizing", "content");   // il campo si allunga da sé, senza misurare la pagina
function altezzaBarra() { if (!CRESCE_DA_SOLO) { scrivi.style.height = "auto"; scrivi.style.height = Math.min(scrivi.scrollHeight, 140) + "px"; } barra.classList.toggle("pieno", !!scrivi.value.trim()); }
function pulisciBarra() { scrivi.value = ""; lungoBarra = 0; incollati = []; altezzaBarra(); }
scrivi.addEventListener("input", altezzaBarra);
let lungoBarra = 0, daMenu = false;
scrivi.addEventListener("paste", (e) => { ricordaIncollato(e); daMenu = true; });
scrivi.addEventListener("input", () => {
  const n = scrivi.value.length - lungoBarra; lungoBarra = scrivi.value.length;
  if (n >= 6 && !daMenu) recuperaStile(n, (p) => trovaPezzo(scrivi.value, p.testo) && incollati.push(p));
  daMenu = false;
});
scrivi.addEventListener("focus", () => barra.classList.add("attiva"));
scrivi.addEventListener("blur", () => barra.classList.remove("attiva"));
barra.addEventListener("submit", (e) => {
  e.preventDefault();
  const t = scrivi.value;   // così com'è: spazi e righe vuote compresi
  vibra(8);
  if (!t.trim()) { if (vista.n === "cat") nuovaQui(); else sceltaNuova(); return; }
  if (vista.n === "cat") aggiungiQui(t); else doveLaMetto(t);
});
// Aggiunge alla sezione aperta, scritto o dettato
function aggiungiQui(t) {
  const c = cat(vista.id);
  if (filtro !== "tutti") filtro = "tutti";
  const v = mettiIn(c.id, t);
  pulisciBarra();
  rifai();
  if (c.id === "progetti" || c.tipo === "segreti") { scrivi.blur(); editor(v.id); return; }   // un progetto nuovo si configura subito
  toast(c.tipo === "lista" ? "Aggiunto alla lista" : "Aggiunta", null);
  setTimeout(() => { const el = $(`[data-id="${v.id}"]`, app); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }, 80);
}
function nuovaQui() {
  const c = cat(vista.id);
  if (c.tipo === "lista") {
    const inp = $(".lista .agg-riga input", app);
    if (inp) { inp.focus(); return; }
  }
  nuovaIn(c.id);
}

/* ================= LETTURA DI UNA SCHEDA ================= */
// Una scheda già creata si apre così: solo da leggere. La matita porta all'editor.
function apriVoce(id) {
  const v = voce(id); if (!v) return;
  if (catO(v.cat).tipo === "lista") editor(id); else lettura(id);
}
function htmlLettura(v) {
  const c = catO(v.cat), st = statiDi(c), testo = v.testo || "";
  // se il testo comincia già con il titolo non lo scrivo due volte: lo metto solo in grande
  const vuoto = testo.match(/^\s*/)[0], prima = testo.slice(vuoto.length).split("\n")[0];
  const uguale = v.titolo && prima.trim() === v.titolo;
  const tagliato = /…$/.test(v.titolo) && testo.trimStart().startsWith(v.titolo.slice(0, -1));
  const finePrima = vuoto.length + prima.length;
  const corpo = uguale ? `${esc(vuoto)}<span class="le-prima">${htmlStile(testo, v.stile, vuoto.length, finePrima)}</span>${htmlStile(testo, v.stile, finePrima)}` : htmlStile(testo, v.stile);
  const meta = [];
  if (st) meta.push(`<span class="stato s${v.stato || 0}"><i></i><span>${esc(st[v.stato || 0])}</span></span>`);
  if (c.tipo === "media" && v.voto) meta.push(`<span class="le-voto" aria-label="Voto: ${v.voto} su 5">${"★".repeat(v.voto)}<i>${"★".repeat(5 - v.voto)}</i></span>`);
  (v.tag || []).forEach((t) => meta.push(`<span class="tag">#${esc(t)}</span>`));
  return `<div class="le-testa">
      <button class="tondo-s" data-az="chiudi" aria-label="Indietro">${ico("indietro")}</button>
      <span class="le-cat">${ico(c.icona)}<span>${esc(c.nome)}</span></span><span class="spazio"></span>
      ${c.tipo === "segreti" ? "" : `<button class="tondo-s" data-az="copiatesto" aria-label="Copia il testo">${ico("copia")}</button>`}
      <button class="tondo-s pieno" data-az="modificavoce" aria-label="Modifica">${ico("penna")}</button>
    </div>
    <article class="le${c.tipo === "parole" ? " le-parole" : ""}">
      ${!uguale && !tagliato && titoloVoce(v) ? `<h1 class="le-tit">${esc(v.titolo || (testo ? "" : "Senza titolo"))}</h1>` : ""}
      ${c.tipo === "segreti" ? htmlCampi(v) : ""}
      ${testo ? `<div class="le-testo">${corpo}</div>` : ""}
      <footer class="le-piede">${meta.length ? `<div class="le-meta">${meta.join("")}</div>` : ""}<p class="ed-info">Creata ${quando(v.creata)}${v.mod - v.creata > 60000 ? ` · modificata ${quando(v.mod)}` : ""}</p></footer>
    </article>`;
}
function htmlCampi(v) {
  return [["utente", "Utente o email"], ["pass", "Password"]].filter((x) => v[x[0]]).map(([k, n]) => `<div class="le-campo" data-id="${v.id}">
    <span><small>${n}</small><strong class="${k}">${k === "pass" ? "••••••••" : esc(v[k])}</strong></span>
    ${k === "pass" ? `<button class="tondo-s" data-az="vedicampo" aria-label="Mostra o nascondi la password">${ico("occhio")}</button>` : ""}
    <button class="tondo-s" data-az="copiacampo" data-c="${k}" aria-label="Copia ${k === "pass" ? "la password" : "l'utente"}">${ico("copia")}</button></div>`).join("");
}
function lettura(id) {
  const v = voce(id); if (!v) return;
  const f = foglio(htmlLettura(v), { alto: true, classe: "f-leggi", stile: stileCat(catO(v.cat)) });
  f.dataset.voce = id; f.dataset.lettura = "1";
}
// dopo una modifica, la lettura rimasta sotto mostra il testo nuovo
function aggiornaLettura(id) {
  const f = foglioInCima();
  if (!f || !f.dataset.lettura || f.dataset.voce !== id) return;
  const v = voce(id);
  if (!v) { chiudi(); return; }
  f.setAttribute("style", stileCat(catO(v.cat)));
  $(".f-corpo", f).innerHTML = htmlLettura(v);
}
// quanti fogli aperti, dall'alto, riguardano questa scheda (modifica, lettura…)
function fogliDi(id) {
  let n = 0;
  for (let i = strati.length - 1; i >= 0 && strati[i].tipo === "foglio" && strati[i].el.dataset.voce === id; i--) n++;
  return n;
}
async function copiaTesto(id) {
  const v = voce(id), c = catO(v.cat);
  const t = TESTUALI.includes(c.tipo) ? v.testo || v.titolo : [v.titolo, v.testo].filter(Boolean).join(c.tipo === "parole" ? " = " : "\n");
  copia(t, "Testo copiato");
}
async function copia(t, fatto) {
  try { await navigator.clipboard.writeText(t); vibra(10); toast(fatto); }
  catch {
    const a = document.createElement("textarea");
    a.value = t; a.style.cssText = "position:fixed;top:0;opacity:0"; document.body.appendChild(a); a.select();
    const ok = document.execCommand("copy"); a.remove();
    toast(ok ? fatto : "Non riesco a copiare: tieni premuto sul testo e scegli «Copia».");
  }
}

/* ================= EDITOR DI UNA SCHEDA ================= */
// Una pagina intera per scrivere: in alto la sezione e "Fatto", in basso gli strumenti (sopra la tastiera).
// Etichette, IA, archivio e cestino stanno dietro ai tre puntini: qui resta solo quello che scrivi.
function editor(id, nuova = false) {
  const v = voce(id); if (!v) return;
  const c = catO(v.cat), st = statiDi(c), testuale = TESTUALI.includes(c.tipo);
  const ricco = c.tipo !== "parole";   // qui il testo si può formattare
  const voceOk = !c.lock && c.tipo !== "segreti" && c.tipo !== "parole";
  const mic = voceOk ? `<button type="button" class="detta-qui" data-az="dettaqui">${ico("microfono")} Detta</button>` : "";
  const inizio = nuova ? -1 : v.mod;
  const sotto = foglioInCima(), daLettura = sotto && sotto.dataset.lettura && sotto.dataset.voce === id;
  const f = foglio(`<div class="ed ed-pg${testuale ? " testuale" : ""}">
    <div class="ed-testa">
      <button class="pill-cat" data-az="sposta" aria-label="Sezione: ${esc(c.nome)}. Tocca per spostare">${ico(c.icona)}<span>${esc(c.nome)}</span>${ico("giu")}</button>
      <span class="spazio"></span>${ricco ? htmlAnnulla() : ""}
      <button class="tondo-s liscio" data-az="dettagli" aria-label="Altro: etichette, archivia, elimina">${ico("altro")}</button>
      <button class="tondo-s pieno" data-az="chiudi" aria-label="Fatto">${ico("check")}</button>
    </div>
    <textarea class="ed-tit" id="e-t" rows="1" aria-label="Titolo" placeholder="${c.tipo === "parole" ? "Parola" : c.tipo === "lista" ? "Nome della lista" : c.tipo === "segreti" ? "Sito o app" : "Titolo"}">${esc(v.titolo)}</textarea>
    <div id="e-tag">${chipEtichette(v)}</div>
    ${c.tipo === "parole" ? `<input class="ed-trad" id="e-x" placeholder="Traduzione" value="${esc(v.testo)}" autocomplete="off">` : ""}
    ${c.tipo === "segreti" ? `<div class="ed-scheda">
      <div><label for="e-u">Utente o email</label><input id="e-u" value="${esc(v.utente || "")}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
      <div class="pw"><label for="e-p">Password</label><input id="e-p" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button type="button" class="tondo-s" data-az="vedipw" aria-label="Mostra o nascondi">${ico("occhio")}</button></div></div>` : ""}
    ${c.tipo === "lista" ? `<div class="lab-riga"><label class="ed-lab" for="e-r">Una cosa per riga</label>${mic}</div><textarea id="e-r" class="ed-righe" rows="3" placeholder="latte">${esc(v.righe.map((r) => r.t).join("\n"))}</textarea>` : ""}
    ${st ? `<div class="segmenti ed-stato" id="e-s" role="group" aria-label="Stato">${st.map((s, i) => `<button data-az="e-stato" data-i="${i}" class="${(v.stato || 0) === i ? "on" : ""}">${esc(s)}</button>`).join("")}</div>` : ""}
    ${c.tipo === "media" ? stelle(v, true) : ""}
    ${ricco ? `${testuale ? "" : `<span class="ed-lab">Note</span>`}<div class="ed-foglio"><div id="e-x" class="ricco" contenteditable="plaintext-only" role="textbox" aria-multiline="true" aria-label="${testuale ? "Testo" : "Note"}" data-vuoto="${c.tipo === "media" ? "Autore, trama, dove trovarlo…" : "Scrivi qui…"}" autocapitalize="sentences"></div>
      <div class="ed-avvio"><button type="button" class="detta-qui" data-az="incollaqui">${ico("incolla")} Incolla</button>${c.tipo === "lista" ? "" : mic}</div></div>` : ""}
  </div>`, { alto: true, classe: "f-leggi f-scrivi" + (daLettura ? " continua" : ""), stile: stileCat(c), chiusura: () => fineEditor(v.id, inizio) });
  f.dataset.voce = v.id;
  if (ricco) {
    // gli strumenti stanno fuori dalla parte che scorre, così restano sempre a portata di pollice
    const giu = document.createElement("div"); giu.className = "ed-giu";
    giu.innerHTML = htmlBarra() + (voceOk && c.tipo !== "lista" ? `<button type="button" class="ed-mic" data-az="dettaqui" aria-label="Detta con la voce">${ico("microfono")}</button>` : "");
    f.append(giu);
    attivaRicco($("#e-x", f), f, v);
    // dove il testo è solo una parte della scheda, gli strumenti arrivano quando tocchi le note
    if (!testuale) { giu.hidden = true; $("#e-x", f).addEventListener("focus", () => { giu.hidden = false; }); $("#e-x", f).addEventListener("blur", () => { giu.hidden = true; }); }
  }
  if (daLettura) $(".f-corpo", f).scrollTop = $(".f-corpo", sotto).scrollTop;   // riprendi da dove stavi leggendo
  if (c.tipo === "segreti") $("#e-p", f).value = v.pass || "";
  const tit = $("#e-t", f), righe = $("#e-r", f);
  const cresce = (el) => { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
  if (!CRESCE_DA_SOLO) for (const el of [tit, righe]) if (el) { cresce(el); el.addEventListener("input", () => cresce(el)); }
  tit.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const x = $("#e-u, #e-x, #e-r", f); if (x) x.focus(); } });
  // incollo una nota intera nel titolo vuoto: la prima riga fa da titolo, il resto va sotto con i suoi colori
  tit.addEventListener("paste", (e) => {
    const x = $("#e-x", f); if (!x || !x.ricco || !testuale || tit.value.trim() || v.testo) return;
    const p = leggiAppunti(e.clipboardData.getData("text/plain"), e.clipboardData.getData("text/html"));
    const da = p.testo.search(/\S/), capo = p.testo.indexOf("\n", da);
    if (da < 0 || capo < 0 || capo - da > 90 || !p.testo.slice(capo).trim()) return;
    e.preventDefault();
    const resto = capo + p.testo.slice(capo).search(/\S/);
    tit.value = p.testo.slice(da, capo).trim(); if (!CRESCE_DA_SOLO) cresce(tit);
    x.ricco.incolla({ ...p, testo: p.testo.slice(resto), lettere: p.lettere.slice(resto) });
  });
  f.addEventListener("input", (e) => { const scrivo = () => leggiEditor(f, v); if (e.isTrusted) scritturaPresto(scrivo); else { scrivo(); } });
  if (nuova) fuocoDopo(f, c.tipo === "lista" ? righe : tit);
}
const chipEtichette = (v) => (v.tag || []).map((t) => `<button class="tag" data-az="dettagli">#${esc(t)}</button>`).join("");

// I tre puntini dell'editor
function dettagli() {
  const ed = foglioInCima(), v = voce(ed.dataset.voce), c = catO(v.cat);
  const f = foglio(`<div class="ed-altro">
    <label class="ed-lab" for="e-g">Etichette, separate da una virgola</label><input id="e-g" class="campo" placeholder="es. regalo, estate" value="${esc((v.tag || []).join(", "))}" autocomplete="off" autocapitalize="off">
    <div class="ed-voci">
      ${chiaveIA() && !c.lock && c.tipo !== "segreti" ? `<button class="riga-imp" data-az="iaeditor"><span>${ico("scintilla")} ${TESTUALI.includes(c.tipo) ? "Titolo ed etichette con l'IA" : "Sistema con l'IA"}</span></button>` : ""}
      <button class="riga-imp" data-az="sposta"><span>${ico("sposta")} Sposta in un'altra sezione</span></button>
      <button class="riga-imp" data-az="archivia"><span>${ico("archivio")} ${v.arch ? "Ripristina" : "Archivia"}</span></button>
      <button class="riga-imp pericolo" data-az="elimina"><span>${ico("cestino")} Elimina</span></button>
    </div>
    <p class="ed-info">Creata ${quando(v.creata)}${v.mod - v.creata > 60000 ? ` · modificata ${quando(v.mod)}` : ""}</p></div>`, { stile: stileCat(c) });
  f.dataset.voce = v.id;
  $("#e-g", f).addEventListener("input", (e) => {
    v.tag = e.target.value.split(",").map((t) => t.trim().toLowerCase().replace(/^#/, "")).filter(Boolean).slice(0, 8);
    v.mod = Date.now(); salva(); $("#e-tag", ed).innerHTML = chipEtichette(v);
  });
}

function leggiEditor(f, v) {
  v.titolo = $("#e-t", f).value.replace(/\s*\n\s*/g, " ").trim();
  const x = $("#e-x", f); if (x && x.ricco) Object.assign(v, x.ricco.valore());   // il testo resta come lo scrivi, lo stile sta a parte
  else if (x) { v.testo = x.value.trim(); v.stile = []; }
  const u = $("#e-u", f); if (u) { v.utente = u.value.trim(); v.pass = $("#e-p", f).value; }
  const r = $("#e-r", f);
  if (r) {
    const vecchie = new Map(v.righe.map((q) => [q.t, q]));
    v.righe = r.value.split("\n").map((t) => t.trim()).filter(Boolean).map((t) => { const q = vecchie.get(t); vecchie.delete(t); return q || { id: uid(), t, f: false }; });
  }
  v.mod = Date.now();
  salva();
}

function fineEditor(id, inizio) {
  fissaScrittura();
  const v = voce(id);
  if (v && !v.titolo && !v.testo && !v.righe.length && !v.utente && !v.pass) { D.voci = D.voci.filter((x) => x !== v); salva(); }
  richiudi();
  if (v && v.mod === inizio) return;   // hai solo guardato: niente da ridisegnare
  setTimeout(() => aggiornaLettura(id), 0);
  rifaiDopo();
}
// La lista sotto si ridisegna quando il foglio ha finito di scendere, così l'animazione non inciampa
let daRifare = false;
function rifaiDopo() {
  setTimeout(() => { if (stratoIn("foglio")) daRifare = true; else rifai(); }, 380);
}
addEventListener("popstate", () => { if (daRifare && !stratoIn("foglio")) { daRifare = false; rifaiDopo(); } });

function spostaVoce(v, nuovaCat) {
  const da = catO(v.cat), a = catO(nuovaCat);
  if (da.id === a.id) return;
  if (da.tipo === "segreti" && a.tipo !== "segreti") {
    const note = v.testo;
    v.testo = [v.utente && "Utente: " + v.utente, v.pass && "Password: " + v.pass, note].filter(Boolean).join("\n");
    const salto = v.testo.length - note.length; v.stile = (v.stile || []).map(([da, n, s]) => [da + salto, n, s]);
    delete v.utente; delete v.pass;
  }
  if (a.tipo === "lista" && da.tipo !== "lista" && !v.righe.length) {
    const linee = [v.titolo, ...v.testo.split("\n")].map((t) => t.trim()).filter(Boolean);
    v.righe = linee.map((t) => ({ id: uid(), t, f: false })); v.titolo = ""; v.testo = ""; v.stile = [];
  } else if (da.tipo === "lista" && a.tipo !== "lista" && v.righe.length) {
    v.testo = [v.testo, ...v.righe.map((r) => (r.f ? "✓ " : "") + r.t)].filter(Boolean).join("\n");
    if (!v.titolo) v.titolo = da.nome;
    v.righe = [];
  }
  if (v.stato > 0 && !STATI_TIPO[a.tipo]) v.stato = 0;
  v.cat = a.id; v.mod = Date.now();
  salva();
}

/* ================= SEZIONI: crea e modifica ================= */
let ec = null;   // la sezione che si sta modificando (copia)
function coloreLibero() {
  const usati = new Set(D.cats.map((c) => c.colore));
  return Object.keys(COLORI).find((k) => !usati.has(k)) || Object.keys(COLORI)[D.cats.length % 12];
}
function editorCat(id) {
  const c0 = id ? cat(id) : null;
  ec = c0 ? { ...clona(c0), stati: statiDi(c0) ? [...statiDi(c0)] : null } : { id: null, nome: "", tipo: "lista", colore: coloreLibero(), icona: "stella", size: "half", hidden: false, stati: null };
  const nuova = !c0;
  foglio(`<div class="ec">
    <h2 class="f-tit">${nuova ? "Nuova sezione" : "Modifica sezione"}</h2>
    <div class="ec-anteprima" id="ec-prev"></div>
    <label class="ed-lab" for="ec-n">Nome</label>
    <input id="ec-n" class="campo" maxlength="28" value="${esc(ec.nome)}" placeholder="Es. Ricette, Regali, Musica…" autocomplete="off">
    ${nuova ? `<label class="ed-lab">Che cosa ci metti dentro</label><div class="tipi">${Object.entries(TIPI).map(([k, t]) =>
      `<button class="tipo${k === ec.tipo ? " on" : ""}" data-az="ec-tipo" data-k="${k}">${ico(t.ico)}<span><strong>${esc(t.nome)}</strong><small>${esc(t.desc)}</small></span></button>`).join("")}</div>`
      : `<p class="ed-info">Tipo: ${esc(TIPI[ec.tipo].nome)}</p>`}
    <label class="ed-lab">Colore</label>
    <div class="palette">${Object.entries(COLORI).map(([k, v]) => `<button class="${k === ec.colore ? "on" : ""}" data-az="ec-col" data-k="${k}" style="--a:${v.a};--b:${v.b}" aria-label="${v.nome}"></button>`).join("")}</div>
    <label class="ed-lab">Simbolo</label>
    <div class="simboli">${ICONE_CAT.map((n) => `<button class="${n === ec.icona ? "on" : ""}" data-az="ec-ico" data-k="${n}" aria-label="${n}">${ico(n)}</button>`).join("")}</div>
    <label class="ed-lab">Larghezza nella home</label>
    <div class="segmenti" id="ec-dim"><button data-az="ec-dim" data-k="half" class="${ec.size === "half" ? "on" : ""}">${ico("meta")} Metà riga</button><button data-az="ec-dim" data-k="full" class="${ec.size === "full" ? "on" : ""}">${ico("intera")} Riga intera</button></div>
    <div id="ec-stati"></div>
    <button class="btn pri largo grande" data-az="ec-salva">${nuova ? "Crea la sezione" : "Salva"}</button>
    ${!nuova && id !== "sparse" ? `<button class="btn sec largo" style="margin-top:10px" data-az="ec-blocco">${ico("lucchetto")} ${c0.lock ? "Togli il blocco" : "Blocca la sezione"}</button>
    <button class="btn rosso-t largo" data-az="ec-elimina">${ico("cestino")} Elimina la sezione</button>` : ""}
  </div>`, { alto: true, classe: "f-ec" });
  $("#ec-n").addEventListener("input", (e) => { ec.nome = e.target.value; ecAnteprima(); });
  ecStati(); ecAnteprima();
}
function ecAnteprima() {
  const f = foglioInCima(); if (!f) return;
  f.setAttribute("style", stileCat(ec));
  $("#ec-prev", f).innerHTML = `<div class="griglia mini">${htmlTile({ ...ec, id: ec.id || "anteprima", nome: ec.nome || "Nuova sezione" }, 0, { finto: true })}</div>`;
}
function ecStati() {
  const box = $("#ec-stati"); if (!box) return;
  if (!STATI_TIPO[ec.tipo]) { box.innerHTML = ""; return; }
  const st = ec.stati && ec.stati.length === 3 ? ec.stati : STATI_TIPO[ec.tipo];
  box.innerHTML = `<label class="ed-lab">I tre passaggi</label><div class="tre">${st.map((s, i) => `<input class="campo" data-i="${i}" value="${esc(s)}" maxlength="20">`).join(`<span>${ico("sposta")}</span>`)}</div>`;
  $$("input", box).forEach((inp) => inp.addEventListener("input", () => { ec.stati = $$("input", box).map((x) => x.value.trim() || STATI_TIPO[ec.tipo][+x.dataset.i]); }));
}
function salvaCat() {
  const nome = (ec.nome || "").trim();
  if (!nome) { toast("Dai un nome alla sezione"); $("#ec-n").focus(); return; }
  const dati = { nome, colore: ec.colore, icona: ec.icona, size: ec.size };
  let id = ec.id;
  if (id) {
    Object.assign(cat(id), dati);
    if (STATI_TIPO[cat(id).tipo]) cat(id).stati = ec.stati && ec.stati.length === 3 ? ec.stati : STATI_TIPO[cat(id).tipo];
  } else {
    id = uid();
    const nuova = { id, tipo: ec.tipo, hidden: false, lock: ec.tipo === "segreti", ...dati };
    if (STATI_TIPO[ec.tipo]) nuova.stati = ec.stati && ec.stati.length === 3 ? ec.stati : clona(STATI_TIPO[ec.tipo]);
    let dopo = -1;
    D.cats.forEach((c, i) => { if (!c.hidden) dopo = i; });
    D.cats.splice(dopo + 1, 0, nuova);   // dopo l'ultima sezione visibile
  }
  salva(); vibra(10);
  chiudi(1, () => {
    if (vista.n === "cat") { transizione(() => render()); return; }
    rifai();
    pulsa(id);
  });
}
async function eliminaCat(id) {
  const c = cat(id), n = D.voci.filter((v) => v.cat === id).length;
  if (c.lock && D.cassa) { toast("Prima togli il blocco: così vedi cosa c'è dentro.", null, null, 5000); return; }
  const ok = await chiedi(`Eliminare «${c.nome}»?`, n ? `Le sue ${n} schede non si perdono: le sposto in «${catO("sparse").nome}».` : "La sezione è vuota.", { si: "Elimina", pericolo: true });
  if (!ok) return;
  D.voci.forEach((v) => { if (v.cat === id) v.cat = "sparse"; });
  D.cats = D.cats.filter((x) => x.id !== id);
  salva();
  const i = strati.findIndex((s) => s.tipo === "cat" && s.id === id);
  const quanti = i >= 0 ? strati.length - i : 1;
  chiudi(quanti, () => { vista = { n: "home" }; render(); toast(`«${c.nome}» eliminata`); });
}

function pulsa(id) {
  const el = $(`.cella[data-id="${id}"] .tile`, app);
  if (!el || pocoMoto()) return;
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 600, easing: MOLLA });
}

/* ================= HOME: personalizza ================= */
function entraModifica() {
  if (inModifica) return;
  inModifica = true; vibra(14);
  spingi({ tipo: "modifica", chiudi: () => { inModifica = false; flip(app, ".cella[data-k]", render); } });
  flip(app, ".cella[data-k]", render);
}
function spostaCat(id, dove) {
  const c = cat(id), i = D.cats.indexOf(c);
  D.cats.splice(i, 1);
  if (dove === "cima") D.cats.unshift(c); else D.cats.push(c);
  salva();
}
function azioniTile(id) {
  const c = cat(id); if (!c) return;
  vibra(14);
  foglio(`<div class="at">
    <div class="at-testa"><span class="at-ico">${ico(c.icona)}</span><div><h2>${esc(c.nome)}</h2><p>${esc(TIPI[c.tipo].nome)}</p></div></div>
    <div class="menu">
      ${c.hidden ? "" : `<button data-az="at-cima">${ico("cima")}<span>Fissa in cima</span></button>
      <button data-az="at-fondo">${ico("fondo")}<span>Sposta in fondo</span></button>
      <div class="menu-riga">${ico("intera")}<span>Larghezza</span><div class="segmenti mini"><button data-az="at-dim" data-k="half" class="${c.size === "half" ? "on" : ""}">Metà</button><button data-az="at-dim" data-k="full" class="${c.size === "full" ? "on" : ""}">Intera</button></div></div>`}
      <button data-az="at-nascondi">${ico(c.hidden ? "occhio" : "nascosto")}<span>${c.hidden ? "Rimetti nella home" : "Nascondi dalla home"}</span></button>
      ${id === "sparse" ? "" : `<button data-az="at-blocco">${ico("lucchetto")}<span>${c.lock ? "Togli il blocco" : "Blocca con password o impronta"}</span></button>`}
      <button data-az="at-modifica">${ico("penna")}<span>Nome, colore e simbolo…</span></button>
      ${inModifica ? "" : `<button data-az="at-personalizza">${ico("griglia")}<span>Personalizza tutta la home</span></button>`}
    </div></div>`, { stile: stileCat(c), classe: "f-at" }).dataset.cat = id;
}
function dopoAzioneTile(muta) {
  chiudi(1, () => { muta(); salva(); flip(app, ".cella[data-k]", render); });
}

/* --- trascinare i riquadri --- */
let drag = null;
function iniziaDrag(e, maniglia) {
  const cella = maniglia.closest(".cella");
  if (!cella || !cella.parentElement.matches("#griglia")) return;
  e.preventDefault();
  const r = cella.getBoundingClientRect();
  drag = { cella, griglia: cella.parentElement, id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, x: e.clientX, y: e.clientY, pausa: 0 };
  try { maniglia.setPointerCapture(e.pointerId); } catch { /* niente */ }
  cella.classList.add("trascina");
  vibra(16);
  posizionaDrag();
  drag.raf = requestAnimationFrame(scorriDrag);
}
function posizionaDrag() {
  const c = drag.cella;
  c.style.transform = "none";
  const r = c.getBoundingClientRect();
  c.style.transform = `translate(${drag.x - drag.ox - r.left}px, ${drag.y - drag.oy - r.top}px)`;
}
function controllaScambio() {
  if (Date.now() < drag.pausa) return;
  const altre = $$(".cella[data-id]", drag.griglia).filter((x) => x !== drag.cella);
  const sopra = altre.find((x) => { const r = x.getBoundingClientRect(); return drag.x > r.left && drag.x < r.right && drag.y > r.top && drag.y < r.bottom; });
  if (!sopra) return;
  const tutte = $$(".cella[data-id]", drag.griglia), iD = tutte.indexOf(drag.cella), iS = tutte.indexOf(sopra);
  flip(drag.griglia, ".cella[data-id]:not(.trascina)", () => { if (iD < iS) sopra.after(drag.cella); else sopra.before(drag.cella); });
  posizionaDrag();
  drag.pausa = Date.now() + 260;
  vibra(6);
}
function scorriDrag() {
  if (!drag) return;
  const v = drag.y < 90 ? -10 : drag.y > innerHeight - 140 ? 10 : 0;
  if (v) { scrollBy(0, v); posizionaDrag(); controllaScambio(); }
  drag.raf = requestAnimationFrame(scorriDrag);
}
document.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.x = e.clientX; drag.y = e.clientY;
  posizionaDrag(); controllaScambio();
});
function fineDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  drag.x = e.clientX; drag.y = e.clientY; drag.pausa = 0;
  controllaScambio();
  const d = drag; drag = null;
  cancelAnimationFrame(d.raf);
  const da = d.cella.style.transform;
  d.cella.style.transform = "";
  d.cella.classList.remove("trascina");
  if (!pocoMoto()) d.cella.animate([{ transform: da }, { transform: "none" }], { duration: 380, easing: MOLLA });
  const ordine = $$(".cella[data-id]", d.griglia).map((x) => x.dataset.id);
  D.cats = [...ordine.map(cat), ...D.cats.filter((c) => c.hidden)];
  salva(); vibra(8); bloccaClick(300);
}
document.addEventListener("pointerup", fineDrag);
document.addEventListener("pointercancel", fineDrag);

/* --- tenere premuto su un riquadro --- */
let premi = null;
document.addEventListener("pointerdown", (e) => {
  const man = e.target.closest(".c-man");
  if (man && inModifica) { iniziaDrag(e, man); return; }
  const tile = e.target.closest(".tile[data-az]");
  if (!tile || inModifica || e.button > 0) return;
  premi = { x: e.clientX, y: e.clientY, t: setTimeout(() => { premi = null; bloccaClick(700); azioniTile(tile.closest(".cella").dataset.id); }, 480) };
});
const lascia = () => { if (premi) { clearTimeout(premi.t); premi = null; } };
document.addEventListener("pointermove", (e) => { if (premi && Math.hypot(e.clientX - premi.x, e.clientY - premi.y) > 10) lascia(); });
document.addEventListener("pointerup", lascia);
document.addEventListener("pointercancel", lascia);
addEventListener("scroll", lascia, { passive: true });
document.addEventListener("contextmenu", (e) => { if (e.target.closest(".tile, .riga, .card-in")) e.preventDefault(); });

/* ================= LISTE ================= */
function aggiornaAnello(v) {
  const el = $(`.lista[data-id="${v.id}"]`, app); if (!el) return;
  const tot = v.righe.length, fatte = v.righe.filter((r) => r.f).length;
  $(".a-su", el).style.strokeDashoffset = 100 - (tot ? (fatte / tot) * 100 : 0);
  const pieno = tot && fatte === tot;
  $(".anello", el).classList.toggle("pieno", !!pieno);
  $(".anello span", el).innerHTML = pieno ? ico("check") : `${fatte}/${tot}`;
  $(".l-tit p", el).textContent = tot - fatte ? `${tot - fatte} da spuntare` : tot ? "Tutto fatto, bravo!" : "Lista vuota";
  const hs = $(".hero-stat"); if (hs) hs.textContent = statistiche(catO(v.cat));
}
function rifaiLista(id) {
  const v = voce(id), el = $(`.lista[data-id="${id}"]`, app);
  if (!el || !v) return;
  const fuoco = document.activeElement && el.contains(document.activeElement) && document.activeElement.matches("input") ? document.activeElement.value : null;
  flip($("#voci"), ".riga-box", () => { el.outerHTML = htmlLista(v, catO(v.cat)); });
  if (fuoco !== null) { const inp = $(`.lista[data-id="${id}"] .agg-riga input`, app); if (inp) { inp.value = fuoco; inp.focus(); } }
}
function spunta(box) {
  const v = voce(box.dataset.id); if (!v) return;
  const r = v.righe.find((x) => x.id === box.dataset.r); if (!r) return;
  r.f = !r.f; v.mod = Date.now(); salva();
  box.classList.toggle("f", r.f);
  vibra(r.f ? 10 : 6);
  aggiornaAnello(v);
  if (r.f && v.righe.every((x) => x.f)) {
    const a = $(`.lista[data-id="${v.id}"] .anello`, app);
    if (a) { const q = a.getBoundingClientRect(), k = col(catO(v.cat)); coriandoli(q.left + q.width / 2, q.top + q.height / 2, [k.a, k.b, "#ffffff", "#FFD54A"]); }
    vibra([12, 60, 18]);
  }
  clearTimeout(timerListe.get(v.id));
  timerListe.set(v.id, setTimeout(() => rifaiLista(v.id), 800));
}

/* ================= ELIMINARE / ARCHIVIARE (con Annulla) ================= */
function eliminaVoce(v, el) {
  const i = D.voci.indexOf(v); if (i < 0) return;
  D.voci.splice(i, 1); salva(); vibra(12);
  const fatto = () => rifai();
  if (el) collassa(el, fatto); else fatto();
  toast("Scheda eliminata", "Annulla", () => conSblocco(v.cat, () => { D.voci.splice(Math.min(i, D.voci.length), 0, v); salva(); rifai(); }));
}
function archiviaVoce(v, el) {
  v.arch = !v.arch; salva(); vibra(10);
  const fatto = () => rifai();
  if (el) collassa(el, fatto); else fatto();
  toast(v.arch ? "Archiviata" : "Rimessa tra le attive", "Annulla", () => conSblocco(v.cat, () => { const x = voce(v.id) || v; x.arch = !x.arch; salva(); rifai(); }));
}
function azioneScorri(par, dir) {
  if (par.dataset.tipo === "voce") {
    const v = voce(par.dataset.id); if (!v) return;
    if (dir === "destra") archiviaVoce(v, par); else eliminaVoce(v, par);
  } else if (par.dataset.tipo === "riga") {
    const v = voce(par.dataset.id); if (!v) return;
    if (dir === "destra") {
      $(".riga", par).style.transform = "";
      par.classList.remove("oltre", "scorrendo");
      spunta(par);
    } else {
      const i = v.righe.findIndex((r) => r.id === par.dataset.r); if (i < 0) return;
      const [r] = v.righe.splice(i, 1); v.mod = Date.now(); salva(); vibra(10);
      collassa(par, () => { par.remove(); aggiornaAnello(v); });
      toast(`«${r.t}» tolto`, "Annulla", () => conSblocco(v.cat, () => { const x = voce(v.id) || v; x.righe.splice(i, 0, r); salva(); rifaiLista(x.id); aggiornaAnello(x); }));
    }
  }
}

/* ================= CERCA ================= */
function evidenzia(testo, q) {
  if (!q) return esc(testo);
  const low = testo.toLowerCase(), ql = q.toLowerCase();
  let out = "", i = 0, j;
  while ((j = low.indexOf(ql, i)) >= 0) { out += esc(testo.slice(i, j)) + "<mark>" + esc(testo.slice(j, j + q.length)) + "</mark>"; i = j + q.length; }
  return out + esc(testo.slice(i));
}
function cerca() {
  const f = foglio(`<div class="cerca"><div class="cerca-box">${ico("cerca")}<input id="q" type="search" placeholder="Cerca in tutte le note" autocomplete="off" enterkeyhint="search"></div>
    <div id="ris" class="ris"><p class="ris-vuoto">Titoli, testi, liste, etichette…</p></div></div>`, { alto: true });
  const q = $("#q", f);
  fuocoDopo(foglioInCima(), q);
  const cerca = () => {
    const t = q.value.trim(), tl = t.toLowerCase();
    if (!t) { $("#ris", f).innerHTML = `<p class="ris-vuoto">Titoli, testi, liste, etichette…</p>`; return; }
    const trovate = D.voci.filter((v) => [v.titolo, v.testo, v.tag.join(" "), v.righe.map((r) => r.t).join(" ")].join(" ").toLowerCase().includes(tl))
      .sort((a, b) => (a.arch - b.arch) || b.mod - a.mod).slice(0, 50);
    $("#ris", f).innerHTML = trovate.length ? trovate.map((v) => {
      const c = catO(v.cat);
      const riga = v.righe.find((r) => r.t.toLowerCase().includes(tl));
      let sotto = riga ? riga.t : v.testo && v.testo.toLowerCase().includes(tl) ? v.testo : "";
      if (sotto.length > 90) { const p = Math.max(0, sotto.toLowerCase().indexOf(tl) - 30); sotto = (p ? "…" : "") + sotto.slice(p, p + 90) + "…"; }
      return `<button class="rec" data-az="apri" data-id="${v.id}" style="${stileCat(c)}"><span class="rec-ico">${ico(c.icona)}</span>
        <span class="rec-t"><strong>${evidenzia(titoloVoce(v), t)}</strong><small>${esc(c.nome)}${v.arch ? " · archiviata" : ""}${sotto ? " · " + evidenzia(sotto, t) : ""}</small></span></button>`;
    }).join("") : `<p class="ris-vuoto">Niente con «${esc(t)}».</p>`;
  };
  q.addEventListener("input", cerca);
}

/* ================= RIPASSO DELLE PAROLE ================= */
let rip = null;
function ripasso(c) {
  const carte = D.voci.filter((v) => v.cat === c.id && !v.arch && v.stato !== 2).sort(() => Math.random() - 0.5).slice(0, 20);
  if (!carte.length) { toast("Non ci sono parole da ripassare"); return; }
  rip = { c, carte, i: 0, giuste: 0 };
  foglio(`<div class="ripasso" id="rip"></div>`, { alto: true, stile: stileCat(c), classe: "f-rip", chiusura: () => { rip = null; setTimeout(rifai, 50); } });
  disegnaRipasso();
}
function disegnaRipasso() {
  const box = $("#rip"); if (!box || !rip) return;
  const { carte, i } = rip;
  if (i >= carte.length) {
    box.innerHTML = `<div class="rip-fine"><div class="rip-grande">${rip.giuste}/${carte.length}</div><h2 class="f-tit">${rip.giuste === carte.length ? "Perfetto!" : "Ripasso finito"}</h2>
      <p class="f-testo">Le parole che sapevi sono salite di un passo.</p><button class="btn pri largo grande" data-az="chiudi">Fine</button></div>`;
    if (rip.giuste === carte.length) { const r = box.getBoundingClientRect(); coriandoli(r.left + r.width / 2, r.top + 120, [col(rip.c).a, col(rip.c).b, "#fff"]); }
    return;
  }
  const v = carte[i];
  box.innerHTML = `<div class="rip-barra"><span style="width:${(i / carte.length) * 100}%"></span></div><p class="rip-conto">${i + 1} di ${carte.length}</p>
    <button class="carta-r" data-az="gira"><span class="faccia fronte"><small>Che cosa vuol dire?</small><strong>${esc(v.titolo)}</strong><em>tocca per girare</em></span>
      <span class="faccia retro"><small>${esc(v.titolo)}</small><strong>${esc(v.testo || "(nessuna traduzione scritta)")}</strong></span></button>
    <div class="rip-bottoni"><button class="btn sec" data-az="nonso">Ancora no</button><button class="btn pri" data-az="so">La so!</button></div>`;
}

/* ================= IMPOSTAZIONI E COPIE ================= */
function puoCondividere() {
  try { return !!(navigator.canShare && navigator.canShare({ files: [new File(["{}"], "prova.txt", { type: "text/plain" })] })); } catch { return false; }
}
function impostazioni() {
  const k = chiaveIA();
  const ultima = PREF.ultimaCopia ? `Ultima copia: ${quando(PREF.ultimaCopia)}.` : "Non hai ancora salvato nessuna copia.";
  foglio(`<div class="imp">
    <h2 class="f-tit">Impostazioni</h2>
    <div class="gruppo"><h4>Aspetto</h4>
      <div class="riga-imp"><span>${ico("luna")} Tema</span><div class="segmenti mini">${[["auto", "Auto"], ["notte", "Scuro"], ["giorno", "Chiaro"]].map(([v, n]) => `<button data-az="tema" data-k="${v}" class="${PREF.tema === v ? "on" : ""}">${n}</button>`).join("")}</div></div>
      <div class="riga-imp"><span>${ico("vibra")} Vibrazione al tocco</span><button class="interr${PREF.vibra ? " on" : ""}" data-az="vibra" role="switch" aria-checked="${PREF.vibra}" aria-label="Vibrazione"></button></div>
      <button class="riga-imp freccia" data-az="personalizza">${ico("griglia")}<span>Personalizza la home</span>${ico("indietro", "giro")}</button>
    </div>
    <div class="gruppo"><h4>Sezioni bloccate</h4>
      ${D.cassa ? `<p class="nota-imp">Il contenuto è cifrato, anche nelle copie di sicurezza: per leggerlo serve la password. Si richiudono da sole quando esci.</p>
      <div class="riga-imp"><span>${ico("impronta")} Apri con l'impronta</span><button class="interr${impronta() ? " on" : ""}" data-az="impronta" role="switch" aria-checked="${!!impronta()}" aria-label="Apri con l'impronta"></button></div>
      <button class="riga-imp freccia" data-az="cambiapw">${ico("chiave")}<span>Cambia password</span>${ico("indietro", "giro")}</button>`
      : `<p class="nota-imp">La password la scegli la prima volta che apri una sezione bloccata, come Credenziali. Per bloccarne un'altra, tieni premuto il suo riquadro nella home.</p>`}
    </div>
    <div class="gruppo"><h4>Copia e ripristino</h4>
      <p class="nota-imp">Le tue note stanno solo su questo telefono. Salva ogni tanto una copia: ti serve se cambi telefono o se cancelli i dati di Chrome. ${esc(ultima)}</p>
      <button class="riga-imp freccia due-righe" data-az="esporta">${ico("scarica")}<span>Scarica una copia<small>Un file con tutte le tue schede, nei Download</small></span>${ico("indietro", "giro")}</button>
      ${puoCondividere() ? `<button class="riga-imp freccia due-righe" data-az="condividi">${ico("condividi")}<span>Manda una copia a…<small>Drive, email o un'altra app</small></span>${ico("indietro", "giro")}</button>` : ""}
      <button class="riga-imp freccia due-righe" data-az="importa">${ico("carica")}<span>Ripristina da una copia<small>Scegli un file scaricato prima</small></span>${ico("indietro", "giro")}</button>
      <button class="riga-imp freccia due-righe pericolo" data-az="azzera">${ico("annulla")}<span>Ripristina l'app da zero<small>Cancella tutto e ricomincia come nuova</small></span>${ico("indietro", "giro")}</button>
      <input type="file" id="file" hidden>
    </div>
    <div class="gruppo"><h4>Intelligenza artificiale</h4>
      ${k ? `<p class="nota-imp"><b class="ok">${ico("check")} Collegata</b> (chiave ${esc(chiaveCorta())}). Il testo parte verso Google solo quando premi un pulsante con ${ico("scintilla", "in-linea")} o quando detti a voce. Le sezioni bloccate non partono mai.</p>
        <button class="btn rosso-t largo" data-az="scollega">Scollega l'IA</button>`
      : `<p class="nota-imp">Facoltativa. Con l'IA, quello che scrivi di getto diventa una scheda ordinata e finisce nella sezione giusta. Serve una chiave gratuita di Google: apri <b>aistudio.google.com/apikey</b>, creala e incollala qui. Resta solo su questo telefono.</p>
        <input id="k" class="campo" placeholder="Incolla qui la chiave (AQ.… o AIza…)" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button class="btn pri largo" data-az="collega">${ico("chiave")} Collega</button>`}
    </div>
    <button class="riga-imp freccia" data-az="provaincolla">${ico("incolla")}<span>Non incolla i colori? Prova qui</span></button>
    <p class="versione">Note · versione 12 · ${D.voci.length} ${D.voci.length === 1 ? "scheda" : "schede"} in ${D.cats.length} sezioni</p>
  </div>`, { alto: true });
  $("#file").addEventListener("change", (e) => { const fl = e.target.files[0]; e.target.value = ""; ripristina(fl); });
}

function fileCopia(ext) {
  const testo = JSON.stringify({ app: "Note", salvata: new Date().toISOString(), ...datiPubblici() }, null, 1);
  const nome = `note-copia-${new Date().toISOString().slice(0, 10)}.${ext}`;
  return { testo, nome };
}
function esporta() {
  const { testo, nome } = fileCopia("json");
  const blob = new Blob([testo], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  PREF.ultimaCopia = Date.now(); salvaPref();
  vibra(10);
  toast(`Copia salvata nei Download: ${nome}`, null, null, 5000);
}
async function condividiCopia() {
  const { testo, nome } = fileCopia("txt");   // Android accetta solo alcuni tipi: un .txt va bene ovunque
  const file = new File([testo], nome, { type: "text/plain" });
  try {
    await navigator.share({ files: [file], title: "Copia di Note" });
    PREF.ultimaCopia = Date.now(); salvaPref();
    toast("Copia inviata");
  } catch (e) { if (e.name !== "AbortError") toast("Non riesco a condividere: usa «Scarica una copia»."); }
}
async function ripristina(file) {
  if (!file) return;
  let j;
  try { j = JSON.parse(await file.text()); } catch { j = null; }
  if (!datiValidi(j)) { toast("Questo file non è una copia di Note."); return; }
  const nuovi = normalizza(j);
  const ok = await chiedi("Ripristinare questa copia?", `Contiene ${nuovi.voci.length} ${nuovi.voci.length === 1 ? "scheda" : "schede"} in ${nuovi.cats.length} sezioni. Prende il posto di quello che c'è adesso (puoi annullare subito dopo).`, { si: "Ripristina" });
  if (!ok) return;
  sostituisciTutto(nuovi, "Copia ripristinata");
}
// Mette dati nuovi al posto di quelli attuali, con la possibilità di tornare indietro
function sostituisciTutto(nuovi, avviso) {
  const prima = D, prefPrima = { ...PREF };
  try { localStorage.setItem(CHIAVE_PRIMA, JSON.stringify(prima)); } catch { /* pazienza */ }
  D = nuovi; salva();
  chiudi(strati.length, () => {
    vista = { n: "home" }; inModifica = false; entrata = true; render(); scrollTo(0, 0);
    toast(avviso, "Annulla", () => {
      D = prima; salva(); PREF = prefPrima; salvaPref(); applicaTema();
      chiudi(strati.length, () => { vista = { n: "home" }; entrata = true; render(); toast("Tornato com'era prima"); });
    }, 10000);
  });
}
async function azzera() {
  const n = D.voci.length;
  const ok = await chiedi("Ripristinare l'app da zero?", `Cancella ${n === 1 ? "la tua scheda" : `tutte le tue ${n} schede`}, le sezioni che hai creato e le impostazioni. Se vuoi tenere qualcosa, prima scarica una copia. La chiave dell'IA resta collegata.`, { si: "Cancella tutto", pericolo: true });
  if (!ok) return;
  sostituisciTutto(datiIniziali(), "App ripristinata da zero");
  PREF = { tema: "auto", vibra: true, ultimaCopia: 0 }; salvaPref(); applicaTema();
}

/* ================= IA ================= */
let proposte = null;
function attesaIA(f, testo) {
  $(".f-corpo", f).innerHTML = `<div class="attesa"><canvas class="nodo-attesa" width="120" height="120"></canvas><h2 class="f-tit">${esc(testo)}</h2><p class="f-testo">Non cambio niente senza il tuo ok.</p></div>`;
  nodoSu($(".nodo-attesa", f), { gira: true, spess: 0.1 });
}
function erroreIA(f, e) {
  $(".f-corpo", f).innerHTML = `<div class="attesa"><div class="v-ico">${ico("scintilla")}</div><h2 class="f-tit">Non ci sono riuscito</h2><p class="f-testo">${esc(e.message || "Errore")}</p><button class="btn sec largo" data-az="chiudi">Ok</button></div>`;
}
async function iaOrganizza(f, testi, originali, pulisci) {
  attesaIA(f, "Ci penso…");
  try {
    const voci = await organizzaConIA(D, testi);
    if (!f.isConnected) return;
    if (!voci.length) throw new ErroreIA("vuoto", "L'IA non ha proposto niente. Riprova o scegli tu.");
    // una nota già salvata che resta una nota intera tiene il suo titolo, il suo testo e le sue etichette
    voci.forEach((p) => {
      const v = voce(originali[p.da]);
      if (!v || voci.filter((x) => x.da === p.da).length > 1) return;
      p.tag = [...new Set([...v.tag, ...p.tag])].slice(0, 8);
      if (v.righe.length || !v.titolo || (p.categoria && !TESTUALI.includes(catO(p.categoria).tipo))) return;
      p.titolo = v.titolo; p.originale = v.testo || v.titolo;
    });
    proposte = { voci, originali, pulisci };
    // quello che verrà salvato davvero, in base alla sezione scelta
    const mostra = (p, c) => { const s = schedaDa(p, c, p.titolo); return s.righe.length ? s.righe.map((r) => "• " + r.t).join("\n") : s.testo; };
    const opz = (p) => D.cats.filter((c) => !c.lock && c.tipo !== "segreti").map((c) => `<option value="${c.id}"${(p.categoria || (p.nuova ? "" : "sparse")) === c.id ? " selected" : ""}>${esc(c.nome)}</option>`).join("")
      + (p.nuova ? `<option value="nuova"${!p.categoria ? " selected" : ""}>＋ Nuova sezione: ${esc(p.nuova)}</option>` : "");
    $(".f-corpo", f).innerHTML = `<div class="proposte"><h2 class="f-tit">${ico("scintilla")} Ecco la mia proposta</h2>
      <p class="f-testo">Cambia quello che vuoi. Niente è salvato finché non confermi.</p>
      ${voci.map((p, i) => { const c = cat(p.categoria) || catO("sparse"); return `<div class="prop" data-i="${i}" style="${stileCat(c)}">
        <input class="prop-t" value="${esc(p.titolo)}" aria-label="Titolo">
        <p class="prop-x">${esc(mostra(p, p.categoria || !p.nuova ? c : { tipo: p.righe.length ? "lista" : "nota" }))}</p>
        <label class="prop-cat">${ico("sposta")}<select aria-label="Sezione">${opz(p)}</select></label></div>`; }).join("")}
      <div class="f-bottoni"><button class="btn sec" data-az="chiudi">Annulla</button><button class="btn pri" data-az="confermaia">${ico("check")} Conferma</button></div></div>`;
    $$(".prop select", f).forEach((s) => s.addEventListener("change", () => { 
      const c = cat(s.value), box = s.closest(".prop"), p = voci[+box.dataset.i];
      if (c) box.setAttribute("style", stileCat(c));
      $(".prop-x", box).textContent = mostra(p, c || { tipo: p.righe.length ? "lista" : "nota" });
    }));
  } catch (e) { if (f.isConnected) erroreIA(f, e); }
}
// Dalla proposta dell'IA alla scheda. Idee, progetti e note: il testo è quello originale, parola per parola.
function schedaDa(p, c, titolo) {
  const orig = p.originale || "";
  if (c.tipo === "lista") {
    const righe = p.righe.length ? p.righe : orig.includes("\n") ? orig.split("\n").map((x) => x.trim()).filter(Boolean) : [titolo];
    return { titolo: "", testo: "", righe: righe.map((t) => ({ id: uid(), t, f: false })) };
  }
  if (TESTUALI.includes(c.tipo)) return { titolo, testo: orig.trim() === titolo ? "" : orig, righe: [] };
  // spostata a mano da un'idea a una sezione diversa: il testo non deve perdersi
  const daTesto = p.categoria && TESTUALI.includes(catO(p.categoria).tipo) && orig !== titolo ? orig : "";
  return { titolo, testo: p.testo || p.righe.join("\n") || daTesto, righe: [] };
}
function confermaIA() {
  const f = foglioInCima(); if (!f || !proposte) return;
  const create = {}; let n = 0;
  $$(".prop", f).forEach((box) => {
    const p = proposte.voci[+box.dataset.i];
    let id = $("select", box).value;
    if (id === "nuova") {
      if (!create[p.nuova]) {
        create[p.nuova] = uid();
        const tipo = p.righe.length ? "lista" : "nota";
        D.cats.push({ id: create[p.nuova], nome: p.nuova, tipo, colore: coloreLibero(), icona: TIPI[tipo].ico, size: "half", hidden: false });
      }
      id = create[p.nuova];
    }
    const c = catO(id), titolo = $(".prop-t", box).value.trim() || p.titolo;
    const s = schedaDa(p, c, titolo), da = voce(proposte.originali[p.da]) || (proposte.pulisci && { testo: inAttesa, stile: stileIncollato(inAttesa) });
    // una nota già formattata tiene i suoi colori anche quando cambia sezione
    const dove = da && s.testo && da.stile && da.stile.length ? da.testo.indexOf(s.testo) : -1;
    if (dove >= 0) s.stile = ritagliaStile(da.stile, dove, s.testo.length);
    aggiungiA(c.id, { ...s, tag: p.tag });
    n++;
  });
  // tolgo gli appunti di partenza solo se l'IA li ha davvero sistemati
  proposte.originali.forEach((id, i) => { if (id && proposte.voci.some((p) => p.da === i)) D.voci = D.voci.filter((v) => v.id !== id); });
  if (proposte.pulisci) pulisciBarra();
  proposte = null; salva(); vibra([10, 40, 10]);
  chiudi(1, () => { rifai(); toast(`Fatto: ${n} ${n === 1 ? "scheda sistemata" : "schede sistemate"}`); });
}
async function iaSistema() {
  const ed = foglioInCima(); if (!ed || !ed.dataset.voce) return;
  const v = voce(ed.dataset.voce), c = catO(v.cat);
  const f = foglio(`<div></div>`, { stile: stileCat(c) });
  attesaIA(f, "Sistemo la nota…");
  try {
    const p = await sistemaConIA(c, v);
    if (!f.isConnected) return;
    proposte = { una: p, id: v.id };
    $(".f-corpo", f).innerHTML = `<div class="proposte"><h2 class="f-tit">${ico("scintilla")} ${TESTUALI.includes(c.tipo) ? "Titolo ed etichette" : "Così è più chiara"}</h2>
      ${TESTUALI.includes(c.tipo) ? `<p class="f-testo">Il testo resta identico a come l'hai scritto.</p>` : ""}
      <div class="prop" style="${stileCat(c)}"><strong class="prop-tt">${esc(p.titolo)}</strong>
      ${!TESTUALI.includes(c.tipo) && (p.righe.length || p.testo) ? `<p class="prop-x">${esc(c.tipo === "lista" && p.righe.length ? p.righe.map((r) => "• " + r).join("\n") : p.testo || p.righe.join("\n"))}</p>` : ""}
      ${p.tag.length ? `<p class="prop-tag">${p.tag.map((t) => "#" + esc(t)).join(" ")}</p>` : ""}</div>
      <div class="f-bottoni"><button class="btn sec" data-az="chiudi">Lascia com'era</button><button class="btn pri" data-az="usaia">${ico("check")} Usa questa</button></div></div>`;
  } catch (e) { if (f.isConnected) erroreIA(f, e); }
}
function usaIA() {
  if (!proposte || !proposte.una) return;
  const { una: p, id } = proposte; proposte = null;
  const v = voce(id), c = catO(v.cat);
  if (c.tipo === "lista") {
    if (p.righe.length) { const vecchie = new Map(v.righe.map((r) => [r.t.toLowerCase(), r])); v.righe = p.righe.map((t) => ({ id: uid(), t, f: !!(vecchie.get(t.toLowerCase()) || {}).f })); }
    v.titolo = p.titolo; if (p.testo) { v.testo = p.testo; v.stile = []; }
  } else if (TESTUALI.includes(c.tipo)) {
    if (!v.testo && v.titolo && v.titolo !== p.titolo) v.testo = v.titolo;   // quello che avevi scritto non si perde
    v.titolo = p.titolo;
  } else { v.titolo = p.titolo; v.testo = p.testo || p.righe.join("\n"); v.stile = []; }
  if (p.tag.length) v.tag = [...new Set([...v.tag, ...p.tag])].slice(0, 8);
  v.mod = Date.now(); salva(); vibra(10);
  chiudi(1, () => {
    const ed = foglioInCima();
    if (ed && ed.dataset.voce === id) {
      $("#e-t", ed).value = v.titolo; $("#e-t", ed).dispatchEvent(new Event("input"));
      const x = $("#e-x", ed); if (x && x.ricco) x.ricco.metti(v.testo, v.stile); else if (x) x.value = v.testo;
      const r = $("#e-r", ed); if (r) r.value = v.righe.map((q) => q.t).join("\n");
      if (r) r.dispatchEvent(new Event("input"));
      $("#e-tag", ed).innerHTML = chipEtichette(v);
    }
    toast("Nota sistemata");
  });
}

/* ================= AZIONI (tutti i tocchi passano di qui) ================= */
const idDi = (el) => (el.closest("[data-id]") || {}).dataset?.id;
const azioni = {
  tile: (el) => { const id = el.closest(".cella").dataset.id; if (inModifica) azioniTile(id); else { vibra(6); apriCat(id); } },
  dimensione: (el) => { const c = cat(idDi(el)); c.size = c.size === "full" ? "half" : "full"; salva(); vibra(8); flip(app, ".cella[data-k]", render); },
  nuovacat: () => editorCat(null),
  personalizza: () => chiudi(strati.length, entraModifica),
  fine: () => chiudi(),
  cerca, altro: impostazioni,
  indietro: () => chiudi(),
  chiudi: () => chiudi(),
  modcat: () => editorCat(vista.id),
  filtro: (el) => { const f = el.dataset.f; filtro = /^\d$/.test(f) ? +f : f; vibra(5); $$(".filtri .chip", app).forEach((x) => x.classList.toggle("on", x === el)); rifai(); },
  apri: (el) => { const id = el.dataset.id || idDi(el); vibra(5); apriVoce(id); },
  modificavoce: () => { vibra(6); editor(foglioInCima().dataset.voce); },
  copiatesto: () => copiaTesto(foglioInCima().dataset.voce),
  detta: dettaBarra, dettaqui: dettaEditor,
  copiacampo: (el) => { const v = voce(idDi(el)); copia(v[el.dataset.c], el.dataset.c === "pass" ? "Password copiata" : "Utente copiato"); },
  vedicampo: (el) => { const s = $("strong", el.parentElement), v = voce(idDi(el)), vedo = !s.dataset.vista; if (vedo) s.dataset.vista = "1"; else delete s.dataset.vista; s.textContent = vedo ? v.pass : "••••••••"; el.innerHTML = ico(vedo ? "nascosto" : "occhio"); vibra(5); },
  vedipw: (el) => { const i = $("input", el.parentElement), vedo = i.type === "password"; i.type = vedo ? "text" : "password"; el.innerHTML = ico(vedo ? "nascosto" : "occhio"); },
  impronta: () => chiudi(1, cambiaImpronta),
  cambiapw: () => chiudi(1, cambiaPassword),
  "at-blocco": () => { const id = foglioInCima().dataset.cat; chiudi(strati.length, () => cambiaBlocco(id)); },
  "ec-blocco": () => { const id = ec.id; chiudi(strati.length, () => cambiaBlocco(id)); },
  stato: (el) => {
    const v = voce(idDi(el)), st = statiDi(catO(v.cat));
    v.stato = ((v.stato || 0) + 1) % 3; v.mod = Date.now(); salva(); vibra(v.stato === 2 ? [8, 30, 8] : 8);
    el.className = `stato s${v.stato}`; $("span", el).textContent = st[v.stato];
    if (!pocoMoto()) el.animate([{ transform: "scale(.85)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: 420, easing: MOLLA });
    if (v.stato === 2) { const r = el.getBoundingClientRect(), k = col(catO(v.cat)); coriandoli(r.left + r.width / 2, r.top + r.height / 2, [k.a, k.b, "#fff"]); }
    const hs = $(".hero-stat"); if (hs) hs.textContent = statistiche(catO(v.cat));
    rifaiPresto(1100);
  },
  voto: (el) => {
    const id = idDi(el) || (foglioInCima() || {}).dataset?.voce, v = voce(id), n = +el.dataset.n;
    v.voto = v.voto === n ? 0 : n; v.mod = Date.now(); salva(); vibra(6);
    $$("button", el.parentElement).forEach((b) => b.classList.toggle("on", +b.dataset.n <= v.voto));
    if (!pocoMoto()) el.animate([{ transform: "scale(1.5) rotate(-12deg)" }, { transform: "none" }], { duration: 380, easing: MOLLA });
  },
  spunta: (el) => spunta(el.closest(".riga-box")),
  presi: (el) => { const p = el.closest(".presi"), id = idDi(el); p.classList.toggle("aperto"); if (p.classList.contains("aperto")) presiAperti.add(id); else presiAperti.delete(id); vibra(5); },
  svuota: (el) => {
    const v = voce(idDi(el)), tolte = v.righe.filter((r) => r.f), prima = v.righe.slice();
    v.righe = v.righe.filter((r) => !r.f); v.mod = Date.now(); salva(); vibra(10);
    rifaiLista(v.id);
    toast(`${tolte.length} ${tolte.length === 1 ? "cosa tolta" : "cose tolte"} dalla lista`, "Annulla", () => conSblocco(v.cat, () => { const x = voce(v.id) || v; x.righe = prima; salva(); rifaiLista(x.id); }));
  },
  ripassa: () => ripasso(cat(vista.id)),
  gira: (el) => { el.classList.toggle("girata"); vibra(6); },
  so: () => { const v = rip.carte[rip.i]; v.stato = Math.min(2, (v.stato || 0) + 1); v.mod = Date.now(); rip.giuste++; rip.i++; salva(); vibra(10); disegnaRipasso(); },
  nonso: () => { const v = rip.carte[rip.i]; v.stato = 1; v.mod = Date.now(); rip.i++; salva(); vibra(6); disegnaRipasso(); },
  // editor
  sposta: () => {
    const ed = foglioInCima(), v = voce(ed.dataset.voce);
    foglio(`<div class="dove"><h2 class="f-tit">Sposta in…</h2><div class="scelte grandi">${D.cats.map((c) =>
      `<button class="scelta${c.id === v.cat ? " qui" : ""}" data-az="sposta-in" data-id="${c.id}" style="${stileCat(c)}"><span>${ico(c.icona)}</span>${esc(c.nome)}</button>`).join("")}</div></div>`).dataset.voce = v.id;
  },
  "sposta-in": async (el) => {
    const v = voce(foglioInCima().dataset.voce), a = cat(el.dataset.id);
    if (a.id === v.cat) { chiudi(); return; }
    if (a.lock && !(await sblocca(a))) return;
    if (bloccata(v.cat) && !a.lock && !(await chiedi(`Spostare in «${a.nome}»?`, "Lì non c'è il blocco: chi apre l'app potrà leggerla.", { si: "Sposta" }))) return;
    spostaVoce(v, a.id); vibra(10);
    chiudi(fogliDi(v.id), () => toast(`Spostata in «${a.nome}»`, "Apri", () => apriCat(a.id)));
  },
  "e-stato": (el) => {
    const v = voce(foglioInCima().dataset.voce); v.stato = +el.dataset.i; v.mod = Date.now(); salva(); vibra(6);
    $$("button", el.parentElement).forEach((b) => b.classList.toggle("on", b === el));
  },
  archivia: () => { const v = voce(foglioInCima().dataset.voce); chiudi(fogliDi(v.id), () => archiviaVoce(v, null)); },
  elimina: () => { const v = voce(foglioInCima().dataset.voce); chiudi(fogliDi(v.id), () => { const el = $(`[data-tipo="voce"][data-id="${v.id}"], .lista[data-id="${v.id}"]`, app); eliminaVoce(v, el); }); },
  dettagli, iaeditor: () => chiudi(1, iaSistema), usaia: usaIA,
  provaincolla: () => chiudi(1, controllaIncolla),
  incollaqui: () => $('[data-t="incolla"]', foglioInCima()).click(),
  // dove la metto / nuova
  casa: async (el) => {
    const id = el.dataset.id, c = cat(id), prima = aperte(c);
    if (c.lock && !(await sblocca(c))) return;
    const nuova = mettiIn(id, inAttesa); pulisciBarra(); vibra(10);
    if (c.lock) richiudi();
    chiudi(1, () => {
      if (vista.n !== "home") { rifai(); if (id === "progetti") editor(nuova.id); return; }
      entrata = false; render();
      const n = $(`.cella[data-id="${id}"] .t-num`, app);
      if (n) contaSu(n, prima, aperte(c), 600);
      if (id === "progetti") { editor(nuova.id); return; }
      pulsa(id);
      toast(`Messa in «${c.nome}»`, "Apri", () => apriCat(id));
    });
  },
  ia1: () => iaOrganizza(foglioInCima(), [inAttesa], [null], true),
  ordina: () => {
    const vs = D.voci.filter((v) => v.cat === "sparse" && !v.arch).slice(0, 25);
    const f = foglio(`<div></div>`);
    // se il testo comincia già con il titolo non lo ripeto: così l'originale resta uguale
    const intero = (v) => [v.testo && sottoTitolo(v) !== v.testo.trimStart().slice(0, 400) ? "" : v.titolo, v.testo, v.righe.map((r) => r.t).join("\n")].filter(Boolean).join("\n");
    iaOrganizza(f, vs.map(intero), vs.map((v) => v.id), false);
  },
  confermaia: confermaIA,
  "nuova-in": (el) => chiudi(1, () => nuovaIn(el.dataset.id)),
  // sezioni
  "ec-tipo": (el) => { ec.tipo = el.dataset.k; ec.stati = null; if (ec.icona === "stella" || Object.values(TIPI).some((t) => t.ico === ec.icona)) ec.icona = TIPI[ec.tipo].ico; $$(".tipi .tipo").forEach((b) => b.classList.toggle("on", b === el)); $$(".simboli button").forEach((b) => b.classList.toggle("on", b.dataset.k === ec.icona)); ecStati(); ecAnteprima(); vibra(5); },
  "ec-col": (el) => { ec.colore = el.dataset.k; $$(".palette button").forEach((b) => b.classList.toggle("on", b === el)); ecAnteprima(); vibra(5); },
  "ec-ico": (el) => { ec.icona = el.dataset.k; $$(".simboli button").forEach((b) => b.classList.toggle("on", b === el)); ecAnteprima(); vibra(5); },
  "ec-dim": (el) => { ec.size = el.dataset.k; $$("#ec-dim button").forEach((b) => b.classList.toggle("on", b === el)); ecAnteprima(); vibra(5); },
  "ec-salva": salvaCat,
  "ec-elimina": () => eliminaCat(ec.id),
  // menu del riquadro
  "at-cima": () => { const id = foglioInCima().dataset.cat; dopoAzioneTile(() => spostaCat(id, "cima")); },
  "at-fondo": () => { const id = foglioInCima().dataset.cat; dopoAzioneTile(() => spostaCat(id, "fondo")); },
  "at-dim": (el) => { const id = foglioInCima().dataset.cat; $$("button", el.parentElement).forEach((b) => b.classList.toggle("on", b === el)); dopoAzioneTile(() => { cat(id).size = el.dataset.k; }); },
  "at-nascondi": () => { const id = foglioInCima().dataset.cat, c = cat(id); dopoAzioneTile(() => { c.hidden = !c.hidden; if (!c.hidden) { D.cats = D.cats.filter((x) => x !== c); const ultimaVis = D.cats.filter((x) => !x.hidden).length; D.cats.splice(ultimaVis, 0, c); } }); },
  "at-modifica": () => { const id = foglioInCima().dataset.cat; chiudi(1, () => editorCat(id)); },
  "at-personalizza": () => chiudi(1, entraModifica),
  // impostazioni
  tema: (el) => { PREF.tema = el.dataset.k; salvaPref(); applicaTema(); $$("button", el.parentElement).forEach((b) => b.classList.toggle("on", b === el)); vibra(5); },
  vibra: (el) => { PREF.vibra = !PREF.vibra; salvaPref(); el.classList.toggle("on", PREF.vibra); el.setAttribute("aria-checked", PREF.vibra); vibra(12); },
  esporta, condividi: condividiCopia, azzera,
  importa: () => $("#file").click(),
  collega: async (el) => {
    el.disabled = true; el.innerHTML = `${ico("chiave")} Controllo…`;
    try { await collegaChiave($("#k").value); vibra([10, 40, 10]); chiudi(1, () => { impostazioni(); toast("IA collegata"); }); }
    catch (e) { el.disabled = false; el.innerHTML = `${ico("chiave")} Collega`; toast(e.message, null, null, 6000); }
  },
  scollega: () => { togliChiaveIA(); chiudi(1, () => { impostazioni(); toast("IA scollegata"); }); },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-az]");
  if (!el) return;
  const f = azioni[el.dataset.az];
  if (f) { e.preventDefault(); f(el); }
});
document.addEventListener("submit", (e) => {
  const form = e.target.closest(".agg-riga");
  if (!form) return;
  e.preventDefault();
  const inp = $("input", form), t = inp.value.trim();
  if (!t) return;
  const v = voce(idDi(form));
  const nuove = (t.includes(",") && t.length < 160 ? t.split(",") : [t]).map((x) => x.trim()).filter(Boolean);
  v.righe.push(...nuove.map((x) => ({ id: uid(), t: x, f: false }))); v.mod = Date.now(); salva(); vibra(8);
  inp.value = "";
  rifaiLista(v.id);
  const nuovo = $(`.lista[data-id="${v.id}"] .agg-riga input`, app);
  if (nuovo) nuovo.focus();
});

/* ================= AVVIO ================= */
applicaTema();
const parametri = new URLSearchParams(location.search);
history.replaceState({ d: 0 }, "", location.pathname);
render();
(() => {
  const q = parametri;
  const testo = [q.get("titolo"), q.get("testo"), q.get("link")].filter(Boolean).join("\n").trim();
  if (testo) { scrivi.value = testo; altezzaBarra(); setTimeout(() => doveLaMetto(testo), 400); }
  else if (q.get("nuova")) setTimeout(sceltaNuova, 400);
  else if (q.get("sezione") && cat(q.get("sezione"))) setTimeout(() => apriCat(q.get("sezione")), 200);
})();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// Preparo una volta, a telefono fermo, i caratteri della pagina per scrivere: così la prima scheda si apre subito
function preriscalda() {
  if (strati.length) return;
  const d = document.createElement("div"); d.className = "preriscaldo"; d.inert = true;
  d.innerHTML = `<div class="foglio f-leggi on"><div class="ed-pg testuale"><textarea class="ed-tit">Aa</textarea><div class="ricco" contenteditable="plaintext-only">Aa <span class="r b">Aa</span> <span class="r i">Aa</span></div></div>${htmlAnnulla()}${htmlBarra()}</div>`;
  document.body.append(d); void d.offsetHeight;
  setTimeout(() => d.remove(), 120);
}
setTimeout(() => (window.requestIdleCallback || setTimeout)(preriscalda), 1300);
