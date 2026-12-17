// generado por tools/mkdemo.py desde la app: no editar
const LFX = (() => {
  const pool = [], R = Math.PI / 180, X = c => c.getContext("2d");
  let poolPx = 0, work = 0;
  // lienzos prestados: se devuelven con give. Hay un tope de memoria, porque en el iPad pasarse de él deja los lienzos en blanco.
  function take(w, h) {
    let i = pool.findLastIndex(c => c.width === w && c.height === h), c;
    if (i < 0 && pool.length > 9) i = 0;
    if (i >= 0) { c = pool.splice(i, 1)[0]; poolPx -= c.width * c.height; } else c = document.createElement("canvas");
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = X(c); if (!x) throw new Error("sin memoria para los efectos");
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.shadowColor = "transparent"; x.shadowBlur = x.shadowOffsetX = x.shadowOffsetY = 0; x.clearRect(0, 0, w, h); x.imageSmoothingQuality = "high"; return c;
  }
  const drop = c => { c.width = c.height = 1; };
  function give(...a) { for (const c of a) if (c && !pool.includes(c)) { pool.push(c); poolPx += c.width * c.height; } while (poolPx > 12e6 || pool.length > 14) { const c = pool.shift(); poolPx -= c.width * c.height; drop(c); } }
  function flush() { for (const c of pool) drop(c); pool.length = 0; poolPx = 0; }
  const img = (x, s, ...r) => { work += x.canvas.width * x.canvas.height; x.drawImage(s, ...(r.length ? r : [0, 0])); };
  const copy = s => { const c = take(s.width, s.height); img(X(c), s); return c; };
  const op = (c, mode, s) => { const x = X(c); x.globalCompositeOperation = mode; img(x, s, 0, 0, c.width, c.height); x.globalCompositeOperation = "source-over"; return c; };
  const tint = (c, col) => { const x = X(c); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "source-over"; return c; };
  const flat = (w, h, col) => { const c = take(w, h), x = X(c); x.fillStyle = col; x.fillRect(0, 0, w, h); return c; };
  // casi opaco donde haya dibujo: así un fibrón transparente tiene una silueta clara
  const solidOf = s => { const c = copy(s), x = X(c); for (let i = 0; i < 4; i++) img(x, c); return c; };
  const invOf = s => op(flat(s.width, s.height, "#000"), "destination-out", s);
  // agranda la silueta r px: círculo + círculo = círculo. Cada pasada puede ser más grande que lo ya crecido sin dejar huecos.
  function grow(s, r) {
    let c = copy(s), left = r, step = Math.min(1.5, r);
    while (left > .05) {
      const q = Math.min(left, step), n = q < 2 ? 8 : q < 8 ? 12 : 16, d = take(s.width, s.height), x = X(d); img(x, c);
      for (let i = 0; i < n; i++) img(x, c, Math.cos(i / n * 6.2832) * q, Math.sin(i / n * 6.2832) * q);
      give(c); c = d; left -= q; step *= 3.2;
    }
    return c;
  }
  // 1 px menos por cada lado: lo de abajo se mete un poco bajo el dibujo y no se ve una raya entre los dos
  function shrink(s) { const c = copy(s), x = X(c); x.globalCompositeOperation = "destination-in"; for (let i = 0; i < 4; i++) img(x, s, [.9, -.9, 0, 0][i], [0, 0, .9, -.9][i]); x.globalCompositeOperation = "source-over"; return c; }
  // silueta teñida, desenfocada y movida. Cuanto más desenfoque, menos píxeles hacen falta; full la devuelve a tamaño completo
  function soft(s, color, blur, dx, dy, full) {
    const q = blur > 8 ? Math.max(.2, 8 / blur) : 1, w = Math.max(1, Math.ceil(s.width * q)), h = Math.max(1, Math.ceil(s.height * q)), far = w + 400, c = take(w, h), x = X(c);
    x.shadowColor = color; x.shadowBlur = blur * q; x.shadowOffsetX = far + dx * q; x.shadowOffsetY = dy * q; img(x, s, -far, 0, w, h); x.shadowColor = "transparent"; x.shadowBlur = x.shadowOffsetX = x.shadowOffsetY = 0;
    if (q === 1 || !full) return c;
    const o = take(s.width, s.height); img(X(o), c, 0, 0, o.width, o.height); give(c); return o;
  }
  // pinta s en c con la fusión y la opacidad de e
  const put = (c, s, e, a = e.o, x = 0, y = 0, w = c.canvas.width, h = c.canvas.height) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.globalCompositeOperation = e.m || "source-over"; img(c, s, x, y, w, h); c.restore(); };
  // caja del dibujo cuando no se sabe de antemano. Lienzo aparte: leer píxeles vuelve lento al que se lee
  let bx = null;
  function box(s) {
    const w = 160, h = Math.max(1, Math.round(160 * s.height / s.width)); if (!bx) bx = document.createElement("canvas"); bx.width = w; bx.height = h;
    const x = bx.getContext("2d", { willReadFrequently: true }); x.drawImage(s, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let a = w, b = h, e = 0, f = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 20) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; }
    const k = s.width / w; return e < a ? [0, 0, s.width, s.height] : [a * k, b * k, (e - a + 1) * k, (f - b + 1) * k];
  }
  function gradient(x, [bx, by, bw, bh], e) {
    const cx = bx + bw / 2, cy = by + bh / 2, a = e.a * R, z = e.s / 100;
    const L = (Math.abs(Math.cos(a)) * bw + Math.abs(Math.sin(a)) * bh) / 2 * z, dx = Math.cos(a) * L, dy = -Math.sin(a) * L;
    const g = e.t === "r" ? x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, Math.hypot(bw, bh) / 2 * z)) : x.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    let C = [e.c, e.c2, e.c3]; if (e.inv) C = C.reverse(); if (e.t === "m") C = [C[0], C[1], C[2], C[1], C[0]];
    C.forEach((q, i) => g.addColorStop(i / (C.length - 1), q)); return g;
  }
  const tiles = new Map();
  function tile(t, col) {
    const K = t + col; let c = tiles.get(K); if (c) return c; c = document.createElement("canvas"); const n = t === "grain" ? 128 : 32; c.width = c.height = n; const x = X(c); x.fillStyle = x.strokeStyle = col;
    if (t === "dots") for (const [a, b] of [[8, 8], [24, 24]]) { x.beginPath(); x.arc(a, b, 5.5, 0, 7); x.fill(); }
    if (t === "lines" || t === "cross") { x.fillRect(0, 0, 32, 5); x.fillRect(0, 16, 32, 5); } if (t === "cross") { x.fillRect(0, 0, 5, 32); x.fillRect(16, 0, 5, 32); }
    if (t === "check") { x.fillRect(0, 0, 16, 16); x.fillRect(16, 16, 16, 16); }
    if (t === "grain") { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { x.globalAlpha = .2 + r() * .8; x.fillRect(r() * n | 0, r() * n | 0, 1 + r() * 2 | 0, 1 + r() * 2 | 0); } }
    if (tiles.size > 40) tiles.clear(); tiles.set(K, c); return c;
  }
  const isOn = e => !!e && !!e.on && (e.o > 0 || e.o2 > 0);
  const has = fx => !!fx && Object.entries(fx).some(([k, e]) => k === "fill" ? e < 1 : k !== "wiggle" && isOn(e));
  // hasta dónde se salen del dibujo, en px de salida
  const reach = (fx, k) => Math.ceil(k * Math.max(0, isOn(fx.shadow) ? fx.shadow.d + fx.shadow.b * 1.6 : 0, isOn(fx.outglow) ? fx.outglow.b * 1.6 : 0, isOn(fx.stroke) && fx.stroke.p !== "i" ? fx.stroke.b : 0)) + 3;
  // src (se lo queda) → { under: [[lienzo, efecto]…], body }: lo que va debajo, con su fusión, y el dibujo con lo de dentro.
  // o.box = caja del dibujo, o.page = caja de la hoja y o.org = origen de la capa, en px de src
  function make(src, fx, k, o = {}) {
    const E = n => isOn(fx[n]) ? fx[n] : null, w = src.width, h = src.height, fill = fx.fill ?? 1, under = [], mine = [];
    const own = c => (mine.push(c), c), done = c => { mine.splice(mine.indexOf(c), 1); give(c); };
    let sol = null, core = null, inv = null; const SOL = () => sol || (sol = own(solidOf(src))), INV = () => inv || (inv = own(invOf(SOL()))), CORE = () => core || (core = own(shrink(SOL())));
    const off = e => [-Math.cos(e.a * R) * e.d * k, Math.sin(e.a * R) * e.d * k]; // el ángulo es de dónde viene la luz
    try {
      // --- por fuera
      for (const n of ["shadow", "outglow"]) { const e = E(n); if (!e) continue; const sp = e.sp / 100, b = e.b * k, g = sp > 0 && b > 0 ? own(grow(SOL(), b * sp)) : null, [dx, dy] = n === "shadow" ? off(e) : [0, 0], s = own(soft(g || (n === "outglow" ? SOL() : src), e.c, b * (1 - sp), dx, dy, !e.thru)); if (n === "outglow") img(X(s), s); if (!e.thru) op(s, "destination-out", CORE()); if (g) done(g); under.push([s, e]); }
      const st = E("stroke"), r = st ? st.b * k * (st.p === "c" ? .5 : 1) : 0;
      if (st && st.p !== "i") { const g = own(grow(SOL(), r)); tint(g, st.c); op(g, "destination-out", CORE()); under.push([g, st]); }
      // --- por dentro: se trabaja sobre la silueta opaca y al final se devuelve la transparencia del dibujo
      let body = src;
      if (fill < 1 || st && st.p !== "o" || ["pattern", "grad", "color", "satin", "inglow", "inshadow", "bevel"].some(E)) {
        const b = own(take(w, h)), x = X(b); x.globalAlpha = fill; img(x, SOL()); x.globalAlpha = 1; body = b;
        const paint = (e, style) => { x.save(); x.globalAlpha = e.o; x.globalCompositeOperation = e.m || "source-over"; x.fillStyle = style; x.fillRect(0, 0, w, h); x.restore(); };
        let e;
        if (e = E("pattern")) { const p = x.createPattern(tile(e.t, e.c), "repeat"), z = e.s / 100 * k, g = o.org || [0, 0]; p.setTransform(new DOMMatrix().translate(g[0], g[1]).rotate(-e.a).scale(Math.max(.02, z))); paint(e, p); }
        if (e = E("grad")) paint(e, gradient(x, e.al ? o.box || box(src) : o.page || [0, 0, w, h], e));
        if (e = E("color")) paint(e, e.c);
        if (e = E("satin")) { const [dx, dy] = off(e), s = own(soft(INV(), e.c, e.b * k, dx, dy)), t = own(soft(INV(), e.c, e.b * k, -dx, -dy)); op(s, "xor", t); done(t); if (e.inv) { const q = own(op(flat(s.width, s.height, e.c), "destination-out", s)); put(x, q, e); done(q); } else put(x, s, e); done(s); }
        if (e = E("inglow")) { const sp = e.sp / 100, g = sp > 0 ? own(grow(INV(), e.b * k * sp)) : null; let s = own(soft(g || INV(), e.c, e.b * k * (1 - sp), 0, 0)); img(X(s), s); if (e.ctr) { const q = own(op(flat(s.width, s.height, e.c), "destination-out", s)); done(s); s = q; } put(x, s, e); done(s); if (g) done(g); }
        if (e = E("inshadow")) { const sp = e.sp / 100, g = sp > 0 ? own(grow(INV(), e.b * k * sp)) : null, [dx, dy] = off(e), s = own(soft(g || INV(), e.c, e.b * k * (1 - sp), dx, dy)); put(x, s, e); done(s); if (g) done(g); }
        if (e = E("bevel")) {
          const D = e.b * k * .55, dx = -Math.cos(e.a * R) * D, dy = Math.sin(e.a * R) * D, B = e.b * k * (.25 + e.sf / 100 * 1.2), P = own(soft(INV(), "#000", B, dx, dy)), N = own(soft(INV(), "#000", B, -dx, -dy));
          for (const [hi, lo, col, a, m] of [[N, P, e.c2, e.o2, "multiply"], [P, N, e.c, e.o, "screen"]]) { if (!(a > 0)) continue; const g = own(copy(hi)); op(g, "destination-in", hi); op(g, "destination-out", lo); tint(g, col); img(X(g), g); put(x, g, { m, o: a }); done(g); }
          done(P); done(N);
        }
        if (st && st.p !== "o") { const g = own(tint(grow(INV(), r), st.c)); put(x, g, st); done(g); }
        op(b, "destination-in", src);
      }
      for (const c of [body, ...under.map(u => u[0])]) if (mine.includes(c)) mine.splice(mine.indexOf(c), 1);
      give(...mine); if (body !== src) give(src);
      return { under, body };
    } catch (err) { give(...mine); give(src); throw err; }
  }
  const lay = (c, r, al = 1, x = 0, y = 0, w = c.canvas.width, h = c.canvas.height) => { for (const [s, e] of r.under) put(c, s, e, e.o * al, x, y, w, h); put(c, r.body, {}, al, x, y, w, h); };
  const free = r => give(r.body, ...r.under.map(u => u[0]));
  const draw = (c, src, fx, k = 1) => { const r = make(copy(src), has(fx) ? fx : {}, k); lay(c, r); free(r); };
  return { draw, has, take, give, make, lay, free, reach, flush, work: () => { const w = work; work = 0; return w; } };
})();
const LF_M = { "source-over": "Normal", multiply: "Multiplicar", screen: "Trama", overlay: "Superponer", "soft-light": "Luz suave", "hard-light": "Luz fuerte", "color-dodge": "Sobreexponer", color: "Color", luminosity: "Luminosidad", difference: "Diferencia" };
const lfM = ["m", "Fusión", "sel", LF_M], lfC = ["c", "Color", "col"], lfO = ["o", "Opacidad", "pct"], lfA = ["a", "Luz desde", "deg"], lfS = ["sp", "Extender", 0, 100, 1, "%"];
const LF_D = {
  wiggle:   ["Temblor", { a: 4, n: 2, w: 60 }, [["a", "Cantidad", 0, 20, .5, ""], ["w", "Tamaño de onda", 8, 200, 1, ""], ["n", "Cambia cada", 1, 6, 1, " f"]]],
  bevel:    ["Bisel y relieve", { b: 14, sf: 35, a: 120, c: "#ffffff", o: .8, c2: "#3a1d00", o2: .5 }, [["b", "Tamaño", 1, 60, 1, ""], ["sf", "Suavizar", 0, 100, 1, "%"], lfA, ["c", "Luz", "col"], ["o", "Fuerza luz", "pct"], ["c2", "Sombra", "col"], ["o2", "Fuerza sombra", "pct"]]],
  stroke:   ["Trazo (contorno)", { b: 8, p: "o", c: "#ffffff", o: 1 }, [["b", "Grosor", 1, 50, 1, ""], ["p", "Posición", "sel", { o: "Por fuera", c: "Centrado", i: "Por dentro" }], lfC, lfO]],
  inshadow: ["Sombra interior", { b: 16, d: 8, a: 120, sp: 0, c: "#1a0f2e", o: .55, m: "multiply" }, [["b", "Tamaño", 0, 80, 1, ""], ["d", "Distancia", 0, 60, 1, ""], lfA, lfS, lfC, lfO, lfM]],
  inglow:   ["Resplandor interior", { b: 24, sp: 0, c: "#fff3b0", o: .8, m: "screen", ctr: 0 }, [["b", "Tamaño", 1, 120, 1, ""], lfS, ["ctr", "Desde el centro", "ck"], lfC, lfO, lfM]],
  satin:    ["Satinado", { b: 24, d: 22, a: 20, c: "#000000", o: .35, m: "multiply", inv: 0 }, [["b", "Tamaño", 0, 100, 1, ""], ["d", "Distancia", 1, 100, 1, ""], ["a", "Ángulo", "deg"], ["inv", "Invertir", "ck"], lfC, lfO, lfM]],
  color:    ["Superponer color", { c: "#e0533d", o: 1, m: "source-over" }, [lfC, lfO, lfM]],
  grad:     ["Superponer degradado", { t: "l", c: "#5b2a86", c2: "#e0533d", c3: "#f2cf4a", a: 90, s: 100, al: 1, inv: 0, o: 1, m: "source-over" }, [["t", "Forma", "sel", { l: "Lineal", r: "Radial", m: "Reflejado" }], ["c", "Color 1", "col"], ["c2", "Color 2", "col"], ["c3", "Color 3", "col"], ["a", "Ángulo", "deg"], ["s", "Escala", 10, 200, 1, "%"], ["al", "Sigue al dibujo", "ck"], ["inv", "Invertir", "ck"], lfO, lfM]],
  pattern:  ["Superponer motivo", { t: "dots", c: "#1c1c1c", s: 60, a: 0, o: .5, m: "source-over" }, [["t", "Motivo", "sel", { dots: "Puntos", lines: "Rayas", cross: "Trama", check: "Cuadros", grain: "Grano" }], lfC, ["s", "Escala", 15, 200, 1, "%"], ["a", "Ángulo", "deg"], lfO, lfM]],
  outglow:  ["Resplandor exterior", { b: 40, sp: 5, c: "#ffd34d", o: .9, m: "source-over", thru: 0 }, [["b", "Tamaño", 1, 150, 1, ""], lfS, lfC, lfO, lfM]],
  shadow:   ["Sombra paralela", { b: 18, d: 14, a: 120, sp: 0, c: "#1c1230", o: .45, m: "multiply", thru: 0 }, [["b", "Tamaño", 0, 100, 1, ""], ["d", "Distancia", 0, 120, 1, ""], lfA, lfS, ["thru", "Ver a través", "ck"], lfC, lfO, lfM]],
};
const LF_P = {
  "Sin efectos": {},
  "Pegatina": { stroke: { b: 12, c: "#ffffff" }, shadow: { b: 14, d: 8, o: .4 } },
  "Neón": { bg: "noche", color: { c: "#3a0f35", o: .9 }, inglow: { b: 30, sp: 10, c: "#ff3d9a", o: 1, m: "source-over" }, stroke: { b: 6, p: "i", c: "#ffe9f4" }, outglow: { b: 60, sp: 8, c: "#ff2f92", o: 1, m: "screen" } },
  "Recorte": { pattern: { t: "grain", o: .22, s: 100, m: "soft-light" }, bevel: { b: 4, sf: 10, o: .55, o2: .25 }, shadow: { b: 22, d: 16, o: .5 } },
  "Dorado": { grad: { c: "#7a4a06", c2: "#f7d774", c3: "#b87912", a: 100 }, satin: { b: 18, d: 14, o: .3, c: "#5a3000" }, bevel: { b: 14, sf: 25, o: .95, o2: .6, c: "#fff6d0", c2: "#3a1d00" }, shadow: { b: 12, d: 8 } },
  "Gelatina": { inglow: { b: 34, c: "#ffffff", o: .6, m: "soft-light" }, inshadow: { b: 34, d: 16, a: 290, o: .5 }, bevel: { b: 26, sf: 60, o: .9, o2: .3 }, shadow: { b: 26, d: 12, o: .35 } },
  "Cómic": { pattern: { t: "dots", o: .35, s: 45, a: 15 }, stroke: { b: 7, c: "#1c1c1c" }, shadow: { b: 0, d: 18, a: 135, c: "#1c1c1c", o: 1, m: "source-over" } },
  "Vidrio": { fill: .15, inglow: { b: 18, c: "#ffffff", o: .7, m: "source-over" }, bevel: { b: 18, sf: 40, o: 1, o2: .35, c2: "#12304a" }, shadow: { b: 20, d: 10, o: .3 } },
  "Atardecer": { grad: {}, wiggle: { a: 3 } },
};
const lfClone = o => JSON.parse(JSON.stringify(o)), lfBase = () => { const o = { fill: 1 }; for (const k in LF_D) o[k] = { on: 0, ...LF_D[k][1] }; return o; };
const lfWith = p => { const o = lfBase(); for (const k in p) { if (k === "fill") o.fill = p.fill; else if (k !== "bg") Object.assign(o[k], p[k], { on: 1 }); } return o; };
