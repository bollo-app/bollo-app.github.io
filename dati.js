/* dati.js — dove stanno le tue cose. Tutto resta SOLO su questo telefono (localStorage).
   Le copie di sicurezza sono file che scarichi tu; la chiave dell'IA non ci finisce mai dentro. */

const CHIAVE_DATI = "bollo.dati";

// Gli inchiostri: pochi, come in una vera scatola di timbri
const INCHIOSTRI = {
  rosso: "#b3261e", blu: "#1d3f8f", verde: "#1f6b45", viola: "#5b2a86",
  arancio: "#bf5200", petrolio: "#0e6b72", senape: "#7d6100", magenta: "#a3185f", nero: "#2a2d31",
};

// Cosa sa fare ogni "tipo" di tasca
const TIPI = {
  nota: "Appunti liberi",
  lista: "Lista con spunte",
  parole: "Parole e traduzioni",
  media: "Libri, film, cose da seguire",
  idea: "Idee e progetti",
};
const STATI = {
  media: ["da fare", "in corso", "fatto"],
  idea: ["idea", "in lavoro", "fatto"],
  parole: ["da imparare", "in studio", "imparata"],
};

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

function categorieIniziali() {
  return [
    { id: "libri", nome: "Libri", tipo: "media", inchiostro: "blu", stati: ["da leggere", "in lettura", "letto"] },
    { id: "film", nome: "Film e serie", tipo: "media", inchiostro: "rosso", stati: ["da vedere", "in corso", "visto"] },
    { id: "parole", nome: "Parole inglesi", tipo: "parole", inchiostro: "verde", stati: STATI.parole },
    { id: "spesa", nome: "Spesa", tipo: "lista", inchiostro: "arancio" },
    { id: "fare", nome: "Da fare", tipo: "lista", inchiostro: "magenta" },
    { id: "idee", nome: "Idee", tipo: "idea", inchiostro: "viola", stati: STATI.idea },
    { id: "progetti", nome: "Progetti", tipo: "idea", inchiostro: "petrolio", stati: ["idea", "in lavoro", "finito"] },
    sparse(),
  ];
}
function sparse() { return { id: "sparse", nome: "Sparse", tipo: "nota", inchiostro: "nero" }; }

function datiIniziali() { return { v: 1, cats: categorieIniziali(), voci: [] }; }

function caricaDati() {
  try {
    const j = JSON.parse(localStorage.getItem(CHIAVE_DATI));
    if (datiValidi(j)) return sistema(j);
  } catch { /* primo avvio o dati rovinati */ }
  return datiIniziali();
}
function datiValidi(j) {
  return j && Array.isArray(j.cats) && Array.isArray(j.voci) && j.cats.every((c) => c && c.id && c.nome && TIPI[c.tipo]) && j.voci.every((v) => v && v.id);
}
function sistema(j) {
  if (!j.cats.some((c) => c.id === "sparse")) j.cats.push(sparse());
  j.voci.forEach((v) => { if (!j.cats.some((c) => c.id === v.cat)) v.cat = "sparse"; });
  return j;
}
function salvaDati(D) {
  try { localStorage.setItem(CHIAVE_DATI, JSON.stringify(D)); return true; }
  catch { return false; }
}

/* ---------- Capire dove va una frase scritta di getto (senza internet) ---------- */
const PAROLE_CHIAVE = {
  libri: /\b(libro|libri|romanzo|leggere|autore|saggio|capitolo|biografia)\b/i,
  film: /\b(film|serie|stagione|episodio|guardare|vedere|netflix|regista|documentario|cinema)\b/i,
  parole: /(=|→|->|=>)|\b(traduc\w+|significa)\b/i,
  spesa: /\b(latte|pane|uova|pasta|frutta|verdura|comprare|spesa|acqua|burro|riso|formaggio|carne|pesce|detersivo|caff[eè]|yogurt|mele|banane|pomodori)\b/i,
  fare: /\b(chiamare|ricordare|pagare|prenotare|mandare|appuntamento|portare|ritirare|domani|scadenza|ricordarmi|devo)\b/i,
  idee: /\b(idea|e se|potrei|invenzione|sarebbe bello)\b/i,
  progetti: /\b(progetto|sviluppare|app per|sito|funzione|prototipo)\b/i,
};

// Restituisce gli id delle categorie, dalla più probabile alla meno
function suggerisci(D, testo) {
  const t = String(testo || "");
  const punti = new Map();
  for (const c of D.cats) {
    if (c.id === "sparse") continue;
    let p = 0;
    if (PAROLE_CHIAVE[c.id] && PAROLE_CHIAVE[c.id].test(t)) p += 3;
    // le categorie inventate da te: valgono le parole del loro nome
    for (const w of c.nome.toLowerCase().split(/\s+/)) if (w.length > 3 && t.toLowerCase().includes(w.slice(0, Math.max(4, w.length - 2)))) p += 2;
    if (p) punti.set(c.id, p);
  }
  // più righe corte di fila sembrano una lista
  const righe = t.split(/\n/).map((x) => x.trim()).filter(Boolean);
  if (righe.length >= 3 && righe.every((r) => r.length < 35)) {
    for (const c of D.cats) if (c.tipo === "lista") punti.set(c.id, (punti.get(c.id) || 0) + 1);
  }
  const ordinati = [...punti.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  return ordinati;
}

// Trasforma il testo scritto di getto in una voce adatta al tipo della tasca
function costruisciVoce(cat, testo) {
  const t = String(testo).trim();
  const righe = t.split(/\n/).map((x) => x.trim()).filter(Boolean);
  const base = { titolo: "", testo: "", righe: [], stato: 0, voto: 0, tag: [] };
  if (cat.tipo === "lista") {
    let parti = righe;
    if (righe.length === 1 && /,/.test(t) && t.length < 140) parti = t.split(",").map((x) => x.trim()).filter(Boolean);
    base.righe = parti.map((x) => ({ t: x.replace(/^[-*•]\s*/, ""), f: false }));
    return base;
  }
  if (cat.tipo === "parole") {
    const m = /^(.+?)\s*(?:=>|->|→|=|:)\s*(.+)$/s.exec(righe[0] || "");
    if (m) { base.titolo = m[1].trim(); base.testo = m[2].trim(); }
    else { base.titolo = righe[0] || t; base.testo = righe.slice(1).join("\n"); }
    return base;
  }
  if (righe.length === 1 && t.length <= 70) { base.titolo = t; return base; }
  base.titolo = (righe[0] || "").slice(0, 70);
  base.testo = righe.length > 1 ? righe.slice(1).join("\n") : t;
  return base;
}
