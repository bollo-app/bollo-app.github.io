/* cassa.js — le sezioni bloccate (come Credenziali).
   Le loro schede sono cifrate (AES-256): su disco e nelle copie di sicurezza c'è solo testo illeggibile.
   La chiave che le apre è chiusa due volte: con la tua password e, se vuoi, con l'impronta digitale.
   Si richiudono da sole quando esci dalla sezione o lasci l'app per 30 secondi. */
"use strict";

const CHIAVE_IMPRONTA = "note.impronta";   // vale solo su questo telefono: non va nelle copie
const GIRI = 600000;                        // rende lentissimo provare tante password
const MIN_PASSWORD = 6;

let chiaveCassa = null;                     // c'è solo mentre la cassa è aperta
let codaCassa = Promise.resolve(true), daCifrare = false, chiusuraCassa = null, improntaInCorso = false;

const cassaAperta = () => !!chiaveCassa;
const bloccata = (id) => { const c = D.cats.find((x) => x.id === id); return !!(c && c.lock); };

/* ---------- attrezzi ---------- */
const casuale = (n) => crypto.getRandomValues(new Uint8Array(n));
function inB64(b) { b = new Uint8Array(b); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }
const daB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function cifra(chiave, byte) { const iv = casuale(12); return { iv: inB64(iv), x: inB64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, chiave, byte)) }; }
const decifra = (chiave, p) => crypto.subtle.decrypt({ name: "AES-GCM", iv: daB64(p.iv) }, chiave, daB64(p.x));
const importa = (byte) => crypto.subtle.importKey("raw", byte, "AES-GCM", true, ["encrypt", "decrypt"]);
async function daPassword(pw, sale, giri) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sale, iterations: giri }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function chiudiConPassword(pw, chiave) {
  const sale = casuale(16);
  return { sale: inB64(sale), giri: GIRI, ...(await cifra(await daPassword(pw, sale, GIRI), await crypto.subtle.exportKey("raw", chiave))) };
}

/* ---------- salvare: le schede bloccate si scrivono solo cifrate, tutto in un colpo solo ---------- */
function salvaCifrato() {
  if (daCifrare) return true;
  daCifrare = true;
  codaCassa = codaCassa.then(async () => {
    daCifrare = false;
    const chiave = chiaveCassa; if (!chiave) return scriviDati(D);
    const dati = D, segrete = JSON.stringify(dati.voci.filter((v) => bloccata(v.cat)));
    const resto = clona({ ...dati, voci: dati.voci.filter((v) => !bloccata(v.cat)) });
    const chiuso = await cifra(chiave, new TextEncoder().encode(segrete));
    resto.cassa = { ...dati.cassa, dati: chiuso };
    const ok = scriviDati(resto);
    if (ok) dati.cassa.dati = chiuso;
    return ok;
  }).catch(() => false).then((ok) => { if (!ok) toast("Non riesco a salvare: la memoria del telefono è piena."); return ok; });
  return true;
}
// i dati senza niente di leggibile delle sezioni bloccate (per le copie di sicurezza)
const datiPubblici = () => ({ ...D, voci: cassaAperta() ? D.voci.filter((v) => !bloccata(v.cat)) : D.voci });

/* ---------- aprire e chiudere ---------- */
async function apriCassa(chiave) {
  let segrete = [];
  if (D.cassa.dati) segrete = JSON.parse(new TextDecoder().decode(await decifra(chiave, D.cassa.dati)));
  const ids = new Set(D.cats.map((c) => c.id)), nuove = segrete.map((v) => normVoce(v, ids)), visti = new Set(nuove.map((v) => v.id));
  D.voci = D.voci.filter((v) => !visti.has(v.id)).concat(nuove);
  chiaveCassa = chiave;
}
function chiudiCassa() {
  if (!chiaveCassa) return Promise.resolve();
  if (chiusuraCassa) return chiusuraCassa;
  chiusuraCassa = (async () => {
    salvaCifrato();
    let ok = await codaCassa;
    while (daCifrare) ok = await codaCassa;
    if (ok) { D.voci = D.voci.filter((v) => !bloccata(v.cat)); chiaveCassa = null; }
  })().finally(() => { chiusuraCassa = null; });
  return chiusuraCassa;
}
// la lascio aperta solo finché sei dentro una sezione bloccata
function richiudi() { return strati.some((s) => s.tipo === "cat" && bloccata(s.id)) ? Promise.resolve() : chiudiCassa(); }

// Fa una cosa su una sezione; se è bloccata, prima chiede impronta o password
async function conSblocco(catId, fn) {
  if (!bloccata(catId)) return fn();
  if (!(await sblocca(catO(catId)))) return;
  await fn();
  if (!stratoIn("foglio")) richiudi();
}

let uscito = 0;
function scaduta() {
  if (!cassaAperta() || improntaInCorso) return;
  chiudi(strati.length, () => chiudiCassa());
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { uscito = Date.now(); setTimeout(() => { if (document.hidden && Date.now() - uscito >= 29000) scaduta(); }, 30000); }
  else if (uscito && Date.now() - uscito > 30000) scaduta();
});

/* ---------- impronta digitale ---------- */
// Se il telefono lo permette, l'impronta produce essa stessa la chiave (modo "prf").
// Se no fa da guardiano (modo "porta"): la chiave sta nel telefono, non copiabile, e si usa solo dopo l'impronta.
async function improntaPossibile() {
  try { return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
function impronta() {
  try { const i = JSON.parse(localStorage.getItem(CHIAVE_IMPRONTA) || "null"); return i && D.cassa && i.cassa === D.cassa.id ? i : null; } catch { return null; }
}
async function daImpronta(segreto) {
  const k = await crypto.subtle.importKey("raw", segreto, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new TextEncoder().encode("note-impronta") }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
function cassetto(fai) {
  return new Promise((ok, ko) => {
    const r = indexedDB.open("note-cassa", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("k");
    r.onerror = () => ko(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction("k", "readwrite"), q = fai(t.objectStore("k"));
      t.oncomplete = () => { r.result.close(); ok(q.result); };
      t.onerror = () => { r.result.close(); ko(t.error); };
    };
  });
}
function chiediImpronta(id, sale, segnale) {
  return navigator.credentials.get({ signal: segnale, publicKey: { challenge: casuale(32), timeout: 60000, userVerification: "required", allowCredentials: [{ type: "public-key", id, transports: ["internal"] }], extensions: { prf: { eval: { first: sale } } } } });
}
async function attivaImpronta() {
  improntaInCorso = true;
  try {
    const sale = casuale(32);
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: casuale(32), rp: { name: "Note" }, user: { id: casuale(16), name: "Note", displayName: "Note" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], timeout: 60000, attestation: "none",
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "required" },
      extensions: { prf: { eval: { first: sale } } } } });
    const prf = cred.getClientExtensionResults().prf;
    let segreto = prf && prf.results && prf.results.first;
    if (!segreto && prf && prf.enabled) {
      try { const r = (await chiediImpronta(cred.rawId, sale)).getClientExtensionResults().prf; segreto = r && r.results && r.results.first; } catch { /* uso il modo semplice */ }
    }
    let k;
    if (segreto) k = await daImpronta(segreto);
    else {
      k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      await cassetto((s) => s.put(k, "porta"));
    }
    const chiusa = await cifra(k, await crypto.subtle.exportKey("raw", chiaveCassa));
    localStorage.setItem(CHIAVE_IMPRONTA, JSON.stringify({ cassa: D.cassa.id, id: inB64(cred.rawId), sale: inB64(sale), modo: segreto ? "prf" : "porta", ...chiusa }));
  } finally { improntaInCorso = false; }
}
async function chiaveDaImpronta(segnale) {
  const i = impronta();
  const a = await chiediImpronta(daB64(i.id), daB64(i.sale), segnale);
  let k;
  if (i.modo === "prf") {
    const r = a.getClientExtensionResults().prf;
    if (!r || !r.results || !r.results.first) throw new Error("senza chiave");
    k = await daImpronta(r.results.first);
  } else k = await cassetto((s) => s.get("porta"));
  return importa(await decifra(k, i));
}
function togliImpronta() { localStorage.removeItem(CHIAVE_IMPRONTA); return cassetto((s) => s.delete("porta")).catch(() => {}); }
async function provaImpronta() {
  try { await attivaImpronta(); vibra([10, 40, 10]); toast("Impronta attivata"); }
  catch { toast("Impronta non attivata: puoi riprovare dalle impostazioni.", null, null, 5000); }
}

/* ---------- le schermate ---------- */
const campoPassword = (id, nome) => `<label class="ed-lab" for="${id}">${nome}</label><div class="pw"><input id="${id}" type="password" class="campo" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button type="button" class="tondo-s" data-az="vedipw" aria-label="Mostra o nascondi">${ico("occhio")}</button></div>`;

// Sceglie la password (la prima volta, o per cambiarla). Restituisce la password o null.
function nuovaPassword(titolo, testo) {
  return new Promise((ok) => {
    let scelta = null;
    const f = foglio(`<div class="serratura"><div class="v-ico">${ico("lucchetto")}</div><h2 class="f-tit">${esc(titolo)}</h2><p class="f-testo">${esc(testo)}</p>
      ${campoPassword("pw1", `Password, almeno ${MIN_PASSWORD} caratteri`)}${campoPassword("pw2", "Ripetila")}
      <p class="pw-err" role="alert"></p>
      <p class="pw-nota"><b>Non dimenticarla.</b> Nessuno può recuperarla: senza password e senza impronta il contenuto è perso.</p>
      <button class="btn pri largo grande" data-ok>${ico("lucchetto")} Salva la password</button></div>`, { chiusura: () => setTimeout(() => ok(scelta), 0) });
    const vai = () => {
      const a = $("#pw1", f).value, b = $("#pw2", f).value, e = $(".pw-err", f);
      if (a.length < MIN_PASSWORD) { e.textContent = `Servono almeno ${MIN_PASSWORD} caratteri.`; $("#pw1", f).focus(); return; }
      if (a !== b) { e.textContent = "Le due password non sono uguali."; $("#pw2", f).focus(); return; }
      scelta = a; chiudi();
    };
    $("[data-ok]", f).addEventListener("click", vai);
    f.addEventListener("keydown", (e) => { if (e.key !== "Enter" || !e.target.matches("input")) return; e.preventDefault(); if (e.target.id === "pw1") $("#pw2", f).focus(); else vai(); });
    setTimeout(() => $("#pw1", f).focus(), 380);
  });
}
async function creaCassa(nome) {
  const pw = await nuovaPassword(`Proteggi «${nome}»`, "Scegli una password. Vale per tutte le sezioni che blocchi.");
  if (!pw) return false;
  const chiave = await importa(casuale(32));
  D.cassa = { id: uid(), pw: await chiudiConPassword(pw, chiave), dati: null };
  chiaveCassa = chiave; salvaCifrato();
  if (!(await codaCassa)) { chiaveCassa = null; delete D.cassa; return false; }
  if ((await improntaPossibile()) && (await chiedi("Aprirla anche con l'impronta?", "Così basta il dito. La password resta la chiave di riserva.", { si: "Usa l'impronta", no: "Solo password" }))) await provaImpronta();
  return cassaAperta();
}
// Apre la cassa: impronta subito, se c'è; altrimenti password. Restituisce true/false.
async function sblocca(c) {
  if (chiusuraCassa) await chiusuraCassa;
  if (cassaAperta()) return true;
  if (!D.cassa) return creaCassa(c.nome);
  return new Promise((ok) => {
    let esito = false, dimenticata = false, occupato = false;
    const ferma = new AbortController(), conDito = !!impronta();
    const f = foglio(`<div class="serratura"><div class="v-ico">${ico("lucchetto")}</div><h2 class="f-tit">${c.lock ? `«${esc(c.nome)}» è bloccata` : "Conferma che sei tu"}</h2>
      ${conDito ? `<button class="btn sec largo grande" data-dito>${ico("impronta")} Usa l'impronta</button>` : ""}
      ${campoPassword("pw", "Password")}<p class="pw-err" role="alert"></p>
      <button class="btn pri largo grande" data-ok>Apri</button>
      <button class="pw-persa" data-persa>Password dimenticata?</button></div>`, { stile: stileCat(c), chiusura: () => { ferma.abort(); setTimeout(async () => { if (dimenticata) await svuotaCassa(); ok(esito); }, 0); } });
    const err = (t) => { $(".pw-err", f).textContent = t; };
    const aperta = async (chiave) => {
      await apriCassa(chiave);
      if (!strati.some((s) => s.el === f)) { chiudiCassa(); return; }   // nel frattempo hai chiuso la finestra
      esito = true; vibra(12); chiudi();
    };
    const conPassword = async () => {
      if (occupato) return;
      const pw = $("#pw", f).value, b = $("[data-ok]", f); if (!pw) { $("#pw", f).focus(); return; }
      occupato = true; b.disabled = true; b.textContent = "Apro…"; err("");
      try {
        const p = D.cassa.pw; let grezza;
        try { grezza = await decifra(await daPassword(pw, daB64(p.sale), p.giri), p); }
        catch { vibra([20, 40, 20]); err("Password sbagliata."); $("#pw", f).select(); return; }
        try { await aperta(await importa(grezza)); } catch { err("La password è giusta, ma il contenuto è rovinato. Ripristina una copia di sicurezza."); }
      } finally { occupato = false; b.disabled = false; b.textContent = "Apri"; }
    };
    const conImpronta = async () => {
      if (occupato) return; occupato = true; err("");
      try { await aperta(await chiaveDaImpronta(ferma.signal)); }
      catch { err("Impronta non letta. Riprova, oppure scrivi la password."); }
      finally { occupato = false; }
    };
    $("[data-ok]", f).addEventListener("click", conPassword);
    $("#pw", f).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); conPassword(); } });
    $("[data-persa]", f).addEventListener("click", () => { dimenticata = true; chiudi(); });
    if (conDito) { $("[data-dito]", f).addEventListener("click", conImpronta); conImpronta(); }
    else setTimeout(() => $("#pw", f).focus(), 380);
  });
}
async function svuotaCassa() {
  const si = await chiedi("Password dimenticata", (impronta() ? "Se l'impronta funziona, entra con quella. Altrimenti puoi" : "Senza password il contenuto non si può leggere. Se non te la ricordi, puoi") + " solo cancellare per sempre tutto quello che c'è nelle sezioni bloccate e ricominciare.", { si: "Cancella per sempre", no: "Torna indietro", pericolo: true });
  if (!si) return;
  delete D.cassa; salva(); await togliImpronta(); rifai();
  toast("Contenuto bloccato cancellato. Aprendo la sezione scegli una password nuova.", null, null, 6000);
}
const TUTTE = { nome: "Sezioni bloccate", colore: "lampone" };
async function cambiaPassword() {
  if (!(await sblocca(TUTTE))) return;
  const pw = await nuovaPassword("Nuova password", "Prende subito il posto di quella vecchia. Le copie di sicurezza già salvate si aprono ancora con la vecchia.");
  if (pw && cassaAperta()) { D.cassa.pw = await chiudiConPassword(pw, chiaveCassa); salva(); if (await codaCassa) toast("Password cambiata"); }
  await richiudi();
}
async function cambiaImpronta() {
  if (impronta()) { await togliImpronta(); toast("Impronta tolta: si apre con la password"); return; }
  if (!(await improntaPossibile())) { toast("Qui non trovo l'impronta. Controlla che sia attiva nelle impostazioni di Android.", null, null, 6000); return; }
  if (await sblocca(TUTTE)) await provaImpronta();
  await richiudi();
}
// Mette o toglie il blocco a una sezione qualsiasi
async function cambiaBlocco(id) {
  const c = cat(id); if (!c) return;
  if (!(await sblocca(c))) return;
  const era = c.lock;
  if (era) {
    if (await chiedi(`Togliere il blocco a «${c.nome}»?`, "Le sue schede torneranno leggibili da chiunque apra l'app.", { si: "Togli il blocco", pericolo: true })) c.lock = false;
  } else {
    c.lock = true;
    // le vecchie copie interne non devono tenere queste schede in chiaro
    for (const k of [CHIAVE_PRIMA, ...CHIAVI_VECCHIE]) {
      try { const j = JSON.parse(localStorage.getItem(k)); if (j && Array.isArray(j.voci)) { j.voci = j.voci.filter((v) => v.cat !== id); localStorage.setItem(k, JSON.stringify(j)); } } catch { /* niente */ }
    }
  }
  salva(); await richiudi(); rifai();
  if (era !== c.lock) { vibra(10); toast(c.lock ? `«${c.nome}» è bloccata` : `«${c.nome}» è senza blocco`); }
}
