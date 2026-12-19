/* ui.js — gli attrezzi dell'interfaccia: fogli dal basso, avvisi, vibrazione, animazioni, gesti.
   Il tasto "indietro" di Android chiude sempre la cosa aperta più in alto (foglio, modifica, sezione). */
"use strict";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pocoMoto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const MOLLA = "cubic-bezier(.2,.9,.25,1.12)";
function hash(s) { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

/* ---------- preferenze (tema, vibrazione, ultima copia) ---------- */
let PREF = (() => { try { return { tema: "auto", vibra: true, ultimaCopia: 0, ...JSON.parse(localStorage.getItem(CHIAVE_PREF) || "{}") }; } catch { return { tema: "auto", vibra: true, ultimaCopia: 0 }; } })();
function salvaPref() { try { localStorage.setItem(CHIAVE_PREF, JSON.stringify(PREF)); } catch { /* pazienza */ } }

function vibra(p = 8) { if (PREF.vibra && navigator.vibrate) { try { navigator.vibrate(p); } catch { /* niente */ } } }

function applicaTema() {
  const chiaro = matchMedia("(prefers-color-scheme: light)").matches;
  const t = PREF.tema === "auto" ? (chiaro ? "giorno" : "notte") : PREF.tema;
  document.documentElement.dataset.tema = t;
  $('meta[name="theme-color"]').setAttribute("content", t === "giorno" ? "#eef0f6" : "#0a0b10");
}
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if (PREF.tema === "auto") applicaTema(); });

/* Passaggio tra due schermate: una dissolvenza breve, che non pesa sul telefono */
function transizione(fn) {
  fn();
  if (!pocoMoto()) $("#app").animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
}

/* ---------- la pila delle cose aperte, legata al tasto indietro ---------- */
const strati = [];
let dopoIndietro = null;
function segnaStrati() {
  document.body.classList.toggle("con-foglio", strati.some((s) => s.tipo === "foglio"));
  document.body.classList.toggle("con-pagina", strati.some((s) => s.tipo === "foglio" && s.el.classList.contains("f-scrivi")));
  document.body.classList.toggle("in-modifica", strati.some((s) => s.tipo === "modifica"));
}
function spingi(strato) { strati.push(strato); history.pushState({ d: strati.length }, ""); segnaStrati(); }
function chiudi(n = 1, poi = null) {
  n = Math.min(n, strati.length);
  if (!n) { if (poi) poi(); return; }
  dopoIndietro = poi;
  history.go(-n);
}
window.addEventListener("popstate", (e) => {
  const d = (e.state && e.state.d) || 0;
  while (strati.length > d) { const s = strati.pop(); try { s.chiudi(); } catch (err) { console.error(err); } }
  if (d > strati.length) history.replaceState({ d: strati.length }, "");
  segnaStrati();
  const f = dopoIndietro; dopoIndietro = null;
  if (f) f();
});
function stratoIn(tipo) { return strati.some((s) => s.tipo === tipo); }

/* ---------- fogli che salgono dal basso ---------- */
function foglio(html, { alto = false, classe = "", stile = "", chiusura = null } = {}) {
  const box = document.createElement("div");
  box.className = "strato";
  box.innerHTML = `<div class="velo"></div><section class="foglio ${alto ? "alto" : ""} ${classe}" style="${stile}" role="dialog" aria-modal="true">
    <div class="f-maniglia" aria-hidden="true"><span></span></div><div class="f-corpo">${html}</div></section>`;
  $("#fogli").appendChild(box);
  const f = $(".foglio", box), velo = $(".velo", box);
  requestAnimationFrame(() => requestAnimationFrame(() => { velo.classList.add("on"); f.classList.add("on"); }));
  velo.addEventListener("click", () => chiudi());
  trascinaPerChiudere(f);
  spingi({
    tipo: "foglio", el: f,
    chiudi: () => {
      if (chiusura) chiusura();
      velo.classList.remove("on"); f.classList.remove("on"); f.style.transform = "";
      if (f.contains(document.activeElement)) document.activeElement.blur();
      setTimeout(() => box.remove(), 450);
    },
  });
  return f;
}
// porta il cursore in un campo quando il foglio è salito, solo se nel frattempo non l'hai chiuso
function fuocoDopo(f, campo) { setTimeout(() => { if (foglioInCima() === f) campo.focus({ preventScroll: true }); }, 300); }
function foglioInCima() { const s = [...strati].reverse().find((x) => x.tipo === "foglio"); return s ? s.el : null; }

function trascinaPerChiudere(f) {
  const m = $(".f-maniglia", f);
  let y0 = null, dy = 0, t0 = 0;
  m.addEventListener("pointerdown", (e) => { y0 = e.clientY; dy = 0; t0 = Date.now(); f.style.transition = "none"; m.setPointerCapture(e.pointerId); });
  m.addEventListener("pointermove", (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); f.style.transform = `translateY(${dy}px)`; });
  const fine = () => {
    if (y0 == null) return;
    y0 = null; f.style.transition = "";
    const veloce = dy > 40 && Date.now() - t0 < 250;
    if (dy > 110 || veloce) chiudi(); else f.style.transform = "";
  };
  m.addEventListener("pointerup", fine); m.addEventListener("pointercancel", fine);
}

/* Domanda sì/no in un foglio piccolo. Restituisce true/false. */
function chiedi(titolo, testo, { si = "Ok", no = "Annulla", pericolo = false } = {}) {
  return new Promise((ok) => {
    let risposta = false;
    const f = foglio(`<div class="domanda"><h2 class="f-tit">${esc(titolo)}</h2>${testo ? `<p class="f-testo">${esc(testo)}</p>` : ""}
      <div class="f-bottoni"><button class="btn sec" data-r="0">${esc(no)}</button><button class="btn ${pericolo ? "rosso" : "pri"}" data-r="1">${esc(si)}</button></div></div>`,
    { classe: "piccolo", chiusura: () => setTimeout(() => ok(risposta), 0) });
    f.addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b) return; risposta = b.dataset.r === "1"; chiudi(); });
  });
}

/* ---------- avviso in basso, con un'azione (di solito "Annulla") ---------- */
let toastT = null;
function toast(testo, azione = null, fn = null, ms = 4000) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(testo)}</span>${azione ? `<button type="button">${esc(azione)}</button>` : ""}`;
  if (azione) $("button", t).onclick = () => { t.classList.remove("on"); vibra(6); fn(); };
  t.classList.remove("on"); void t.offsetWidth; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), ms);
}

/* ---------- animazioni ---------- */
// FLIP: gli elementi scivolano dalla posizione vecchia a quella nuova
function flip(contenitore, sel, cambia, { nuovi = true } = {}) {
  const prima = new Map();
  $$(sel, contenitore).forEach((el) => prima.set(el.dataset.k, el.getBoundingClientRect()));
  cambia();
  if (pocoMoto()) return;
  // prima misuro tutto, poi muovo solo quello che si vede
  const misure = $$(sel, contenitore).map((el) => [el, el.getBoundingClientRect()]);
  misure.forEach(([el, r]) => {
    const p = prima.get(el.dataset.k), vede = (q) => q && q.bottom > -80 && q.top < innerHeight + 80;
    if (!vede(r) && !vede(p)) return;
    if (!p) {
      if (nuovi) el.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: MOLLA });
      return;
    }
    const dx = p.left - r.left, dy = p.top - r.top, sx = p.width / (r.width || 1), sy = p.height / (r.height || 1);
    if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
    el.animate([{ transformOrigin: "0 0", transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transformOrigin: "0 0", transform: "none" }],
      { duration: 460, easing: "cubic-bezier(.2,.9,.25,1.04)" });
  });
}

function contaSu(el, da, a, durata = 700) {
  if (pocoMoto() || da === a) { el.textContent = a; return; }
  const t0 = performance.now();
  const passo = (t) => {
    const x = Math.min(1, (t - t0) / durata), e = 1 - Math.pow(1 - x, 3);
    el.textContent = Math.round(da + (a - da) * e);
    if (x < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

function coriandoli(x, y, colori) {
  if (pocoMoto()) return;
  for (let i = 0; i < 26; i++) {
    const s = document.createElement("i");
    s.className = "coriandolo";
    s.style.background = colori[i % colori.length];
    s.style.left = x + "px"; s.style.top = y + "px";
    if (i % 3 === 0) s.style.borderRadius = "50%";
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 110;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v - 70;
    s.animate([
      { transform: "translate(-50%,-50%) scale(.4)", opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) rotate(${Math.random() * 200}deg) scale(1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 160}px)) rotate(${Math.random() * 720}deg) scale(.7)`, opacity: 0 },
    ], { duration: 1000 + Math.random() * 500, easing: "cubic-bezier(.2,.6,.4,1)" }).onfinish = () => s.remove();
  }
}

// un elemento si chiude in altezza e sparisce
function collassa(el, poi) {
  if (pocoMoto()) { poi(); return; }
  const h = el.offsetHeight;
  el.style.overflow = "hidden";
  el.animate([{ height: h + "px", opacity: 1 }, { height: "0px", opacity: 0, marginTop: "-10px" }], { duration: 280, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).onfinish = poi;
}

/* ---------- click bloccati subito dopo un gesto (per non aprire per sbaglio) ---------- */
let bloccaFino = 0;
function bloccaClick(ms = 450) { bloccaFino = Date.now() + ms; }
document.addEventListener("click", (e) => { if (Date.now() < bloccaFino) { e.preventDefault(); e.stopPropagation(); } }, true);

/* ---------- scorrere di lato per archiviare / eliminare (elementi .scorri) ---------- */
let sw = null;
document.addEventListener("pointerdown", (e) => {
  const el = e.target.closest(".scorri");
  if (!el || e.button > 0 || e.target.closest("input,textarea,.stelle,.stato")) return;
  sw = { el, par: el.parentElement, x: e.clientX, y: e.clientY, dx: 0, att: false, id: e.pointerId, vib: false };
});
document.addEventListener("pointermove", (e) => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.att) {
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      sw.att = true; sw.el.style.transition = "none"; sw.par.classList.add("scorrendo");
      try { sw.el.setPointerCapture(e.pointerId); } catch { /* niente */ }
    } else if (Math.abs(dy) > 10) { sw = null; return; } else return;
  }
  sw.dx = dx;
  const w = sw.el.offsetWidth, oltre = Math.abs(dx) > w * 0.32;
  sw.el.style.transform = `translateX(${dx}px)`;
  sw.par.dataset.dir = dx > 0 ? "destra" : "sinistra";
  sw.par.classList.toggle("oltre", oltre);
  if (oltre && !sw.vib) { vibra(10); sw.vib = true; }
  if (!oltre) sw.vib = false;
});
function fineScorri(e) {
  if (!sw || e.pointerId !== sw.id) return;
  const s = sw; sw = null;
  if (!s.att) return;
  bloccaClick();
  const w = s.el.offsetWidth;
  s.el.style.transition = "";
  if (e.type === "pointerup" && Math.abs(s.dx) > w * 0.32) {
    const dir = s.dx > 0 ? "destra" : "sinistra";
    s.el.style.transform = `translateX(${s.dx > 0 ? w : -w}px)`;
    setTimeout(() => azioneScorri(s.par, dir), 200);
  } else {
    s.el.style.transform = "";
    setTimeout(() => s.par.classList.remove("oltre", "scorrendo"), 300);
  }
}
document.addEventListener("pointerup", fineScorri);
document.addEventListener("pointercancel", fineScorri);

/* ---------- date ---------- */
function quando(ts) {
  if (!ts) return "";
  const ora = new Date(), d = new Date(ts), diff = (ora - d) / 1000;
  if (diff < 60) return "adesso";
  if (diff < 3600) return `${Math.floor(diff / 60)} min fa`;
  const giorno = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const g = Math.round((giorno(ora) - giorno(d)) / 864e5);
  if (g === 0) return "oggi";
  if (g === 1) return "ieri";
  if (g < 7) return `${g} giorni fa`;
  return d.toLocaleDateString("it-IT", { day: "numeric", month: "short", ...(d.getFullYear() !== ora.getFullYear() ? { year: "numeric" } : {}) });
}
