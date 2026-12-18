/* nodo.js — il simbolo di Note: un nodo colorato, come il "nodo al fazzoletto" per non dimenticare.
   È un nodo a trifoglio: il nastro passa sopra e sotto sé stesso, e cambia colore lungo la strada
   (i colori delle sezioni). Lo stesso disegno serve per il logo, l'attesa dell'IA e l'icona dell'app. */
"use strict";

const NODO_COLORI = ["#7C6CFF", "#FF4D8D", "#FF9F1C", "#22D3A6", "#3FA9FF"];
const NODO_RGB = NODO_COLORI.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));

// I punti del nodo, già centrati e scalati tra -1 e 1. z > 0 = il nastro passa sopra.
const NODO_PUNTI = (() => {
  const N = 360, p = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    p.push([Math.sin(t) + 2 * Math.sin(2 * t), -(Math.cos(t) - 2 * Math.cos(2 * t)), -Math.sin(3 * t)]);
  }
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const m = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
  return p.map(([x, y, z]) => [(x - cx) / m, (y - cy) / m, z]);
})();

function coloreNodo(t) {
  const n = NODO_RGB.length, x = (((t % 1) + 1) % 1) * n, i = Math.floor(x) % n, f = x - Math.floor(x);
  const a = NODO_RGB[i], b = NODO_RGB[(i + 1) % n];
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)},${Math.round(a[1] + (b[1] - a[1]) * f)},${Math.round(a[2] + (b[2] - a[2]) * f)})`;
}

/* Disegna il nodo su un canvas (che deve avere lo sfondo trasparente: i "buchi" degli incroci si fanno cancellando).
   progresso 0→1 = quanto nastro è già disegnato; sfasa = sposta i colori lungo il nastro. */
function disegnaNodo(ctx, cx, cy, r, spess, { progresso = 1, sfasa = 0, gap = spess * 0.42, luce = true } = {}) {
  const P = NODO_PUNTI, N = P.length - 1, fine = Math.max(1, Math.round(N * Math.min(1, progresso)));
  const X = (i) => cx + P[i][0] * r, Y = (i) => cy + P[i][1] * r;
  // quanti punti servono per coprire la "testa" arrotondata del nastro (mezzo spessore)
  const oltre = (i, dir) => {
    let d = 0, k = i;
    while (d < spess / 2 && k + dir >= 0 && k + dir <= N) { d += Math.hypot(X(k + dir) - X(k), Y(k + dir) - Y(k)); k += dir; }
    return k;
  };
  const nastro = (i0, i1, ripasso) => {
    ctx.lineCap = "round"; ctx.lineWidth = spess;
    for (let i = i0; i < i1; i++) {
      ctx.strokeStyle = coloreNodo(i / N + sfasa);
      ctx.beginPath(); ctx.moveTo(X(i), Y(i)); ctx.lineTo(X(i + 1), Y(i + 1)); ctx.stroke();
    }
    if (luce) {   // un filo di luce sopra il nastro: lo fa sembrare un tubo
      const a = ripasso ? oltre(i0, -1) : i0, b = ripasso ? Math.min(oltre(i1, 1), fine) : i1;
      ctx.strokeStyle = "rgba(255,255,255,.32)"; ctx.lineWidth = spess * 0.2; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(X(a), Y(a));
      for (let i = a + 1; i <= b; i++) ctx.lineTo(X(i), Y(i));
      ctx.stroke();
    }
  };
  ctx.save();
  ctx.lineJoin = "round";
  nastro(0, fine);
  // dove il nastro passa sopra: apro un varco e lo ridisegno
  for (let i = 0; i < fine;) {
    if (P[i][2] > 0.25) {
      let j = i;
      while (j < fine && P[j][2] > 0.25) j++;
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "butt"; ctx.lineWidth = spess + gap * 2; ctx.strokeStyle = "#000";
      ctx.beginPath(); ctx.moveTo(X(i), Y(i));
      for (let k = i + 1; k <= j; k++) ctx.lineTo(X(k), Y(k));
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
      nastro(i, j, true);
      i = j;
    } else i++;
  }
  ctx.restore();
}

/* Un nodo dentro un <canvas>: si adatta alla densità dello schermo. */
function nodoSu(canvas, opz = {}) {
  const lato = canvas.clientWidth || parseFloat(canvas.getAttribute("width")) || 40;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(lato * dpr); canvas.height = Math.round(lato * dpr);
  const ctx = canvas.getContext("2d");
  const L = canvas.width;
  const disegna = (o) => { ctx.clearRect(0, 0, L, L); disegnaNodo(ctx, L / 2, L / 2, L * 0.36, L * (opz.spess || 0.11), o); };
  if (opz.anima && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const t0 = performance.now(), durata = opz.durata || 1100;
    const passo = (t) => {
      const x = Math.min(1, (t - t0) / durata), e = 1 - Math.pow(1 - x, 3);
      disegna({ progresso: e });
      if (x < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  } else if (opz.gira) {
    let vivo = true;
    const passo = (t) => {
      if (!vivo || !canvas.isConnected) return;
      disegna({ sfasa: t / 2400 });
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    return () => { vivo = false; };
  } else disegna({});
  return () => {};
}
