// Referencias: sincronizar tableros con GitHub entre dos dispositivos, con un GitHub de mentira (nada sale a la red).
//   node tests/referencias-sync.cjs            (sirve el repo en http://localhost:8791; PW=ruta a playwright)
//   ENG=webkit node tests/referencias-sync.cjs
const path = require("path"), http = require("child_process"), crypto = require("crypto");
const pw = require(process.env.PW || path.join(process.env.HOME, "storyboard/node_modules/playwright"));
const eng = process.env.ENG || "chromium", PORT = 8791, URL_ = `http://localhost:${PORT}/referencias/index.html`;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const sha = b => crypto.createHash("sha1").update(b).digest("hex"), KEY = "github_pat_PRUEBA";
let files = new Map(), repos = ["yo/referencias-tableros"], puts = [], slow = 0, limit = 0, offline = false;
async function fake(route) {
  const q = route.request(), u = new URL(q.url()), cors = { "access-control-allow-origin": "*", "access-control-expose-headers": "retry-after" };
  const json = (status, o, h = {}) => route.fulfill({ status, contentType: "application/json", headers: { ...cors, ...h }, body: JSON.stringify(o) });
  if (offline) return route.abort("internetdisconnected");
  if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
  if (slow) await new Promise(r => setTimeout(r, slow));
  if (q.headers().authorization !== "Bearer " + KEY) return json(401, { message: "Bad credentials" });
  if (u.pathname === "/user/repos") return json(200, [...repos.map(full_name => ({ full_name, private: true, permissions: { push: true } })), { full_name: "yo/web-publica", private: false, permissions: { push: true } }]);
  const R = repos.find(r => u.pathname === "/repos/" + r); if (R) return json(200, { full_name: R, private: true, permissions: { push: true } });
  const m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+\/contents\/(.+)$/); if (!m) return json(404, { message: "Not Found" });
  const p = decodeURIComponent(m[1]);
  if (q.method() === "PUT") {
    if (limit > 0 && p.startsWith("media/")) { limit--; if (!limit) return json(403, { message: "You have exceeded a secondary rate limit" }, { "retry-after": "1" }); }
    const b = JSON.parse(q.postData()), ex = files.get(p);
    if (ex && !b.sha) return json(422, { message: "\"sha\" wasn't supplied." });
    if (ex && b.sha !== ex.sha) return json(409, { message: "sha does not match" });
    const buf = Buffer.from(b.content, "base64"); files.set(p, { buf, sha: sha(buf) }); puts.push(p); return json(201, { content: { sha: sha(buf) } });
  }
  const dir = [...files.keys()].filter(k => k.startsWith(p + "/")).map(k => ({ name: k.slice(p.length + 1), type: "file" }));
  if (dir.length) return json(200, dir);
  const f = files.get(p); if (!f) return json(404, { message: "Not Found" });
  if ((q.headers().accept || "").includes("raw")) return route.fulfill({ status: 200, headers: cors, body: f.buf });
  return json(200, { sha: f.sha, size: f.buf.length, content: f.buf.length > 1e6 ? "" : f.buf.toString("base64") });
}
const J = p => JSON.parse(files.get(p).buf.toString());
(async () => {
  const srv = http.spawn("python3", ["-m", "http.server", String(PORT)], { cwd: path.join(__dirname, ".."), stdio: "ignore" });
  await new Promise(r => setTimeout(r, 900));
  const b = await pw[eng].launch(eng === "chromium" ? { executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" } : {}), errs = [];
  // WebKit only keeps pictures (Blobs) in IndexedDB in a context with a profile on disk, as Safari does
  const tmp = require("fs").mkdtempSync(path.join(require("os").tmpdir(), "refsync-")), open = [];
  const ctx = async o => { const c = eng === "webkit" ? await pw.webkit.launchPersistentContext(path.join(tmp, String(open.length)), o) : await b.newContext(o); open.push(c); return c; };
  try {
    const dev = async (w, h) => {
      const c = await ctx({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
      await c.route("https://api.github.com/**", fake);
      const p = await c.newPage(); p.ctx = c; p.asks = [];
      p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => { p.asks.push(d.message()); d.accept(); });
      await p.goto(URL_); await p.waitForTimeout(600);
      await p.evaluate(() => { GH_IDLE = 300; GH_PAUSE = 400; });
      return p;
    };
    const idle = async p => { for (let i = 0; i < 150; i++) { await p.waitForTimeout(100); if (await p.evaluate(() => !ghBusy && !ghAgain && !ghTimer)) return; } ok(false, "la sincronización no termina"); };
    const sync = async p => { await p.evaluate(() => { clearTimeout(ghTimer); ghTimer = 0; return ghAuto(); }); await idle(p); };
    const runAll = async p => { for (let i = 0; i < 20; i++) { await p.evaluate(() => { clearTimeout(ghTimer); ghTimer = 0; return ghAuto(); }); if (await p.evaluate(() => !/tandas|pausa/.test(ghLine))) return; await p.waitForTimeout(200); } };
    const addPics = (p, n, at = true) => p.evaluate(async ([n, at]) => {
      for (let i = 0; i < n; i++) {
        const c = document.createElement("canvas"); c.width = 300 + i * 10; c.height = 200; const x = c.getContext("2d");
        x.fillStyle = `hsl(${(i * 67) % 360} 70% 50%)`; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#fff"; x.fillText("ref " + i + " " + Math.random(), 20, 40);
        const t = await importBlob(await new Promise(r => c.toBlob(r, "image/jpeg", .9)));
        if (at) placeImage(t, 300 + i * 40, 300 + i * 30);
      }
      save(); await saveNow();
    }, [n, at]);
    const state = p => p.evaluate(async () => {
      const o = {};
      for (const e of IDX.boards) { const d = e.id === IDX.current ? B : await dbGet("board:" + e.id); const imgs = await Promise.all(d.items.map(i => dbGet("img:" + i.img)));
        o[e.name] = { items: d.items.length, tray: d.tray.length, imgs: imgs.filter(Boolean).length, x: d.items.map(i => Math.round(i.x)).join(",") }; }
      return o;
    });
    const openDlg = p => p.evaluate(() => { $("#boardName").click(); $("#ghOpen").click(); });
    const conn = async (p, k) => { await openDlg(p); await p.waitForTimeout(100); await p.fill("#ghTok", k); await p.click("#ghSave"); await p.waitForTimeout(400); await idle(p); };

    // ---- conectar
    const A = await dev(1194, 834);
    await openDlg(A); await A.waitForTimeout(150);
    const links = await A.evaluate(() => [...document.querySelectorAll("#ghSteps a")].map(a => a.href));
    ok(links[0] === "https://github.com/signup" && /\/new\?name=referencias-tableros&visibility=private/.test(links[1]) && /personal-access-tokens\/new\?name=Referencias.*contents=write/.test(links[2]), "los enlaces de los pasos llegan rellenos, con referencias-tableros");
    await A.screenshot({ path: path.join(__dirname, `out-ref-gh-ipad-${eng}.png`) });
    await conn(A, "github_pat_mala"); ok(/no acepta la llave/.test(await A.textContent("#ghStatus")) && !await A.evaluate(() => ghOk()), "una llave mala se explica y no se guarda");
    repos = ["yo/storyboard-proyectos"]; await conn(A, KEY); ok(/solo ve la carpeta de Storyboard/.test(await A.textContent("#ghStatus")) && !await A.evaluate(() => ghOk()), "nunca usa la carpeta de Storyboard: dice qué paso falta");
    repos = ["yo/uno", "yo/dos", "yo/storyboard-proyectos"]; await conn(A, KEY); ok(await A.locator("[data-ghrepo]").count() === 2 && !await A.evaluate(() => ghOk()), "con varias carpetas deja elegir (sin la de Storyboard ni la pública)");
    repos = ["yo/storyboard-proyectos", "yo/referencias-tableros"]; await conn(A, KEY);
    ok(await A.evaluate(() => gh.repo) === "yo/referencias-tableros" && /Conectado/.test(await A.textContent("#ghStatus")) && !await A.locator("#ghSteps").isVisible(), "con la llave basta: encuentra referencias-tableros");
    await A.screenshot({ path: path.join(__dirname, `out-ref-gh-conectado-${eng}.png`) });
    ok(!puts.length, "un tablero vacío no se sube"); await A.click("#ghClose");

    // ---- subir
    await A.evaluate(() => { IDX.boards[0].name = "Personajes"; saveNow(); });
    await addPics(A, 3); await addPics(A, 1, false); await sync(A);
    const bid = await A.evaluate(() => IDX.current), up = J(`boards/${bid}.json`);
    ok(puts.filter(x => x.startsWith("media/img-")).length === 4 && up.board.items.length === 3 && up.board.tray.length === 4 && puts.at(-1) === "index.json", `sube las 4 fotos, el tablero y el índice (${puts.length} archivos)`);
    ok(!puts.some(x => x.startsWith("media/thumb-")), "las miniaturas de las fotos no se suben (se hacen en cada dispositivo)");
    ok(/Sincronizado/.test(await A.evaluate(() => ghLine)), "dice ✓ Sincronizado");
    puts = []; await A.evaluate(() => { B.cam.x += 200; save(); }); await sync(A); ok(!puts.length, "mover la vista no cuenta como cambio: no sube nada");
    // por tiempo: tras un rato sin tocar, sube solo
    puts = []; await A.evaluate(() => { B.items[0].x += 50; save(); }); await A.waitForTimeout(6500); await idle(A);
    ok(puts.includes(`boards/${bid}.json`) && !puts.some(x => x.startsWith("media/")), "tras una pausa sube solo lo cambiado, sin repetir las fotos");

    // ---- otro dispositivo
    const Bd = await dev(393, 852); await conn(Bd, KEY); await Bd.click("#ghClose");
    let sB = await state(Bd);
    ok(sB.Personajes && sB.Personajes.items === 3 && sB.Personajes.imgs === 3 && sB.Personajes.tray === 4 && !sB["Mi tablero"], `el tablero aparece en el iPhone con sus fotos, y el vacío de inicio se va (${JSON.stringify(sB)})`);
    ok(await Bd.evaluate(async () => !!(await dbGet("thumb:" + B.tray[0].id))), "y hace las miniaturas de la bandeja");
    await Bd.waitForTimeout(400);
    ok(await Bd.evaluate(() => [...document.querySelectorAll(".item img")].filter(i => i.complete && i.naturalWidth).length) === 3, "las fotos se ven en el lienzo");
    await Bd.screenshot({ path: path.join(__dirname, `out-ref-iphone-${eng}.png`) });
    // ida y vuelta
    await Bd.evaluate(() => { B.items[1].x = 777; B.items[1].r = 90; save(); }); await sync(Bd);
    puts = []; await sync(A); const sA = await state(A);
    ok(sA.Personajes.x.split(",").includes("777") && !A.asks.length && !puts.length, "lo movido en el iPhone aparece en el iPad sin preguntar ni subir nada");
    puts = []; await sync(A); await sync(Bd); ok(!puts.length, "cuando todo está igual no se sube nada");
    // un tablero nuevo en B llega a A
    await Bd.evaluate(async () => { const id = newId(); IDX.boards.push({ id, name: "Fondos" }); await saveNow(); await openBoard(id); });
    await addPics(Bd, 2); await sync(Bd); await sync(A);
    ok((await state(A)).Fondos?.items === 2 && (await state(A)).Fondos?.imgs === 2, "un tablero hecho en el iPhone aparece en el iPad");

    // ---- cambió en los dos
    await A.evaluate(async () => { gh.auto = false; await openBoard(IDX.boards.find(b => b.name === "Personajes").id); B.items[0].x = 111; save(); await saveNow(); });
    await Bd.evaluate(async () => { await openBoard(IDX.boards.find(b => b.name === "Personajes").id); B.items[0].x = 222; save(); await saveNow(); });
    await addPics(Bd, 1); await sync(Bd);
    puts = []; await A.evaluate(() => { gh.auto = true; }); await sync(A);
    ok(await A.locator("#ghBar").isVisible() && /cambió aquí y en otro/.test(await A.textContent("#ghBarT")) && !puts.length && (await state(A)).Personajes.x.split(",")[0] === "111", "si cambió en los dos lados no pisa nada y pregunta");
    await A.screenshot({ path: path.join(__dirname, `out-ref-choque-${eng}.png`) });
    await A.click("#ghBothB"); await A.waitForTimeout(300); await idle(A);
    const sA2 = await state(A), mine = sA2["Personajes (de este dispositivo)"];
    ok(sA2.Personajes.items === 4 && sA2.Personajes.imgs === 4 && sA2.Personajes.x.split(",")[0] === "222" && mine?.items === 3 && mine.imgs === 3 && mine.x.split(",")[0] === "111", `«Guardar las dos» conserva ambas (${JSON.stringify(sA2)})`);
    ok(await A.evaluate(async () => { const ids = []; for (const e of IDX.boards) { const d = e.id === IDX.current ? B : await dbGet("board:" + e.id); ids.push(...d.items.map(i => i.id), ...d.items.map(i => i.img)); } return new Set(ids).size === ids.length; }), "sin identificadores ni fotos compartidas entre tableros");
    await sync(Bd); ok((await state(Bd))["Personajes (de este dispositivo)"]?.imgs === 3, "y la copia llega también al otro dispositivo");
    // usar la de aquí / la de GitHub
    await A.evaluate(async () => { gh.auto = false; await openBoard(IDX.boards.find(b => b.name === "Fondos").id); B.items[0].x = 1; save(); await saveNow(); });
    await Bd.evaluate(async () => { await openBoard(IDX.boards.find(b => b.name === "Fondos").id); B.items[0].x = 2; save(); await saveNow(); }); await sync(Bd);
    await A.evaluate(() => { gh.auto = true; }); await sync(A); await A.click("#ghMine"); await A.waitForTimeout(200); await idle(A); await sync(Bd);
    ok((await state(Bd)).Fondos.x.split(",")[0] === "1" && (await state(A)).Fondos.x.split(",")[0] === "1", "«Usar la de aquí» la manda a los demás");

    // ---- con el dedo puesto no cambia el tablero abierto
    await Bd.evaluate(() => { B.items[0].x = 3; save(); }); await sync(Bd);
    await A.evaluate(() => ptrs.set(99, { x: 1, y: 1 })); await A.evaluate(() => { clearTimeout(ghTimer); ghTimer = 0; return ghAuto(); }); await A.evaluate(() => { clearTimeout(ghTimer); ghTimer = 0; });
    ok((await state(A)).Fondos.x.split(",")[0] === "1", "con el dedo en el lienzo no cambia el tablero por debajo");
    await A.evaluate(() => ptrs.delete(99)); await sync(A); ok((await state(A)).Fondos.x.split(",")[0] === "3", "y lo actualiza al soltar");

    // ---- borrar en un dispositivo
    await Bd.evaluate(async () => { await openBoard(IDX.boards.find(b => b.name === "Fondos").id); }); await Bd.evaluate(() => $("#bDelete").click()); await Bd.waitForTimeout(300); await idle(Bd);
    ok(/en tus otros dispositivos/.test(Bd.asks.at(-1)) && J("index.json").boards && Object.values(J("index.json").boards).some(r => r.name === "Fondos" && r.del), "borrar avisa que es en todos y lo marca en GitHub");
    await sync(A); ok(!(await state(A)).Fondos, "el otro dispositivo también lo borra");
    ok([...files.keys()].some(k => k.startsWith("boards/")) && files.size > 5, "en GitHub queda la copia");

    // ---- sin conexión
    // (WebKit en Playwright no decodifica blob: con la red cortada, tampoco en la versión de antes: ahí solo se corta GitHub)
    offline = true; if (eng !== "webkit") await A.ctx.setOffline(true);
    await addPics(A, 1); await sync(A);
    ok(/Sin conexión/.test(await A.evaluate(() => ghLine)) && (await state(A))[await A.evaluate(() => bEntry(IDX.current).name)].imgs >= 1, "sin conexión se sigue trabajando y lo dice");
    offline = false; if (eng !== "webkit") await A.ctx.setOffline(false); await A.evaluate(() => { GH_IDLE = 300; GH_PAUSE = 400; }); puts = []; await sync(A);
    ok(puts.some(x => x.startsWith("media/img-")) && /Sincronizado/.test(await A.evaluate(() => ghLine)), "al volver la conexión sube lo pendiente");

    // ---- muchas fotos: por tandas, y la pausa que pide GitHub
    await A.evaluate(async () => { const id = newId(); IDX.boards.push({ id, name: "Muchas" }); await saveNow(); await openBoard(id); GH_BATCH = 4; });
    await addPics(A, 9); puts = [];
    await A.evaluate(() => { clearTimeout(ghTimer); ghTimer = 0; return ghAuto(); });
    const mid = await A.evaluate(() => IDX.current);
    ok(puts.filter(x => x.startsWith("media/")).length === 4 && !files.has(`boards/${mid}.json`) && /tandas/.test(await A.evaluate(() => ghLine)), "un tablero grande sube por tandas y no se publica hasta tener todas sus fotos");
    await runAll(A); await idle(A); ok(files.has(`boards/${mid}.json`) && J(`boards/${mid}.json`).board.items.length === 9, "y termina solo");
    await A.evaluate(async () => { GH_BATCH = 40; for (const it of [...B.items]) await 0; }); await addPics(A, 3); limit = 2; puts = [];
    await A.evaluate(() => { clearTimeout(ghTimer); ghTimer = 0; return ghAuto(); });
    ok(/pausa/.test(await A.evaluate(() => ghLine)), "si GitHub pide una pausa, espera");
    await A.waitForTimeout(1300); await idle(A); await runAll(A);
    ok(J(`boards/${mid}.json`).board.items.length === 12 && /Sincronizado/.test(await A.evaluate(() => ghLine)), "y luego sigue hasta el final");
    await sync(Bd); ok((await state(Bd)).Muchas?.imgs === 12, "el otro dispositivo baja las 12");

    // ---- un modelo 3D propio
    const obj = "v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nv 0 0 1\nv 1 0 1\nv 1 1 1\nv 0 1 1\nf 1 2 3 4\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n";
    const mOk = await A.evaluate(async src => { try { const t = await importModel(new File([src], "cubo.obj")); placeImage(t, 400, 300); await saveNow(); return true; } catch (e) { return e.message; } }, obj);
    if (mOk === true) {
      puts = []; await sync(A);
      ok(puts.some(x => /^media\/model-/.test(x)) && puts.some(x => /^media\/thumb-/.test(x)), "un modelo 3D propio sube con su miniatura");
      await sync(Bd); await Bd.waitForTimeout(500);
      ok(await Bd.evaluate(async () => { const e = IDX.boards.find(b => b.name === "Muchas"), d = e.id === IDX.current ? B : await dbGet("board:" + e.id), it = d.items.find(i => i.type === "model"); const m = it && await dbGet("model:" + it.model); return !!(m && m.ext === "obj" && m.blob.size > 50); }), "y llega al otro dispositivo");
    } else console.log("SKIP modelo 3D: " + mOk);

    // ---- se abre sin conexión (con el service worker de verdad)
    if (eng !== "webkit") { /* WebKit de Playwright no recarga sin red */ const c = await ctx({ viewport: { width: 1024, height: 768 } }); await c.route("https://api.github.com/**", fake); const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message));
      await p.goto(URL_); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(500); await addPics(p, 2);
      await c.setOffline(true); await p.reload(); await p.waitForTimeout(700);
      ok(await p.evaluate(() => B.items.length) === 2 && await p.evaluate(() => [...document.querySelectorAll(".item img")].filter(i => i.complete && i.naturalWidth).length) === 2, "sin conexión la app abre con sus fotos, como antes");
      }
    ok(!errs.length, `sin errores en la página${errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""}`);
  } finally { for (const c of open) await c.close().catch(() => {}); await b.close(); srv.kill(); require("fs").rmSync(tmp, { recursive: true, force: true }); }
})().catch(e => { console.log("FAIL " + e.stack); process.exitCode = 1; });
