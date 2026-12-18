/* app.js — Bollo: la schermata, i fogli, la barra per scrivere. */
"use strict";

let D = caricaDati();
let vista = { n: "home" };          // home | cat
let mostraArch = false;
let appenaBollata = null;           // l'ultimo biglietto "timbrato", per l'animazione
let foglioAperto = false;

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cat = (id) => D.cats.find((c) => c.id === id) || D.cats.find((c) => c.id === "sparse");
const inc = (c) => INCHIOSTRI[c.inchiostro] || INCHIOSTRI.nero;
const stati = (c) => (STATI[c.tipo] ? (c.stati && c.stati.length === 3 ? c.stati : STATI[c.tipo]) : null);

function persisti() { if (!salvaDati(D)) avvisa("Non riesco a salvare: la memoria del telefono è piena."); }
function avvisa(t) {
  const a = $("#avviso"); a.textContent = t; a.hidden = false;
  clearTimeout(avvisa.t); avvisa.t = setTimeout(() => { a.hidden = true; }, 3200);
}
function hash(s) { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

function titoloVoce(v) { return v.titolo || (v.testo || "").split("\n")[0] || (v.righe && v.righe[0] ? v.righe[0].t : "") || "Senza titolo"; }

function aperte(c) {
  const vs = D.voci.filter((v) => v.cat === c.id && !v.arch);
  if (c.tipo === "lista") return vs.reduce((n, v) => n + (v.righe || []).filter((r) => !r.f).length, 0);
  if (STATI[c.tipo]) return vs.filter((v) => v.stato !== 2).length;
  return vs.length;
}

/* ================= SCHERMATE ================= */
function render() {
  const app = $("#app");
  app.innerHTML = vista.n === "cat" ? vistaTasca(cat(vista.id)) : vistaHome();
  $("#scrivi").placeholder = vista.n === "cat" ? `Aggiungi a ${cat(vista.id).nome}…` : "Scrivi di getto…";
  appenaBollata = null;
}

function vistaHome() {
  const oggi = new Date();
  const giorno = oggi.toLocaleDateString("it-IT", { weekday: "long" });
  const mese = oggi.toLocaleDateString("it-IT", { month: "short" }).replace(".", "");
  const max = Math.max(0, ...D.cats.map(aperte));
  const timbri = D.cats.map((c) => {
    const n = aperte(c), h = hash(c.id);
    const r = (((h % 61) - 30) / 10).toFixed(1);
    const dy = ((h >> 3) % 9) - 4;
    const largo = max > 0 && n === max && D.cats.filter((x) => aperte(x) === max).length === 1;
    return `<button class="timbro${largo ? " largo" : ""}${n === 0 ? " vuoto" : ""}" data-az="tasca" data-id="${c.id}" style="--ink:${inc(c)};--r:${r}deg;--dy:${dy}px">
      <span class="tipo">${{ nota: "appunti", lista: "lista", parole: "parole", media: "schede", idea: "idee" }[c.tipo]}</span><span class="nome">${esc(c.nome)}</span><span class="num">${n}</span></button>`;
  }).join("");
  const ultime = D.voci.filter((v) => !v.arch).sort((a, b) => (b.mod || 0) - (a.mod || 0)).slice(0, 6);
  return `<header class="testa">
      <div class="data"><b>${oggi.getDate()}</b><span>${esc(mese)}<em style="font-style:normal">${esc(giorno.slice(0, 3))}</em></span></div>
      <div class="azioni"><button class="tasto" data-az="cerca">Cerca</button><button class="tasto" data-az="imp">Altro</button></div>
    </header>
    <div class="timbri">${timbri}<button class="timbro nuovo" data-az="nuovacat">+ nuovo timbro</button></div>
    <h2 class="sez">Ultime cose</h2>
    ${ultime.length ? ultime.map((v) => biglietto(v, true)).join("") : `<p class="vuota">Ancora niente. Scrivi qualcosa nella barra qui sotto e premi METTI: ti dico io dove metterla.</p>`}`;
}

function vistaTasca(c) {
  const tutte = D.voci.filter((v) => v.cat === c.id);
  const vs = tutte.filter((v) => !!v.arch === mostraArch).sort((a, b) => (b.mod || 0) - (a.mod || 0));
  const arch = tutte.filter((v) => v.arch).length;
  const ia = c.id === "sparse" && chiaveIA() && tutte.some((v) => !v.arch);
  return `<div class="dietro"><button class="tasto" data-az="indietro">‹ Tasche</button><button class="tasto" data-az="modcat">Modifica</button></div>
    <h1 class="titolo-tasca" style="--ink:${inc(c)}">${esc(c.nome)}</h1>
    <div class="sotto">
      <button class="tasto" data-az="nuova">+ ${c.tipo === "lista" ? "Nuova lista" : "Nuova scheda"}</button>
      ${ia ? `<button class="tasto" data-az="ordina">✦ Metti in ordine</button>` : ""}
      ${arch || mostraArch ? `<button class="tasto" data-az="arch">${mostraArch ? "Torna alle attive" : `Archivio (${arch})`}</button>` : ""}
    </div>
    ${c.id === "sparse" ? `<p class="nota-ia">Qui finisce quello che non ha una casa. ${chiaveIA() ? "Con ✦ l'IA lo smista per te." : "Collega l'IA in «Altro» per farlo smistare da lei."}</p>` : ""}
    ${vs.length ? vs.map((v) => biglietto(v, false)).join("") : `<p class="vuota">${mostraArch ? "L'archivio è vuoto." : "Vuota. Scrivi nella barra qui sotto: finisce direttamente qui."}</p>`}`;
}

function biglietto(v, conCat) {
  const c = cat(v.cat), st = stati(c), lista = c.tipo === "lista";
  const bollo = st ? `<div class="talloncino"><button class="bollo s${v.stato || 0}${appenaBollata === v.id ? " preme" : ""}" data-az="stato" style="--ink:${inc(c)}" aria-label="Stato: ${esc(st[v.stato || 0])}. Tocca per cambiare">${esc(st[v.stato || 0])}</button></div>` : "";
  let dentro;
  if (c.tipo === "parole") dentro = `<h3>${esc(v.titolo)}</h3>${v.testo ? `<div class="tr">${esc(v.testo)}</div>` : ""}`;
  else dentro = `<h3>${esc(titoloVoce(v))}</h3>${v.testo && v.titolo ? `<p>${esc(v.testo.length > 160 ? v.testo.slice(0, 160) + "…" : v.testo)}</p>` : ""}`;
  const righe = lista ? `<div class="righe">${(v.righe || []).map((r, i) => `<button class="riga${r.f ? " f" : ""}" data-az="spunta" data-i="${i}"><i></i><span>${esc(r.t)}</span></button>`).join("")}</div>
    <form class="aggiungi" data-az="aggiungiriga"><input placeholder="Aggiungi…" aria-label="Nuova riga"><button class="contorno" type="submit">+</button></form>` : "";
  const voto = c.tipo === "media" && v.voto ? `<div class="voto">${"★".repeat(v.voto)}${"☆".repeat(5 - v.voto)}</div>` : "";
  const tag = v.tag && v.tag.length ? `<div class="tag">${v.tag.map((t) => "#" + esc(t)).join(" ")}</div>` : "";
  return `<article class="bigl" data-id="${v.id}" style="--ink:${inc(c)}"><div class="carta"><div class="corpo">
    ${conCat ? `<span class="mini">${esc(c.nome)}</span>` : ""}
    <div data-az="apri">${dentro}</div>${righe}${voto}${tag}</div>${bollo}</div></article>`;
}

/* ================= FOGLI ================= */
function foglio(html, alto) {
  const f = $("#foglio");
  f.innerHTML = `<div class="pannello${alto ? " alto" : ""}" role="dialog" aria-modal="true">${html}</div>`;
  f.hidden = false;
  if (!foglioAperto) { history.pushState({ f: 1 }, ""); foglioAperto = true; }
  f.querySelector(".pannello").scrollTop = 0;
}
function chiudiFoglio() { if (foglioAperto) history.back(); else nascondi(); }
function nascondi() { const f = $("#foglio"); f.hidden = true; f.innerHTML = ""; foglioAperto = false; }
window.addEventListener("popstate", () => {
  if (foglioAperto) nascondi();
  else if (vista.n !== "home") { vista = { n: "home" }; mostraArch = false; render(); }
});
$("#foglio").addEventListener("click", (e) => { if (e.target.id === "foglio") chiudiFoglio(); });

/* ---- dove la metto? ---- */
let inAttesa = null;   // testo scritto nella barra, in attesa di una casa
function sceltaCasa(testo) {
  inAttesa = testo;
  const sug = suggerisci(D, testo);
  const prima = sug[0] ? cat(sug[0]) : null;
  const altre = D.cats.filter((c) => !prima || c.id !== prima.id);
  foglio(`<h2>Dove la metto?</h2><div class="anteprima">${esc(testo.length > 400 ? testo.slice(0, 400) + "…" : testo)}</div>
    ${prima ? `<button class="consigliata" style="--ink:${inc(prima)}" data-az="casa" data-id="${prima.id}"><small>Mi sa che va qui</small>${esc(prima.nome)}</button>` : `<p class="piccolo">Non ho capito da solo dove va: scegli tu${chiaveIA() ? " oppure chiedi all'IA" : ""}.</p>`}
    <div class="scelte">${altre.map((c) => `<button style="--ink:${inc(c)}" data-az="casa" data-id="${c.id}">${esc(c.nome)}</button>`).join("")}</div>
    <div class="fila">${chiaveIA() ? `<button class="pieno" data-az="ia1">✦ Organizza con l'IA</button>` : ""}<button class="contorno" data-az="chiudi">Annulla</button></div>`);
}

function aggiungiA(catId, voce) {
  const c = cat(catId), ora = Date.now();
  if (c.tipo === "lista" && voce.righe.length) {
    const esiste = D.voci.filter((v) => v.cat === c.id && !v.arch).sort((a, b) => (b.mod || 0) - (a.mod || 0))[0];
    if (esiste) { esiste.righe = (esiste.righe || []).concat(voce.righe); esiste.mod = ora; return esiste; }
    voce.titolo = voce.titolo || c.nome;
  }
  const v = { id: uid(), cat: c.id, titolo: "", testo: "", righe: [], stato: 0, voto: 0, tag: [], arch: false, creata: ora, mod: ora, ...voce };
  D.voci.push(v);
  return v;
}

function mettiIn(catId, testo) {
  const c = cat(catId);
  const v = aggiungiA(c.id, costruisciVoce(c, testo));
  persisti();
  return v;
}

/* ---- editor di una voce ---- */
function editor(id) {
  const v = D.voci.find((x) => x.id === id); if (!v) return;
  const c = cat(v.cat), st = stati(c);
  foglio(`<h2>${esc(c.nome)}</h2><form id="fe" data-id="${v.id}">
    <label for="e-t">${c.tipo === "parole" ? "Parola" : "Titolo"}</label><input id="e-t" value="${esc(v.titolo)}">
    <label for="e-x">${c.tipo === "parole" ? "Traduzione" : c.tipo === "lista" ? "Note" : "Testo"}</label><textarea id="e-x" rows="${c.tipo === "idea" || c.tipo === "nota" ? 7 : 3}">${esc(v.testo)}</textarea>
    ${c.tipo === "lista" ? `<label for="e-r">Righe (una per riga)</label><textarea id="e-r" rows="6">${esc((v.righe || []).map((r) => r.t).join("\n"))}</textarea>` : ""}
    ${st ? `<label for="e-s">Stato</label><select id="e-s">${st.map((s, i) => `<option value="${i}"${(v.stato || 0) === i ? " selected" : ""}>${esc(s)}</option>`).join("")}</select>` : ""}
    ${c.tipo === "media" ? `<label for="e-v">Voto</label><select id="e-v">${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}"${(v.voto || 0) === n ? " selected" : ""}>${n ? "★".repeat(n) : "nessuno"}</option>`).join("")}</select>` : ""}
    <label for="e-c">Tasca</label><select id="e-c">${D.cats.map((x) => `<option value="${x.id}"${x.id === v.cat ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>
    <label for="e-g">Etichette (separate da virgola)</label><input id="e-g" value="${esc((v.tag || []).join(", "))}">
    <div class="fila"><button class="pieno" type="submit">Salva</button><button class="contorno" type="button" data-az="chiudi">Chiudi</button></div>
    <div class="fila"><button class="contorno" type="button" data-az="archivia">${v.arch ? "Ripristina" : "Archivia"}</button><button class="rosso" type="button" data-az="elimina">Elimina</button></div></form>`);
}

function salvaEditor(f) {
  const v = D.voci.find((x) => x.id === f.dataset.id); if (!v) return;
  const c = cat(v.cat);
  v.titolo = $("#e-t").value.trim(); v.testo = $("#e-x").value.trim();
  if ($("#e-r")) {
    const vecchie = new Map((v.righe || []).map((r) => [r.t, r.f]));
    v.righe = $("#e-r").value.split("\n").map((x) => x.trim()).filter(Boolean).map((t) => ({ t, f: !!vecchie.get(t) }));
  }
  if ($("#e-s")) v.stato = +$("#e-s").value;
  if ($("#e-v")) v.voto = +$("#e-v").value;
  v.tag = $("#e-g").value.split(",").map((x) => x.trim().toLowerCase().replace(/^#/, "")).filter(Boolean);
  v.cat = $("#e-c").value; v.mod = Date.now();
  if (!v.titolo && !v.testo && !(v.righe && v.righe.length) && c) { D.voci = D.voci.filter((x) => x !== v); }
  persisti(); chiudiFoglio(); render();
}

/* ---- tasche: crea e modifica ---- */
function editorCat(id) {
  const c = id ? cat(id) : { nome: "", tipo: "nota", inchiostro: Object.keys(INCHIOSTRI)[D.cats.length % 8], stati: null };
  const nuovo = !id, st = STATI[c.tipo] ? stati(c) : null;
  foglio(`<h2>${nuovo ? "Nuovo timbro" : "Modifica tasca"}</h2><form id="fc" data-id="${id || ""}">
    <label for="c-n">Nome</label><input id="c-n" value="${esc(c.nome)}" maxlength="28" placeholder="Es. Ricette, Regali, Musica…">
    <label for="c-t">Come ci scrivi dentro</label><select id="c-t" ${nuovo ? "" : "disabled"}>${Object.entries(TIPI).map(([k, n]) => `<option value="${k}"${k === c.tipo ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
    <div id="c-st-box"${st || nuovo ? "" : " hidden"}><label for="c-st">I tre stati (separati da virgola)</label><input id="c-st" value="${esc((st || STATI.media).join(", "))}" placeholder="da fare, in corso, fatto"></div>
    <label>Inchiostro</label><div class="inchiostri">${Object.entries(INCHIOSTRI).map(([k, col]) => `<label><input type="radio" name="ink" value="${k}"${k === c.inchiostro ? " checked" : ""}><span style="--c:${col}"></span><span class="visto">${k}</span></label>`).join("")}</div>
    <div class="fila"><button class="pieno" type="submit">${nuovo ? "Crea" : "Salva"}</button><button class="contorno" type="button" data-az="chiudi">Chiudi</button></div>
    ${!nuovo && id !== "sparse" ? `<div class="fila"><button class="rosso" type="button" data-az="eliminacat">Elimina questa tasca</button></div>` : ""}</form>`);
  const tipoSel = $("#c-t"), box = $("#c-st-box");
  tipoSel.addEventListener("change", () => { box.hidden = !STATI[tipoSel.value]; });
  box.hidden = !STATI[tipoSel.value];
}

function salvaCat(f) {
  const nome = $("#c-n").value.trim(); if (!nome) { avvisa("Dai un nome alla tasca."); return; }
  const ink = (f.querySelector("input[name=ink]:checked") || {}).value || "nero";
  const tipo = $("#c-t").value;
  let st = $("#c-st").value.split(",").map((x) => x.trim()).filter(Boolean);
  if (st.length !== 3) st = STATI[tipo] || null;
  if (f.dataset.id) {
    const c = cat(f.dataset.id); c.nome = nome; c.inchiostro = ink; if (STATI[c.tipo]) c.stati = st;
  } else {
    D.cats.splice(D.cats.findIndex((x) => x.id === "sparse"), 0, { id: uid(), nome, tipo, inchiostro: ink, ...(STATI[tipo] ? { stati: st } : {}) });
  }
  persisti(); chiudiFoglio(); render();
}

/* ---- cerca ---- */
function cerca() {
  foglio(`<h2>Cerca</h2><input id="q" type="search" placeholder="Parola, titolo, etichetta…" autocomplete="off"><div id="ris"></div>`, true);
  const q = $("#q"); q.focus();
  q.addEventListener("input", () => {
    const t = q.value.trim().toLowerCase();
    const trovate = t ? D.voci.filter((v) => [v.titolo, v.testo, (v.tag || []).join(" "), (v.righe || []).map((r) => r.t).join(" "), cat(v.cat).nome].join(" ").toLowerCase().includes(t)) : [];
    $("#ris").innerHTML = t ? (trovate.length ? trovate.slice(0, 40).map((v) => biglietto(v, true)).join("") : `<p class="vuota">Niente con «${esc(q.value.trim())}».</p>`) : "";
  });
}

/* ---- impostazioni ---- */
function impostazioni() {
  const k = chiaveIA();
  foglio(`<h2>Altro</h2>
    <h4>Intelligenza artificiale ✦</h4>
    ${k ? `<p class="piccolo">Collegata (chiave ${esc(chiaveCorta())}). Il testo delle note viene mandato a Google solo quando premi un pulsante con ✦.</p><div class="fila"><button class="contorno" data-az="scollega">Scollega l'IA</button></div>`
        : `<p class="piccolo">Facoltativa. Serve una chiave gratuita di Google: vai su aistudio.google.com/apikey, creala e incollala qui. Resta solo su questo telefono. Con l'IA, dalle note scritte di getto escono schede già ordinate.</p>
           <input id="k" placeholder="Incolla qui la chiave (AIza…)" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="fila"><button class="pieno" data-az="collega">Collega</button></div>`}
    <h4>Copia di sicurezza</h4>
    <p class="piccolo">Le tue note stanno solo su questo telefono. Scarica ogni tanto una copia; la chiave dell'IA non ci finisce dentro.</p>
    <div class="fila"><button class="contorno" data-az="esporta">Scarica copia</button><button class="contorno" data-az="importa">Ripristina da copia</button></div>
    <input id="file" type="file" accept="application/json,.json" hidden>
    <div class="fila"><button class="pieno" data-az="chiudi">Chiudi</button></div>`);
  $("#file").addEventListener("change", (e) => ripristina(e.target.files[0]));
}

function esporta() {
  const blob = new Blob([JSON.stringify(D, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `bollo-copia-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  avvisa("Copia scaricata.");
}
async function ripristina(file) {
  if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    if (!datiValidi(j)) throw new Error("no");
    if (!confirm(`Questa copia ha ${j.voci.length} schede. Sostituisce tutto quello che c'è ora. Procedo?`)) return;
    D = sistema(j); persisti(); vista = { n: "home" }; chiudiFoglio(); render(); avvisa("Copia ripristinata.");
  } catch { avvisa("Questo file non sembra una copia di Bollo."); }
}

/* ---- IA: anteprima e conferma ---- */
let proposte = null;   // { voci, originali: [id|null], }
async function iaOrganizza(testi, originali) {
  foglio(`<h2 class="attesa">✦ Ci penso…</h2><p class="piccolo">Sto leggendo ${testi.length > 1 ? "le tue note" : "la tua nota"}. Non cambio niente senza il tuo OK.</p>`);
  try {
    const voci = await organizzaConIA(D, testi);
    if (!voci.length) throw new ErroreIA("vuoto", "L'IA non ha proposto niente. Riprova o scegli tu.");
    proposte = { voci, originali, testi };
    anteprimaIA();
  } catch (e) {
    foglio(`<h2>Non ci sono riuscito</h2><p>${esc(e.message || "Errore")}</p><div class="fila"><button class="pieno" data-az="chiudi">Ok</button></div>`);
  }
}
function anteprimaIA() {
  const opzioni = (v) => D.cats.map((c) => `<option value="${c.id}"${(v.categoria || (v.nuova ? "" : "sparse")) === c.id ? " selected" : ""}>${esc(c.nome)}</option>`).join("")
    + (v.nuova ? `<option value="nuova"${!v.categoria ? " selected" : ""}>＋ Nuova tasca: ${esc(v.nuova)}</option>` : "");
  foglio(`<h2>✦ Ecco come le metterei</h2>${proposte.voci.map((v, i) => `<div class="voce-ia" data-i="${i}">
      <input data-k="titolo" value="${esc(v.titolo)}" aria-label="Titolo">
      ${v.righe.length || v.testo ? `<div class="riassunto">${esc(v.righe.length ? v.righe.map((r) => "• " + r).join("\n") : v.testo)}</div>` : ""}
      <select data-k="cat" aria-label="Tasca">${opzioni(v)}</select></div>`).join("")}
    <div class="fila"><button class="pieno" data-az="confermaia">Conferma</button><button class="contorno" data-az="chiudi">Annulla</button></div>`, true);
}
function confermaIA() {
  const ora = Date.now(); let n = 0;
  const create = {};
  document.querySelectorAll(".voce-ia").forEach((box) => {
    const p = proposte.voci[+box.dataset.i];
    let id = box.querySelector("[data-k=cat]").value;
    if (id === "nuova") {
      if (!create[p.nuova]) { create[p.nuova] = uid(); D.cats.splice(D.cats.findIndex((x) => x.id === "sparse"), 0, { id: create[p.nuova], nome: p.nuova, tipo: p.righe.length ? "lista" : "nota", inchiostro: Object.keys(INCHIOSTRI)[D.cats.length % 8] }); }
      id = create[p.nuova];
    }
    const c = cat(id), titolo = box.querySelector("[data-k=titolo]").value.trim() || p.titolo;
    const righe = (c.tipo === "lista" ? (p.righe.length ? p.righe : [titolo]) : []).map((t) => ({ t, f: false }));
    const testo = c.tipo === "lista" ? "" : p.testo || (p.righe.length ? p.righe.join("\n") : "");
    aggiungiA(c.id, { titolo: c.tipo === "lista" ? "" : titolo, testo, righe, tag: p.tag, creata: ora, mod: ora });
    n++;
  });
  proposte.originali.forEach((id) => { if (id) D.voci = D.voci.filter((v) => v.id !== id); });
  if (proposte.pulisci) $("#scrivi").value = "";
  persisti(); proposte = null; chiudiFoglio(); render(); avvisa(`Fatto: ${n} ${n === 1 ? "scheda ordinata" : "schede ordinate"}.`);
}

/* ================= EVENTI ================= */
const azioni = {
  tasca: (el) => { vista = { n: "cat", id: el.dataset.id }; mostraArch = false; history.pushState({ c: 1 }, ""); render(); scrollTo(0, 0); },
  indietro: () => history.back(),
  cerca, imp: impostazioni, nuovacat: () => editorCat(null),
  modcat: () => editorCat(vista.id),
  chiudi: chiudiFoglio,
  arch: () => { mostraArch = !mostraArch; render(); },
  nuova: () => {
    const c = cat(vista.id);
    const v = aggiungiA(c.id, { titolo: "", testo: "", righe: [], stato: 0, voto: 0, tag: [] });
    persisti(); render(); editor(v.id);
  },
  apri: (el) => editor(el.closest(".bigl").dataset.id),
  stato: (el) => {
    const v = D.voci.find((x) => x.id === el.closest(".bigl").dataset.id), c = cat(v.cat);
    v.stato = ((v.stato || 0) + 1) % 3; v.mod = Date.now(); appenaBollata = v.id; persisti();
    const prima = appenaBollata; render(); appenaBollata = prima;
    if (document.querySelector(`.bigl[data-id="${v.id}"] .bollo`)) { /* animazione già applicata in render via classe */ }
  },
  spunta: (el) => {
    const v = D.voci.find((x) => x.id === el.closest(".bigl").dataset.id), r = v.righe[+el.dataset.i];
    r.f = !r.f; v.mod = Date.now(); persisti(); const y = scrollY; render(); scrollTo(0, y);
  },
  casa: (el) => {
    const v = mettiIn(el.dataset.id, inAttesa); $("#scrivi").value = ""; autoAltezza();
    chiudiFoglio(); render(); avvisa(`Messa in «${cat(el.dataset.id).nome}».`);
  },
  ia1: () => { proposte = null; iaOrganizza([inAttesa], [null]).then(() => { if (proposte) proposte.pulisci = true; }); },
  ordina: () => {
    const vs = D.voci.filter((v) => v.cat === "sparse" && !v.arch).slice(0, 25);
    iaOrganizza(vs.map((v) => [v.titolo, v.testo].filter(Boolean).join("\n")), vs.map((v) => v.id));
  },
  confermaia: confermaIA,
  archivia: () => { const v = D.voci.find((x) => x.id === $("#fe").dataset.id); v.arch = !v.arch; v.mod = Date.now(); persisti(); chiudiFoglio(); render(); avvisa(v.arch ? "Archiviata." : "Ripristinata."); },
  elimina: () => {
    if (!confirm("Eliminare questa scheda? Non si può rimettere.")) return;
    D.voci = D.voci.filter((x) => x.id !== $("#fe").dataset.id); persisti(); chiudiFoglio(); render();
  },
  eliminacat: () => {
    const c = cat($("#fc").dataset.id), n = D.voci.filter((v) => v.cat === c.id).length;
    if (!confirm(n ? `«${c.nome}» ha ${n} schede: le sposto in Sparse e tolgo la tasca. Procedo?` : `Eliminare la tasca «${c.nome}»?`)) return;
    D.voci.forEach((v) => { if (v.cat === c.id) v.cat = "sparse"; });
    D.cats = D.cats.filter((x) => x !== c); persisti(); vista = { n: "home" }; nascondi(); render();
  },
  collega: async (el) => {
    el.disabled = true; el.textContent = "Controllo…";
    try { await collegaChiave($("#k").value); avvisa("IA collegata."); impostazioni(); }
    catch (e) { el.disabled = false; el.textContent = "Collega"; avvisa(e.message); }
  },
  scollega: () => { togliChiaveIA(); impostazioni(); avvisa("IA scollegata."); },
  esporta, importa: () => $("#file").click(),
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-az]");
  if (!el || el.tagName === "FORM") return;
  const f = azioni[el.dataset.az];
  if (f) { e.preventDefault(); f(el); }
});
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (f.id === "barra") return;
  e.preventDefault();
  if (f.id === "fe") salvaEditor(f);
  else if (f.id === "fc") salvaCat(f);
  else if (f.dataset.az === "aggiungiriga") {
    const inp = f.querySelector("input"), t = inp.value.trim(); if (!t) return;
    const v = D.voci.find((x) => x.id === f.closest(".bigl").dataset.id);
    v.righe.push({ t, f: false }); v.mod = Date.now(); persisti();
    const y = scrollY; render(); scrollTo(0, y);
    const nuovo = document.querySelector(`.bigl[data-id="${v.id}"] .aggiungi input`); if (nuovo) nuovo.focus();
  }
});

/* barra per scrivere */
const barra = $("#barra"), scrivi = $("#scrivi");
function autoAltezza() { scrivi.style.height = "auto"; scrivi.style.height = Math.min(scrivi.scrollHeight, 120) + "px"; }
scrivi.addEventListener("input", autoAltezza);
barra.addEventListener("submit", (e) => {
  e.preventDefault();
  const t = scrivi.value.trim(); if (!t) return;
  if (vista.n === "cat") { mettiIn(vista.id, t); scrivi.value = ""; autoAltezza(); render(); avvisa("Aggiunta."); }
  else sceltaCasa(t);
});

render();
