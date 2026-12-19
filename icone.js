/* icone.js — tutti i simboli dell'app, disegnati a mano (24×24, tratto arrotondato). */
"use strict";

const ICONE = {
  // ---- simboli per le sezioni ----
  libro: '<path d="M2.5 5.5C5 4 8.5 4 12 6c3.5-2 7-2 9.5-.5V19c-2.5-1.4-6-1.4-9.5.6-3.5-2-7-2-9.5-.6z"/><path d="M12 6v13.6"/>',
  film: '<rect x="2.5" y="4.5" width="19" height="15" rx="3.5"/><path d="M10 9.3v5.4l4.6-2.7z"/>',
  parole: '<path d="M4 4.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-8.5L7 20.5V17H4a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1z"/><path d="m9 14 3-7 3 7M10.2 11.6h3.6"/>',
  carrello: '<path d="M3 4h2.2l2.1 10a1.6 1.6 0 0 0 1.6 1.3h8.4a1.6 1.6 0 0 0 1.5-1.2L20.6 8H6.1"/><circle cx="9.5" cy="19.6" r="1.3"/><circle cx="17" cy="19.6" r="1.3"/>',
  spunta: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7 5.5-5.5"/>',
  lampadina: '<path d="M9.2 18h5.6M10.2 21h3.6"/><path d="M12 3a6 6 0 0 0-3.7 10.7c.7.6 1.1 1.4 1.1 2.2v.1h5.2v-.1c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  strati: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 16.5 9 5 9-5" opacity=".55"/>',
  graffetta: '<path d="m20 11.2-7.8 7.9a5 5 0 0 1-7.1-7.1l8.1-8.1a3.3 3.3 0 0 1 4.7 4.7l-8.1 8.1a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4"/>',
  cuore: '<path d="M12 20s-7.4-4.6-8.9-9.2C2 7.3 4.4 4 7.7 4c1.9 0 3.3 1 4.3 2.5C13 5 14.4 4 16.3 4c3.3 0 5.7 3.3 4.6 6.8C19.4 15.4 12 20 12 20z"/>',
  musica: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  regalo: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8C10.6 4.3 7 4.2 7 6.3 7 8 12 8 12 8zm0 0c1.4-3.7 5-3.8 5-1.7C17 8 12 8 12 8z"/>',
  aereo: '<path d="M21 3 3 10.4l7 2.6 2.6 7z"/><path d="m10 13 4.6-4.6"/>',
  posate: '<path d="M7 3v7M5 3v5a2 2 0 0 0 4 0V3M7 10v11"/><path d="M17 21V3c-2 1.4-3 4-3 7v3.5h3"/>',
  manubrio: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  foglia: '<path d="M5 19c0-8 5-14 15-15 0 10-6 15-14 15z"/><path d="m5 19 8-8"/>',
  stella: '<path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z"/>',
  gioco: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.6" cy="11.3" r=".9" fill="currentColor"/><circle cx="17.6" cy="13.7" r=".9" fill="currentColor"/>',
  foto: '<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  soldi: '<circle cx="12" cy="12" r="9"/><path d="M15 9.3c-.6-.9-1.7-1.4-3-1.4-1.8 0-3 .9-3 2.1 0 3 6 1.5 6 4.3 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.2-1.6M12 6v1.9M12 16.6V18"/>',
  casa: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.6V20h13V9.6"/><path d="M10 20v-5h4v5"/>',
  codice: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.6 5l-3.2 14"/>',
  luogo: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  penna: '<path d="M4 20h4L19.4 8.6a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14.5 7.5 3 3"/>',
  zampa: '<circle cx="7" cy="9.5" r="1.8"/><circle cx="10.5" cy="6" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/><circle cx="18" cy="9.5" r="1.8"/><path d="M8.5 17.5c0-2.6 1.8-5.5 4-5.5s4 2.9 4 5.5c0 1.6-1.3 2.5-2.6 2.2-.6-.1-1-.4-1.4-.4s-.8.3-1.4.4c-1.3.3-2.6-.6-2.6-2.2z"/>',

  // ---- interfaccia ----
  cerca: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  impost: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  indietro: '<path d="m15 5-7 7 7 7"/>',
  piu: '<path d="M12 5v14M5 12h14"/>',
  chiudi: '<path d="M6 6l12 12M18 6 6 18"/>',
  cestino: '<path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>',
  archivio: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
  griglia: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="17" height="7" rx="2"/>',
  occhio: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  nascosto: '<path d="M2.5 12S6 5.5 12 5.5c2 0 3.6.7 5 1.7M21.5 12s-3.5 6.5-9.5 6.5c-2 0-3.6-.7-5-1.7"/><path d="M4 4l16 16"/>',
  maniglia: '<circle cx="9" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.5" fill="currentColor" stroke="none"/>',
  meta: '<rect x="3" y="5" width="8" height="14" rx="2.5"/><rect x="13" y="5" width="8" height="14" rx="2.5" stroke-dasharray="2.2 2.6"/>',
  intera: '<rect x="3" y="5" width="18" height="14" rx="2.5"/>',
  invio: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  evidenzia: '<path d="m9 14.5-2.500 2.500v2.500h3.500l1.500-1.500"/><path d="m9 14.500 3 3L20.500 9l-4-4z"/>',
  gomma: '<path d="M8.500 19.500 3.800 14.800a1.800 1.800 0 0 1 0-2.500l8-8a1.800 1.800 0 0 1 2.500 0l5.400 5.400a1.800 1.800 0 0 1 0 2.500l-7.300 7.300zM20 19.500H8.500M8 8l7.500 7.500"/>',
  microfono: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  incolla: '<rect x="5" y="5" width="14" height="16" rx="3"/><path d="M9 5a3 3 0 0 1 6 0v1.500H9z"/><path d="M9 12h6M9 16h4"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor"/>',
  lucchetto: '<rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5v-3a4 4 0 0 1 8 0v3M12 14.5v2"/>',
  impronta: '<path d="M6 7.5A7.5 7.5 0 0 1 19.5 12c0 2 0 3.500-.5 5M4.500 12c0-.8.100-1.500.300-2.200M4.500 16c.4-1.200.5-2.500.5-4"/><path d="M8 19.500c.8-2.300 1-4.500 1-7.500a3 3 0 0 1 6 0c0 3.500-.4 6-1.300 8.500M12 12c0 3.500-.3 6-1.300 8.800M16.800 20.500l.5-1.500"/>',
  copia: '<rect x="8.5" y="8.5" width="12" height="12" rx="3"/><path d="M15.5 8.5v-2a3 3 0 0 0-3-3h-6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h2"/>',
  scarica: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  carica: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  condividi: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
  carte: '<rect x="7.5" y="3" width="12" height="16" rx="2.5" transform="rotate(10 13.5 11)"/><rect x="4" y="5" width="12" height="16" rx="2.5"/>',
  luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  chiave: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2.5 2.5M14.5 8.5l2 2"/>',
  vibra: '<rect x="8" y="3.5" width="8" height="17" rx="2.2"/><path d="M4.5 9v6M19.5 9v6"/>',
  giu: '<path d="m6 9 6 6 6-6"/>',
  altro: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  annulla: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  cima: '<path d="M5 4h14M12 20V9M7 13l5-5 5 5"/>',
  fondo: '<path d="M5 20h14M12 4v11M7 11l5 5 5-5"/>',
  scintilla: '<path d="M11 3c.6 4.3 2.7 6.4 7 7-4.3.6-6.4 2.7-7 7-.6-4.3-2.7-6.4-7-7 4.3-.6 6.4-2.7 7-7z"/><path d="M18.5 15c.2 1.5.9 2.2 2.4 2.4-1.5.2-2.2.9-2.4 2.4-.2-1.5-.9-2.2-2.4-2.4 1.5-.2 2.2-.9 2.4-2.4z"/>',
  sposta: '<path d="M4 12h13M13 7l5 5-5 5"/>',
  stellapiena: '<path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z" fill="currentColor"/>',
};

// I simboli che si possono scegliere per una sezione
const ICONE_CAT = ["lucchetto", "libro", "film", "parole", "carrello", "spunta", "lampadina", "strati", "graffetta", "cuore", "musica", "regalo", "aereo",
  "posate", "manubrio", "foglia", "stella", "gioco", "foto", "soldi", "casa", "codice", "luogo", "calendario", "penna", "zampa"];

function ico(nome, classe = "") {
  return `<svg class="i ${classe}" viewBox="0 0 24 24" aria-hidden="true">${ICONE[nome] || ICONE.stella}</svg>`;
}
