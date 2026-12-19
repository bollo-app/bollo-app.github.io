/* dati.js — dove stanno le tue cose. Tutto resta SOLO su questo telefono (localStorage).
   Le copie di sicurezza sono file che salvi tu; la chiave dell'IA non ci finisce mai dentro.
   Se trovo le note della vecchia versione (Bollo), le porto qui da solo. */
"use strict";

const CHIAVE_DATI = "note.dati";
const CHIAVI_VECCHIE = ["bollo.dati"];
const CHIAVE_PREF = "note.pref";
const CHIAVE_PRIMA = "note.prima-del-ripristino";

// I colori delle sezioni: ognuno è una sfumatura da "a" a "b". scuro = scritte scure sopra.
const COLORI = {
  viola: { nome: "Viola", a: "#6A5BFF", b: "#A45CFF" },
  corallo: { nome: "Corallo", a: "#FF4566", b: "#FF8159" },
  mare: { nome: "Mare", a: "#0A9FE8", b: "#1CC9AE" },
  prato: { nome: "Prato", a: "#0E9F5B", b: "#56C445" },
  arancia: { nome: "Arancia", a: "#FF6B1A", b: "#FFA63D" },
  sole: { nome: "Sole", a: "#FFB800", b: "#FFDD55", scuro: true },
  cielo: { nome: "Cielo", a: "#3563FF", b: "#3EA8FF" },
  magenta: { nome: "Magenta", a: "#D93BC0", b: "#FF5F9E" },
  menta: { nome: "Menta", a: "#16C79A", b: "#8EF0C4", scuro: true },
  lampone: { nome: "Lampone", a: "#B5124F", b: "#E5406F" },
  terra: { nome: "Terra", a: "#A8541F", b: "#DB8E43" },
  notte: { nome: "Notte", a: "#353C5C", b: "#58628A" },
};

const TIPI = {
  lista: { nome: "Lista con spunte", desc: "Spesa, cose da fare, valigia", ico: "spunta" },
  media: { nome: "Da leggere o guardare", desc: "Libri, film, serie, podcast", ico: "film" },
  parole: { nome: "Parole e traduzioni", desc: "Vocabolario, con il ripasso", ico: "parole" },
  idea: { nome: "Idee e progetti", desc: "Cose da sviluppare un passo alla volta", ico: "lampadina" },
  segreti: { nome: "Credenziali", desc: "Accessi e password, sotto chiave", ico: "lucchetto" },
  nota: { nome: "Note libere", desc: "Appunti di ogni tipo", ico: "penna" },
};
// Sezioni dove il testo è TUO e resta identico: l'IA non lo può toccare
const TESTUALI = ["idea", "nota"];
const STATI_TIPO = {
  media: ["da fare", "in corso", "fatto"],
  parole: ["da imparare", "in studio", "imparata"],
  idea: ["idea", "in lavoro", "fatta"],
};

const PREDEFINITE = {
  libri: { nome: "Libri", tipo: "media", colore: "viola", icona: "libro", size: "half", stati: ["da leggere", "in lettura", "letto"] },
  film: { nome: "Film e serie", tipo: "media", colore: "corallo", icona: "film", size: "half", stati: ["da vedere", "in corso", "visto"] },
  spesa: { nome: "Spesa", tipo: "lista", colore: "prato", icona: "carrello", size: "full" },
  fare: { nome: "Da fare", tipo: "lista", colore: "arancia", icona: "spunta", size: "half" },
  idee: { nome: "Idee", tipo: "idea", colore: "sole", icona: "lampadina", size: "half", stati: ["idea", "in lavoro", "fatta"] },
  parole: { nome: "Parole inglesi", tipo: "parole", colore: "mare", icona: "parole", size: "half", stati: ["da imparare", "in studio", "imparata"] },
  progetti: { nome: "Progetti", tipo: "idea", colore: "cielo", icona: "strati", size: "half", stati: ["idea", "in corso", "finito"] },
  credenziali: { nome: "Credenziali", tipo: "segreti", colore: "lampone", icona: "lucchetto", size: "full", lock: true },
  sparse: { nome: "Sparse", tipo: "nota", colore: "notte", icona: "graffetta", size: "full" },
};
const ORDINE_INIZIALE = ["libri", "film", "spesa", "fare", "idee", "parole", "progetti", "credenziali", "sparse"];
const ORDINE_BOLLO = "libri,film,parole,spesa,fare,idee,progetti,sparse";
const DA_INCHIOSTRO = { rosso: "corallo", blu: "viola", verde: "prato", viola: "viola", arancio: "arancia", petrolio: "mare", senape: "sole", magenta: "magenta", nero: "notte" };

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function clona(o) { return JSON.parse(JSON.stringify(o)); }

function datiIniziali() {
  return { v: 3, cats: ORDINE_INIZIALE.map((id) => ({ id, ...clona(PREDEFINITE[id]), hidden: false })), voci: [] };
}

function datiValidi(j) { return !!(j && typeof j === "object" && Array.isArray(j.cats) && Array.isArray(j.voci)); }

// Rende sicuri e completi i dati (anche quelli di Bollo o di una copia vecchia)
function normalizza(j) {
  const v1 = !j.v || j.v < 2;
  let cats = j.cats.filter((c) => c && c.id && c.nome && TIPI[c.tipo]).map((c) => {
    const p = PREDEFINITE[c.id];
    const n = {
      id: String(c.id), nome: String(c.nome).slice(0, 28), tipo: c.tipo,
      colore: !v1 && COLORI[c.colore] ? c.colore : (p ? p.colore : DA_INCHIOSTRO[c.inchiostro] || "notte"),
      icona: !v1 && ICONE[c.icona] ? c.icona : (p ? p.icona : TIPI[c.tipo].ico),
      size: c.size === "full" || c.size === "half" ? c.size : (p ? p.size : "half"),
      hidden: !!c.hidden, lock: !!c.lock && c.id !== "sparse",
    };
    if (STATI_TIPO[c.tipo]) n.stati = Array.isArray(c.stati) && c.stati.length === 3 ? c.stati.map((s) => String(s).slice(0, 20)) : clona(p && p.stati ? p.stati : STATI_TIPO[c.tipo]);
    return n;
  });
  // le sezioni di Bollo mai toccate prendono il nuovo ordine
  if (v1 && cats.map((c) => c.id).join() === ORDINE_BOLLO) cats = ORDINE_INIZIALE.map((id) => cats.find((c) => c.id === id)).filter(Boolean);
  const visti = new Set();
  cats = cats.filter((c) => !visti.has(c.id) && visti.add(c.id));
  if (!cats.some((c) => c.id === "sparse")) cats.push({ id: "sparse", ...clona(PREDEFINITE.sparse), hidden: false });
  // la casella Credenziali arriva una volta sola: se poi la elimini non torna
  if (!(j.v >= 3) && !cats.some((c) => c.id === "credenziali"))
    cats.splice(cats.findIndex((c) => c.id === "sparse"), 0, { id: "credenziali", ...clona(PREDEFINITE.credenziali), hidden: false });
  const ids = new Set(cats.map((c) => c.id));
  const d = { v: 3, cats, voci: j.voci.filter((v) => v && v.id).map((v) => normVoce(v, ids)) };
  if (j.cassa && j.cassa.id && j.cassa.pw) d.cassa = clona(j.cassa);   // le sezioni bloccate, cifrate (vedi cassa.js)
  return d;
}
function normVoce(v, ids) {
  return {
    id: String(v.id),
    cat: ids.has(v.cat) ? v.cat : "sparse",
    titolo: String(v.titolo || ""),
    testo: String(v.testo || ""),
    stile: pulisciStile(v.stile, String(v.testo || "")),
    righe: (Array.isArray(v.righe) ? v.righe : []).filter((r) => r && r.t != null && String(r.t).trim())
      .map((r) => ({ id: r.id ? String(r.id) : uid(), t: String(r.t), f: !!r.f })),
    stato: [0, 1, 2].includes(v.stato) ? v.stato : 0,
    voto: Math.max(0, Math.min(5, v.voto | 0)),
    tag: (Array.isArray(v.tag) ? v.tag : []).map((t) => String(t)).filter(Boolean).slice(0, 8),
    arch: !!v.arch,
    creata: +v.creata || Date.now(),
    mod: +v.mod || +v.creata || Date.now(),
    ...(v.utente || v.pass ? { utente: String(v.utente || ""), pass: String(v.pass || "") } : {}),
  };
}

function caricaDati() {
  for (const k of [CHIAVE_DATI, ...CHIAVI_VECCHIE]) {
    try {
      const j = JSON.parse(localStorage.getItem(k));
      if (datiValidi(j)) {
        const d = normalizza(j);
        if (k !== CHIAVE_DATI) salvaDati(d);   // migrazione da Bollo: la vecchia copia resta lì, intatta
        return d;
      }
    } catch { /* dati rovinati: provo la chiave dopo */ }
  }
  return datiIniziali();
}
function salvaDati(D) { return cassaAperta() ? salvaCifrato() : scriviDati(D); }
function scriviDati(D) {
  try { localStorage.setItem(CHIAVE_DATI, JSON.stringify(D)); return true; }
  catch { return false; }
}

/* ---------- Capire dove va una frase scritta di getto (senza internet) ---------- */
const PAROLE_CHIAVE = {
  libri: /\b(libr[oi]|romanzo|leggere|autore|autrice|saggio|capitolo|biografia|fumetto|manga)\b/i,
  film: /\b(film|serie|stagione|episodio|guardare|vedere|netflix|prime|disney|regista|documentario|cinema|anime)\b/i,
  parole: /(\s=\s|→|->|=>)|\b(traduc\w+|significa|in inglese|meaning)\b/i,
  spesa: /\b(latte|pane|uova|pasta|frutta|verdura|comprare|spesa|acqua|burro|riso|formaggio|carne|pesce|pollo|detersivo|caff[eè]|yogurt|mele|banane|pomodori|insalata|biscotti|zucchero|farina|olio|sale|carta igienica|shampoo|dentifricio)\b/i,
  fare: /\b(chiamare|telefonare|ricordare|pagare|prenotare|mandare|scrivere a|appuntamento|portare|ritirare|domani|scadenza|ricordarmi|devo|entro|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\b/i,
  idee: /\b(idea|e se|potrei|potremmo|invenzione|sarebbe bello|magari)\b/i,
  credenziali: /\b(password|credenziali|username|nome utente|pin|accesso a|login)\b/i,
  progetti: /\b(progetto|sviluppare|app per|sito|funzione|prototipo|versione)\b/i,
};

// Gli id delle sezioni, dalla più probabile alla meno
function suggerisci(D, testo) {
  const t = String(testo || ""), basso = t.toLowerCase();
  const punti = new Map();
  for (const c of D.cats) {
    if (c.id === "sparse") continue;
    let p = 0;
    if (PAROLE_CHIAVE[c.id] && PAROLE_CHIAVE[c.id].test(t)) p += 3;
    // le sezioni inventate da te: contano le parole del loro nome
    for (const w of c.nome.toLowerCase().split(/\s+/)) if (w.length > 3 && basso.includes(w.slice(0, Math.max(4, w.length - 2)))) p += 2;
    if (p) punti.set(c.id, p);
  }
  // tante righe corte di fila sembrano una lista
  const righe = t.split(/\n/).map((x) => x.trim()).filter(Boolean);
  if (righe.length >= 3 && righe.every((r) => r.length < 35)) {
    for (const c of D.cats) if (c.tipo === "lista") punti.set(c.id, (punti.get(c.id) || 0) + 1);
  }
  return [...punti.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}

// Un titolo breve preso dalla prima riga (il testo intero resta comunque al suo posto)
function titoloDa(testo) {
  const r = (String(testo).split("\n").find((x) => x.trim()) || "").trim();
  if (r.length <= 80) return r;
  const t = r.slice(0, 78), s = t.lastIndexOf(" ");
  return (s > 40 ? t.slice(0, s) : t) + "…";
}

// Trasforma il testo scritto di getto in una voce adatta al tipo della sezione
function costruisciVoce(cat, testo) {
  const t = String(testo).trim();
  const righe = t.split(/\n/).map((x) => x.trim()).filter(Boolean);
  const base = { titolo: "", testo: "", righe: [], stato: 0, voto: 0, tag: [] };
  if (cat.tipo === "lista") {
    let parti = righe;
    if (righe.length === 1 && /,/.test(t) && t.length < 160) parti = t.split(",").map((x) => x.trim()).filter(Boolean);
    base.righe = parti.map((x) => ({ id: uid(), t: x.replace(/^[-*•·]\s*/, ""), f: false }));
    return base;
  }
  if (cat.tipo === "parole") {
    const m = /^(.+?)\s*(?:=>|->|→|=|:)\s*(.+)$/s.exec(righe[0] || "");
    if (m) { base.titolo = m[1].trim(); base.testo = m[2].trim(); }
    else { base.titolo = righe[0] || t; base.testo = righe.slice(1).join("\n"); }
    return base;
  }
  if (TESTUALI.includes(cat.tipo)) {
    base.titolo = titoloDa(testo);
    if (String(testo).trim() !== base.titolo) base.testo = String(testo);   // identico, righe vuote comprese
    return base;
  }
  if (cat.tipo === "media" && righe.length === 1) {
    const m = /^(.+?)\s+(?:-|–|—)\s+(.+)$/.exec(t) || /^(.+?)\s+di\s+([A-ZÀ-Ý].+)$/.exec(t);
    if (m) { base.titolo = m[1].trim(); base.testo = m[2].trim(); return base; }
  }
  if (righe.length === 1 && t.length <= 80) { base.titolo = t; return base; }
  base.titolo = (righe[0] || "").slice(0, 80);
  base.testo = righe.length > 1 ? righe.slice(1).join("\n") : t;
  return base;
}
