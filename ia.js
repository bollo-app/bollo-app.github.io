/* ia.js — l'intelligenza artificiale (Gemini di Google), SOLO se tu incolli la tua chiave gratuita.
   La chiave resta su questo telefono: non va nelle copie di sicurezza né su GitHub.
   Il testo delle note viene mandato a Google solo quando premi un pulsante con la stella ✦. */

const CHIAVE_IA = "bollo.chiave";
const API_IA = "https://generativelanguage.googleapis.com/v1beta";
const MODELLI_IA = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"];

class ErroreIA extends Error { constructor(tipo, msg) { super(msg); this.tipo = tipo; } }

function chiaveIA() { try { return localStorage.getItem(CHIAVE_IA) || ""; } catch { return ""; } }
function chiaveCorta() { const k = chiaveIA(); return k ? `${k.slice(0, 4)}…${k.slice(-4)}` : ""; }
function togliChiaveIA() { localStorage.removeItem(CHIAVE_IA); }

async function rete(url, opz) {
  try { return await fetch(url, opz); }
  catch { throw new ErroreIA("rete", "Serve internet per usare l'IA. Controlla la connessione e riprova."); }
}

async function leggiErrore(r) {
  let txt = "";
  try { txt = JSON.stringify(await r.json()); } catch { /* niente */ }
  if (/API_KEY_INVALID|API key not valid|API key expired/i.test(txt) || r.status === 401 || r.status === 403)
    return new ErroreIA("chiave", "La chiave non funziona: controlla di averla copiata tutta, oppure creane una nuova su aistudio.google.com/apikey.");
  if (r.status === 429) return new ErroreIA("limite", "Per adesso hai finito le richieste gratuite di Google. Riprova tra un minuto.");
  if (r.status === 404) return new ErroreIA("modello", "Modello non trovato");
  if (r.status >= 500) return new ErroreIA("server", "Google è sovraccarico. Riprova tra poco.");
  return new ErroreIA("richiesta", "Google non ha accettato la richiesta.");
}

// Collega la chiave: la controllo subito con una domanda leggerissima
async function collegaChiave(k) {
  k = String(k || "").trim().replace(/\s+/g, "").replace(/^["']|["']$/g, "");
  if (!/^[\w-]{20,}$/.test(k)) throw new ErroreIA("chiave", "Questa non sembra una chiave: di solito comincia con «AIza» ed è lunga circa 39 caratteri.");
  const r = await rete(`${API_IA}/models?pageSize=1`, { headers: { "x-goog-api-key": k } });
  if (!r.ok) throw await leggiErrore(r);
  localStorage.setItem(CHIAVE_IA, k);
}

// Fa una domanda e si aspetta una risposta in JSON. Se un modello non c'è più, prova il successivo.
async function chiediIA(sistema, utente, schema) {
  const k = chiaveIA();
  if (!k) throw new ErroreIA("chiave", "Prima collega l'IA nelle impostazioni: serve la chiave gratuita di Google.");
  let ultimo = new ErroreIA("richiesta", "Google non ha risposto.");
  for (const modello of MODELLI_IA) {
    for (const conSchema of [true, false]) {
      const cfg = { temperature: 0.2, responseMimeType: "application/json" };
      if (conSchema) cfg.responseSchema = schema;
      const r = await rete(`${API_IA}/models/${modello}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": k, "Content-Type": "application/json" },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: "user", parts: [{ text: utente }] }], generationConfig: cfg }),
      });
      if (!r.ok) {
        const e = await leggiErrore(r);
        if (e.tipo === "chiave") throw e;
        ultimo = e;
        if (e.tipo === "richiesta" && conSchema) continue;   // riprovo senza schema
        break;                                                // modello successivo
      }
      const j = await r.json();
      const parti = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      let t = parti.filter((p) => p.text && !p.thought).map((p) => p.text).join("").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
      try { return JSON.parse(t); } catch { ultimo = new ErroreIA("formato", "La risposta dell'IA era incompleta. Riprova."); break; }
    }
  }
  throw ultimo;
}

const SCHEMA_VOCI = {
  type: "OBJECT",
  properties: {
    voci: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          da: { type: "INTEGER" },
          categoria: { type: "STRING" },
          nuova_categoria: { type: "STRING" },
          titolo: { type: "STRING" },
          testo: { type: "STRING" },
          righe: { type: "ARRAY", items: { type: "STRING" } },
          tag: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["da", "titolo"],
      },
    },
  },
  required: ["voci"],
};

/* Dà in pasto all'IA uno o più testi scritti di fretta e riceve voci ordinate.
   Ogni voce porta "da" = l'indice del testo da cui nasce (un testo può diventare più voci). */
async function organizzaConIA(D, testi) {
  const elenco = D.cats.filter((c) => c.id !== "sparse").map((c) => `- id "${c.id}": ${c.nome} (tipo ${c.tipo}: ${TIPI[c.tipo]})`).join("\n");
  const sistema =
    "Sei l'assistente di un'app personale di appunti, scritta in italiano. Ricevi appunti buttati giù in fretta e li ordini.\n" +
    "Per ogni appunto scegli la categoria più adatta tra quelle esistenti (campo categoria = id esatto). Se nessuna va bene, lascia categoria vuota e proponi un nome breve in nuova_categoria.\n" +
    "Se un appunto contiene più cose distinte (es. più elementi della spesa non sono distinte: vanno insieme in righe; ma un libro e un film sì), puoi creare più voci con lo stesso 'da'.\n" +
    "Regole per tipo: lista → metti ogni elemento in righe e un titolo breve; parole → titolo = la parola nella lingua originale, testo = traduzione in italiano (aggiungi la traduzione se manca); media → titolo = titolo dell'opera, testo = eventuale autore o nota; idea → titolo breve, testo = l'idea resa chiara e strutturata, con eventuali passi successivi una per riga; nota → titolo breve e testo ripulito.\n" +
    "Non inventare fatti che non sono nel testo. Tag: da 0 a 3 parole singole minuscole, solo se utili. Scrivi nella lingua dell'appunto.\n\nCategorie esistenti:\n" + elenco;
  const utente = testi.map((t, i) => `[${i}] ${t}`).join("\n\n");
  const r = await chiediIA(sistema, utente, SCHEMA_VOCI);
  const voci = Array.isArray(r && r.voci) ? r.voci : [];
  return voci.filter((v) => v && typeof v.titolo === "string").map((v) => ({
    da: Number.isInteger(v.da) && v.da >= 0 && v.da < testi.length ? v.da : 0,
    categoria: D.cats.some((c) => c.id === v.categoria) ? v.categoria : "",
    nuova: String(v.nuova_categoria || "").trim().slice(0, 30),
    titolo: String(v.titolo || "").trim().slice(0, 120),
    testo: String(v.testo || "").trim(),
    righe: Array.isArray(v.righe) ? v.righe.map((x) => String(x).trim()).filter(Boolean) : [],
    tag: Array.isArray(v.tag) ? v.tag.map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 3) : [],
  }));
}
