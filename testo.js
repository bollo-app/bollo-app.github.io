/* testo.js — scrivere come in un documento: carattere, grandezza, colore, evidenziatore.
   Il testo resta SEMPRE testo puro (v.testo), identico a come lo scrivi: lo stile sta a parte, in v.stile,
   come elenco di pezzi [inizio, lunghezza, "b d24 c-rosso h-giallo f-lora"]. Così Copia, cerca e IA vedono solo il testo. */
"use strict";

const CARATTERI = { "": "Normale", lora: "Libro", playfair: "Elegante", nunito: "Tondo", caveat: "A mano", oswald: "Stretto", mono: "Macchina" };
const MISURE = [13, 15, 17, 20, 24, 30, 38, 48];
const MISURA_BASE = 17;
const TINTE = { rosso: "Rosso", arancio: "Arancione", oro: "Oro", verde: "Verde", azzurro: "Azzurro", blu: "Blu", viola: "Viola", rosa: "Rosa", grigio: "Grigio" };
const PENNE = { giallo: "Giallo", verde: "Verde", azzurro: "Azzurro", rosa: "Rosa", arancio: "Arancione", viola: "Viola" };

/* ---------- lo stile di un pezzo: da testo a oggetto e ritorno (scarta quello che non conosce) ---------- */
function leggiStile(s) {
  const o = {};
  for (const p of String(s || "").split(" ")) {
    if (/^[bius]$/.test(p)) o[p] = true;
    else if (/^d\d+$/.test(p) && MISURE.includes(+p.slice(1))) o.d = +p.slice(1);
    else if (p.startsWith("f-") && p.length > 2 && Object.hasOwn(CARATTERI, p.slice(2))) o.f = p.slice(2);
    else if (p.startsWith("c-") && Object.hasOwn(TINTE, p.slice(2))) o.c = p.slice(2);
    else if (p.startsWith("h-") && Object.hasOwn(PENNE, p.slice(2))) o.h = p.slice(2);
  }
  return o;
}
function scriviStile(o) {
  return [o.b && "b", o.i && "i", o.u && "u", o.s && "s", o.d && o.d !== MISURA_BASE && "d" + o.d, o.f && "f-" + o.f, o.c && "c-" + o.c, o.h && "h-" + o.h].filter(Boolean).join(" ");
}

/* ---------- pezzi <-> uno stile per ogni lettera ---------- */
function perLettera(stile, n) {
  const a = new Array(n).fill("");
  for (const p of Array.isArray(stile) ? stile : []) {
    if (!Array.isArray(p)) continue;
    const da = Math.max(0, p[0] | 0), fine = Math.min(n, (p[0] | 0) + (p[1] | 0)), s = scriviStile(leggiStile(p[2]));
    for (let i = da; i < fine; i++) a[i] = s;
  }
  return a;
}
function aPezzi(a) {
  const r = [];
  for (let i = 0; i < a.length;) {
    let j = i + 1;
    while (j < a.length && a[j] === a[i]) j++;
    if (a[i]) r.push([i, j - i, a[i]]);
    i = j;
  }
  return r;
}
const pulisciStile = (stile, testo) => aPezzi(perLettera(stile, testo.length));
const ritagliaStile = (stile, da, n) => aPezzi(perLettera(stile, da + n).slice(da));

function htmlStile(testo, stile, da = 0, a = testo.length) {
  let out = "", i = da;
  for (const [p, n, s] of pulisciStile(stile, testo)) {
    const x = Math.max(p, da), y = Math.min(p + n, a);
    if (y <= x) continue;
    out += esc(testo.slice(i, x)) + `<span class="r ${s}" data-s="${s}">${esc(testo.slice(x, y))}</span>`;
    i = y;
  }
  return out + esc(testo.slice(i, a));
}

/* ================= IL FOGLIO SU CUI SI SCRIVE ================= */
const VUOTO = "\u200b";   // segnaposto invisibile dentro gli <span data-z>: non finisce mai nel testo
const tastoBarra = (az, nome, dentro, extra = "") => `<button type="button" data-t="${az}" aria-label="${nome}" ${extra}>${dentro}</button>`;
const htmlAnnulla = () => `<span class="tb">${tastoBarra("annulla", "Annulla", ico("annulla"))}${tastoBarra("ripeti", "Ripeti", ico("annulla", "specchio"))}</span>`;
function htmlBarra() {
  const b = tastoBarra;
  return `<div class="tb" role="toolbar" aria-label="Formattazione"><div class="tb-pan" hidden></div><div class="tb-riga">
      ${b("p-h", "Evidenzia", ico("evidenzia") + '<span class="tb-hl"></span>')}${b("p-c", "Colore del testo", `<span class="tb-col">A</span>`)}${b("b", "Grassetto", "<b>G</b>")}<i class="tb-sep"></i>
      ${b("meno", "Più piccolo", `<span class="tb-a1">A</span>−`)}<output class="tb-d">${MISURA_BASE}</output>${b("piu", "Più grande", `<span class="tb-a2">A</span>+`)}<i class="tb-sep"></i>
      ${b("p-f", "Carattere", `<span class="tb-f">Normale</span>${ico("giu")}`, 'class="tb-largo"')}<i class="tb-sep"></i>
      ${b("i", "Corsivo", "<i>C</i>")}${b("u", "Sottolineato", "<u>S</u>")}${b("s", "Barrato", "<s>B</s>")}<i class="tb-sep"></i>
      ${b("incolla", "Incolla con i colori", ico("incolla"))}${b("pulisci", "Togli la formattazione", ico("gomma"))}
    </div></div>`;
}
function pannello(tipo, st) {
  if (tipo === "f") return Object.entries(CARATTERI).map(([k, n]) => `<button type="button" class="tb-car ${k ? "f-" + k : ""}${(st.f || "") === k ? " on" : ""}" data-t="f" data-k="${k}">${n}</button>`).join("");
  const el = tipo === "c" ? TINTE : PENNE;
  return `<button type="button" class="tb-tinta nessuna${st[tipo] ? "" : " on"}" data-t="${tipo}" data-k="" aria-label="${tipo === "c" ? "Colore normale" : "Senza evidenziatore"}">${tipo === "c" ? "A" : ico("chiudi")}</button>` +
    Object.entries(el).map(([k, n]) => `<button type="button" class="tb-tinta ${tipo}t-${k}${st[tipo] === k ? " on" : ""}" data-t="${tipo}" data-k="${k}" aria-label="${n}"></button>`).join("");
}

// box = l'area dove si scrive, barra = il foglio che contiene i pulsanti (i .tb), v = la scheda
function attivaRicco(box, barra, v) {
  let sel = null, aperto = "", ultimo = 0, muto = false;
  let testo = v.testo || "", lettere = perLettera(v.stile, testo.length);
  const passato = [], futuro = [];

  /* --- dal modello allo schermo: l'ultimo <br> fa vedere la riga vuota in fondo e non conta --- */
  function disegna() {
    box.innerHTML = htmlStile(testo, aPezzi(lettere)) + "<br>";
    box.classList.toggle("vuoto", !testo);
  }
  /* --- dallo schermo al modello --- */
  function pezzi() {
    const r = []; let n = 0;
    const gira = (nodo, s) => {
      for (const f of nodo.childNodes) {
        if (f.nodeType === 3) {
          const salta = f.parentNode.dataset && f.parentNode.dataset.z != null && f === f.parentNode.firstChild && f.data[0] === VUOTO ? 1 : 0;
          r.push({ f, da: n, salta, t: f.data.slice(salta), s }); n += f.data.length - salta;
        } else if (f.nodeName === "BR") { r.push({ f, da: n, salta: 0, t: "\n", s }); n++; }
        else if (f.nodeType === 1) {
          if (/^(DIV|P)$/.test(f.nodeName) && n && !r[r.length - 1].t.endsWith("\n")) { r.push({ f, da: n, salta: 0, t: "\n", s: "" }); n++; }
          gira(f, f.dataset.s != null ? f.dataset.s : s);
        }
      }
    };
    gira(box, "");
    return r;
  }
  function leggi() {
    const p = pezzi();
    testo = p.map((x) => x.t).join("");
    lettere = p.flatMap((x) => new Array(x.t.length).fill(scriviStile(leggiStile(x.s))));
    if (testo.endsWith("\n")) { testo = testo.slice(0, -1); lettere.pop(); }
    box.classList.toggle("vuoto", !testo);
  }
  // Mentre scrivi lascio lavorare solo il browser: rileggo il foglio alla prima pausa (o al massimo ogni 2 secondi).
  let sporco = 0, pausa = null;
  function segna() {
    if (!sporco) sporco = Date.now();
    clearTimeout(pausa); pausa = setTimeout(aggiorna, Math.max(0, Math.min(300, sporco + 2000 - Date.now())));
  }
  function aggiorna() {
    if (!sporco) return;
    sporco = 0; clearTimeout(pausa);
    leggi(); prendiSel(); ricorda(false); stato();
  }
  function posizione(nodo, off) {
    const p = pezzi();
    if (nodo.nodeType === 3) { const x = p.find((y) => y.f === nodo); return x ? x.da + Math.max(0, off - x.salta) : 0; }
    const figlio = nodo.childNodes[off];
    if (!figlio) { const dentro = p.filter((x) => nodo.contains(x.f)); const u = dentro[dentro.length - 1]; return u ? Math.min(testo.length, u.da + u.t.length) : 0; }
    const x = p.find((y) => y.f === figlio || figlio.contains(y.f) || (figlio.compareDocumentPosition(y.f) & 4));
    return x ? x.da : testo.length;
  }
  function prendiSel() {
    const s = getSelection();
    if (!s.rangeCount || !box.contains(s.anchorNode) || !box.contains(s.focusNode)) return;
    const r = s.getRangeAt(0), a = posizione(r.startContainer, r.startOffset), z = r.collapsed ? a : posizione(r.endContainer, r.endOffset);
    sel = [Math.min(a, testo.length), Math.min(Math.max(a, z), testo.length)];
  }
  function mettiSel(a, z) {
    const p = pezzi(), punto = (n, inizio) => {
      const x = p.find((y) => y.f.nodeType === 3 && (inizio ? n >= y.da && n < y.da + y.t.length : n > y.da && n <= y.da + y.t.length)) ||
        p.find((y) => y.f.nodeType === 3 && n >= y.da && n <= y.da + y.t.length);
      return x ? [x.f, n - x.da + x.salta] : [box, 0];
    };
    const r = document.createRange();
    r.setStart(...punto(a, a !== z)); r.setEnd(...punto(z, false));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    sel = [a, z];
  }

  /* --- annulla / ripeti --- */
  const foto = () => ({ testo, lettere: lettere.slice(), sel: sel ? sel.slice() : [testo.length, testo.length] });
  let adesso = foto();
  function ricorda(subito) {
    if (!subito && Date.now() - ultimo < 700) { adesso = foto(); return; }
    passato.push(adesso); if (passato.length > 80) passato.shift();
    futuro.length = 0; adesso = foto(); ultimo = subito ? 0 : Date.now();
  }
  function torna(da, a) {
    aggiorna();
    if (!da.length) return;
    a.push(foto()); adesso = da.pop(); ultimo = 0;
    testo = adesso.testo; lettere = adesso.lettere.slice();
    disegna(); box.focus({ preventScroll: true }); mettiSel(...adesso.sel); avvisa();
  }
  // fa salvare la scheda a chi ascolta (l'editor)
  function avvisa() { lungo = box.textContent.length; muto = true; box.dispatchEvent(new Event("input", { bubbles: true })); muto = false; stato(); }

  /* --- che stile c'è dove sto scrivendo --- */
  function stileQui() {
    if (!sel) return {};
    const [a, z] = sel;
    if (a === z) {
      const n = getSelection().anchorNode, e = n && box.contains(n) ? (n.nodeType === 3 ? n.parentNode : n).closest("[data-s]") : null;
      return leggiStile(e && box.contains(e) ? e.dataset.s : "");
    }
    const tutti = [...new Set(lettere.slice(a, z))].map(leggiStile), o = { ...tutti[0] };
    for (const t of tutti) for (const k of Object.keys(o)) if (t[k] !== o[k]) delete o[k];
    return o;
  }
  let mostrato = "";
  function stato() {
    const s = stileQui(), firma = scriviStile(s) + "|" + (s.d || 0) + !!passato.length + !!futuro.length;
    if (firma === mostrato) return;
    mostrato = firma;
    for (const k of ["b", "i", "u", "s"]) $(`[data-t="${k}"]`, barra).classList.toggle("on", !!s[k]);
    $(".tb-d", barra).textContent = s.d || MISURA_BASE;
    const f = $(".tb-f", barra); f.textContent = CARATTERI[s.f || ""]; f.className = "tb-f" + (s.f ? " f-" + s.f : "");
    $(".tb-col", barra).className = "tb-col" + (s.c ? " c-" + s.c : "");
    $(".tb-hl", barra).className = "tb-hl" + (s.h ? " ht-" + s.h : "");
    $('[data-t="annulla"]', barra).disabled = !passato.length; $('[data-t="ripeti"]', barra).disabled = !futuro.length;
  }

  /* --- cambiare lo stile: del pezzo selezionato, o di quello che scriverò da qui in poi --- */
  function applica(cambia) {
    aggiorna(); leggi(); prendiSel();
    if (!sel) { box.focus(); mettiSel(testo.length, testo.length); }
    let [a, z] = sel;
    if (a === z) {
      const nuovo = scriviStile(cambia(stileQui()));
      const s = document.createElement("span");
      s.className = "r " + nuovo; s.dataset.s = nuovo; s.dataset.z = ""; s.textContent = VUOTO;
      disegnaCon(s, a);
      stato(); return;
    }
    const memo = new Map();
    for (let i = a; i < z; i++) {
      if (!memo.has(lettere[i])) memo.set(lettere[i], scriviStile(cambia(leggiStile(lettere[i]))));
      lettere[i] = memo.get(lettere[i]);
    }
    disegna(); box.focus({ preventScroll: true }); mettiSel(a, z);
    ricorda(true); avvisa();
  }
  // mette nel punto a un pezzo vuoto con il nuovo stile e ci porta dentro il cursore
  function disegnaCon(span, a) {
    const st = aPezzi(lettere), tmp = document.createElement("div");
    tmp.innerHTML = htmlStile(testo, st, 0, a); box.replaceChildren(...tmp.childNodes, span);
    tmp.innerHTML = htmlStile(testo, st, a) + "<br>"; box.append(...tmp.childNodes);
    box.focus({ preventScroll: true });
    const r = document.createRange(); r.setStart(span.firstChild, 1); r.collapse(true);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r); sel = [a, a];
  }

  function apriPannello(tipo) {
    const p = $(".tb-pan", barra);
    aperto = aperto === tipo ? "" : tipo;
    p.hidden = !aperto; p.className = "tb-pan pan-" + aperto;
    if (aperto) { p.innerHTML = pannello(aperto, stileQui()); p.scrollLeft = 0; }
    for (const k of ["f", "c", "h"]) $(`[data-t="p-${k}"]`, barra).classList.toggle("aperto", aperto === k);
  }
  const comandi = {
    annulla: () => torna(passato, futuro), ripeti: () => torna(futuro, passato),
    "p-f": () => apriPannello("f"), "p-c": () => apriPannello("c"), "p-h": () => apriPannello("h"),
    pulisci: () => applica(() => ({})),
  };
  for (const k of ["b", "i", "u", "s"]) comandi[k] = () => { const su = !stileQui()[k]; applica((o) => ({ ...o, [k]: su })); };
  for (const k of ["f", "c", "h"]) comandi[k] = (b) => { const val = b.dataset.k; apriPannello(k); applica((o) => ({ ...o, [k]: val })); };
  // ogni pezzo cresce dal suo valore: un titolo grande resta più grande del resto
  const misura = (d) => applica((o) => ({ ...o, d: MISURE[Math.max(0, Math.min(MISURE.length - 1, MISURE.indexOf(o.d || MISURA_BASE) + d))] }));
  comandi.meno = () => misura(-1); comandi.piu = () => misura(1);

  // toccare la barra non deve far perdere la selezione né chiudere la tastiera
  for (const tb of $$(".tb", barra)) {
    tb.addEventListener("mousedown", (e) => e.preventDefault());
    tb.addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b && !b.disabled) { vibra(5); comandi[b.dataset.t](b); } });
  }

  /* --- incollare: il testo entra al posto della selezione, vestito com'era --- */
  function incolla(p) {
    aggiorna(); leggi(); prendiSel();
    if (!p.testo) return;
    const [a, z] = sel ? sel.map((n) => Math.min(n, testo.length)) : [testo.length, testo.length];
    const qui = a === z ? scriviStile(stileQui()) : lettere[a];   // senza stile suo, prende quello del punto in cui entra
    lettere.splice(a, z - a, ...(p.vestito ? p.lettere : new Array(p.testo.length).fill(qui)));
    testo = testo.slice(0, a) + p.testo + testo.slice(z);
    const fine = a + p.testo.length;
    disegna(); box.focus({ preventScroll: true }); mettiSel(fine, fine); ricorda(true); avvisa(); mostraCursore();
  }
  // il testo c'è già: gli rimetto addosso lo stile che aveva negli appunti
  function vesti(p) {
    if (!box.isConnected) return false;
    aggiorna(); leggi();
    const q = trovaPezzo(testo, p.testo); if (!q) return false;
    const { lettere: l } = trasferisci(p.testo, p.lettere, testo.slice(...q));
    lettere.splice(q[0], q[1] - q[0], ...l);
    const s = sel, attivo = document.activeElement === box;
    disegna(); if (attivo && s) mettiSel(...s);
    ricorda(true); avvisa(); return true;
  }
  function mostraCursore() {
    const r = getSelection().rangeCount && getSelection().getRangeAt(0), c = box.closest(".f-corpo"); if (!r || !c) return;
    const q = r.getClientRects()[0] || r.getBoundingClientRect(), k = c.getBoundingClientRect();
    if (!q.height) return;
    if (q.bottom > k.bottom - 24) c.scrollTop += q.bottom - k.bottom + 60; else if (q.top < k.top + 70) c.scrollTop -= k.top + 110 - q.top;
  }
  box.addEventListener("paste", (e) => {
    const p = leggiAppunti(e.clipboardData.getData("text/plain"), e.clipboardData.getData("text/html"));
    e.preventDefault(); incolla(p);
  });
  comandi.incolla = async () => {
    try {
      const p = await prendiAppunti();
      if (!p.testo) { toast("Non c'è testo da incollare"); return; }
      incolla(p);
    } catch { toast("Tieni premuto dove scrivi e scegli «Incolla»: i colori restano lo stesso.", null, null, 6000); }
  };

  let lungo = 0, entrato = 0, guardaT = null;
  box.addEventListener("focus", () => { lungo = box.textContent.length; });
  box.addEventListener("input", (e) => {
    if (muto) return;
    const ora = box.textContent.length, cresciuto = ora - lungo; lungo = ora;
    if (cresciuto >= 6 && /^insert/.test(e.inputType)) {   // tante lettere in un colpo: viene dagli appunti della tastiera?
      entrato += cresciuto; clearTimeout(guardaT);
      guardaT = setTimeout(() => { const n = entrato; entrato = 0; recuperaStile(n, vesti); }, 150);
    }
    if (box.classList.contains("vuoto") || /^delete/.test(e.inputType)) box.classList.toggle("vuoto", !box.textContent.replace(/\u200b/g, "") && box.querySelectorAll("br").length < 2);
    segna();
  });
  box.addEventListener("beforeinput", (e) => {
    if (e.inputType === "historyUndo") { e.preventDefault(); comandi.annulla(); }
    else if (e.inputType === "historyRedo") { e.preventDefault(); comandi.ripeti(); }
  });
  box.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase(), c = { b: "b", i: "i", u: "u", z: e.shiftKey ? "ripeti" : "annulla", y: "ripeti" }[k];
    if (c) { e.preventDefault(); comandi[c](); }
  });
  let occhiata = null;
  const sguardo = () => {
    if (!box.isConnected) { document.removeEventListener("selectionchange", sguardo); return; }
    if (sporco) return;   // sto scrivendo: ci pensa aggiorna()
    clearTimeout(occhiata);
    occhiata = setTimeout(() => { const n = getSelection().anchorNode; if (!sporco && n && box.contains(n)) { prendiSel(); stato(); } }, 90);
  };
  document.addEventListener("selectionchange", sguardo);

  disegna(); stato();
  box.ricco = {
    valore: () => { aggiorna(); return { testo: testo.trim() ? testo : "", stile: testo.trim() ? aPezzi(lettere) : [] }; },
    // dettatura: il testo entra dove c'era il cursore (o in fondo), con lo stile di quel punto
    inserisci: (t) => {
      aggiorna(); leggi();
      const a = sel ? Math.min(sel[1], testo.length) : testo.length, p = testo.slice(0, a), d = testo.slice(a);
      t = (p && !/\s$/.test(p) ? (/\n/.test(t) ? "\n" : " ") : "") + t + (d && !/^\s/.test(d) ? " " : "");
      lettere.splice(a, 0, ...new Array(t.length).fill(lettere[a - 1] || ""));
      testo = p + t + d; sel = [a + t.length, a + t.length];
      disegna(); ricorda(true); avvisa();
    },
    incolla,
    metti: (t, st) => { sporco = 0; clearTimeout(pausa); testo = t; lettere = perLettera(st, t.length); sel = null; disegna(); ricorda(true); stato(); },
  };
}
