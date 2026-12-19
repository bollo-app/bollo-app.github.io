/* detta.js — scrivere con la voce. Chrome trascrive quello che dici; quando premi Stop
   l'IA (se è collegata) corregge il testo. Poi lo rileggi e scegli tu dove va. */
"use strict";

const Riconoscitore = window.SpeechRecognition || window.webkitSpeechRecognition;

/* dove = "" (non lo so ancora) o il tipo della sezione; iniziale = quello che c'è già scritto;
   fatto(testo) parte quando premi il pulsante in fondo */
function detta({ dove = "", iniziale = "", nome = "", azione = "Aggiungi", stile = "", fatto }) {
  if (!Riconoscitore) { toast("Questo browser non sa trascrivere la voce: usa il microfono della tastiera.", null, null, 6000); return; }
  const lista = dove === "lista";
  let ascolta = false, aperto = false, ric = null, provvisorio = "", prima = "", altro = null, corretto = false, lavoro = null, attesa = null, finito = false, sbagliato = "";
  const f = foglio(`<div class="detta"><div class="d-testa"><span class="d-mic">${ico("microfono")}</span><div><h2 class="f-tit"></h2><p class="d-sotto" role="status"></p></div></div>
    <textarea class="campo d-testo" aria-label="Testo dettato" placeholder="Le tue parole compaiono qui"></textarea>
    <p class="d-prov" aria-hidden="true"></p>
    <div class="d-ia" hidden><span></span><button type="button"></button></div>
    <div class="f-bottoni"></div></div>`, { alto: true, classe: "f-detta", stile, chiusura: () => { finito = true; spegni(); if (lavoro) lavoro.abort(); clearTimeout(attesa); } });
  const t = $(".d-testo", f), tit = $(".f-tit", f), sotto = $(".d-sotto", f), prov = $(".d-prov", f), riga = $(".d-ia", f), bott = $(".f-bottoni", f);
  t.value = iniziale;

  function mostra(stato, msg) {
    f.dataset.stato = stato;
    tit.textContent = { ascolto: "Ti ascolto", fine: "Un attimo", correggo: "Sistemo il testo", pronto: "Rileggi e conferma" }[stato];
    sotto.textContent = msg || { ascolto: lista ? "Di' le cose una dopo l'altra" : "Parla con calma, anche con le pause", fine: "Aspetto le ultime parole…", correggo: "L'IA corregge quello che hai detto", pronto: "Puoi ancora cambiarlo a mano" }[stato];
    t.readOnly = stato !== "pronto"; prov.textContent = "";
    riga.hidden = stato !== "pronto" || altro == null;
    if (!riga.hidden) { $("span", riga).innerHTML = corretto ? `${ico("scintilla")} Corretto dall'IA` : "Come l'hai detto"; $("button", riga).textContent = corretto ? "Rimetti com'era" : "Usa il corretto"; }
    const b = (az, cl, dentro) => `<button type="button" class="btn ${cl}" data-d="${az}">${dentro}</button>`;
    bott.innerHTML = stato === "ascolto" ? b("stop", "pri grande", `${ico("stop")} Stop`)
      : stato === "correggo" ? b("salta", "sec grande", "Lascia com'è")
      : stato === "pronto" ? b("ancora", "sec", `${ico("microfono")} Ancora`) + b("ok", "pri", `${ico("check")} ${esc(azione)}`) : "";
    if (stato === "pronto") t.scrollTop = 0;
  }
  function aggiungi(frase) {
    frase = frase.trim(); if (!frase) return;
    frase = frase[0].toUpperCase() + frase.slice(1);
    if (!lista && !/[.!?…]$/.test(frase)) frase += ".";
    const p = t.value.trimEnd();
    t.value = p ? p + (lista ? "\n" : " ") + frase : frase;
    t.scrollTop = t.scrollHeight;
  }
  // Ogni frase è un ascolto breve: finito uno ne parte un altro, finché non premi Stop (come in Sogni)
  function ancora() {
    if (!ascolta || finito) return;
    const r = ric = new Riconoscitore();
    r.lang = "it-IT"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    provvisorio = "";
    r.onresult = (e) => {
      let fin = "", pr = "";
      for (let i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript; else pr += e.results[i][0].transcript; }
      provvisorio = pr; prov.textContent = pr ? "… " + pr : "";
      f.classList.toggle("sente", !!pr);
      if (fin) { aggiungi(fin); provvisorio = ""; }
    };
    r.onerror = (e) => {
      const permesso = "Chrome non ha il permesso del microfono: consentilo nelle impostazioni del sito.";
      const m = { "not-allowed": permesso, "service-not-allowed": permesso, network: "Per dettare serve internet. Senza, usa il microfono della tastiera.", "audio-capture": "Non trovo il microfono." }[e.error];
      if (m) { ascolta = false; sbagliato = m; }   // "no-speech" e "aborted": si riparte da soli
    };
    r.onend = () => {
      aperto = false; f.classList.remove("sente");
      if (provvisorio) { aggiungi(provvisorio); provvisorio = ""; }
      if (ascolta) setTimeout(ancora, 150); else dopo();
    };
    try { r.start(); aperto = true; } catch { setTimeout(ancora, 400); }
  }
  function avvia() { prima = t.value.trimEnd(); altro = null; corretto = false; sbagliato = ""; ascolta = true; vibra(12); mostra("ascolto"); ancora(); }
  function spegni() { ascolta = false; aperto = false; if (ric) { ric.onresult = ric.onend = ric.onerror = null; try { ric.abort(); } catch { /* già fermo */ } } }
  function stop() {
    if (!ascolta) return;
    ascolta = false; vibra(10); mostra("fine");
    if (!aperto) { dopo(); return; }
    try { ric.stop(); } catch { /* già fermo */ }
    // le ultime parole arrivano in ritardo: le aspetto al massimo 3 secondi
    attesa = setTimeout(() => { if (provvisorio) { aggiungi(provvisorio); provvisorio = ""; } spegni(); dopo(); }, 3000);
  }
  async function dopo() {
    clearTimeout(attesa);
    if (finito || lavoro) return;
    const tutto = t.value, pezzo = tutto.startsWith(prima) ? tutto.slice(prima.length).trim() : tutto.trim();
    if (!pezzo) { mostra("pronto", sbagliato || "Non ho sentito niente: premi «Ancora» e riprova"); return; }
    if (!chiaveIA()) { mostra("pronto", "Per la correzione automatica collega l'IA nelle impostazioni"); return; }
    const mio = lavoro = new AbortController();
    mostra("correggo");
    let msg = sbagliato;
    try {
      const nuovo = await correggiDettato(pezzo, dove, nome, mio.signal);
      if (finito) return;
      altro = tutto; corretto = true;
      t.value = prima ? prima + (lista || /\n/.test(prima + nuovo) ? "\n" : " ") + nuovo : nuovo;
      vibra([8, 30, 8]);
    } catch (e) { if (e.tipo !== "annullato") msg = `Non corretto. ${e.message}`; }
    lavoro = null;
    if (!finito) mostra("pronto", msg);
  }
  bott.addEventListener("click", (e) => {
    const b = e.target.closest("[data-d]"); if (!b) return;
    const d = b.dataset.d;
    if (d === "stop") stop();
    else if (d === "salta") { if (lavoro) lavoro.abort(); }
    else if (d === "ancora") avvia();
    else if (d === "ok") {
      const x = t.value;
      if (!x.trim()) { toast("Non c'è ancora niente da aggiungere"); return; }
      vibra(10); chiudi(1, () => fatto(x));
    }
  });
  $("button", riga).addEventListener("click", () => { const x = t.value; t.value = altro; altro = x; corretto = !corretto; vibra(6); mostra("pronto"); });
  avvia();
}

// Dalla barra in basso: nella home poi scegli dove va, dentro una sezione finisce lì
function dettaBarra() {
  const c = vista.n === "cat" ? cat(vista.id) : null;
  scrivi.blur();
  detta({
    dove: c ? c.tipo : "", nome: c ? c.nome : "", iniziale: scrivi.value.trim(), stile: c ? stileCat(c) : "",
    azione: c ? "Aggiungi" : "Scegli dove",
    fatto: (t) => (c ? aggiungiQui(t) : doveLaMetto(t)),
  });
}
// Dentro una scheda aperta: il testo entra dove avevi il cursore
function dettaEditor() {
  const ed = foglioInCima(), c = catO(voce(ed.dataset.voce).cat);
  detta({
    dove: c.tipo, nome: c.nome, azione: "Inserisci", stile: stileCat(c),
    fatto: (t) => {
      const r = $("#e-r", ed), x = $("#e-x", ed);
      if (r) { r.value = [r.value.trimEnd(), t].filter(Boolean).join("\n"); r.dispatchEvent(new Event("input", { bubbles: true })); }
      else if (x && x.ricco) x.ricco.inserisci(t);
    },
  });
}
