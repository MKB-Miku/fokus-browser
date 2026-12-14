// Ende-zu-Ende-Test: startet den echten Fokus-Browser gegen eine lokale Testseite.
// Start: npm run test:e2e   (unter Linux ohne Bildschirm: xvfb-run npm run test:e2e)
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert");
const { _electron: electron } = require("playwright-core");

const PAGE = (title) => `<!doctype html><title>${title}</title><h1>${title}</h1>
  <a id="bad" href="https://www.youtube.com/">YouTube</a>
  <a id="good" href="/artifact/zwei">Seite 2</a>
  <a id="popup" href="https://www.youtube.com/" target="_blank">Popup</a>`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, what, ms = 8000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await fn()) return; await sleep(100); }
  throw new Error("Zeitüberschreitung: " + what);
}

(async () => {
  const server = http.createServer((req, res) => {
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.end(PAGE(req.url.includes("zwei") ? "Seite 2" : "AI-SCHOOL Test"));
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const port = server.address().port;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fokus-"));
  const cfgFile = path.join(dir, "config.json");
  fs.writeFileSync(cfgFile, JSON.stringify({
    startUrl: `http://127.0.0.1:${port}/artifact/eins`,
    allowed: [{ host: "127.0.0.1", protocol: "http:", port, paths: ["/artifact/"] }],
    durations: [0.05, 25],
    emergencyPhrase: "Ich breche ab",
  }));

  const launch = () => electron.launch({
    args: [...(process.getuid && process.getuid() === 0 ? ["--no-sandbox"] : []), path.join(__dirname, ".."), `--user-data-dir=${dir}/data`],
    env: { ...process.env, FOKUS_CONFIG: cfgFile },
  });
  // Hilfsfunktion: Code im Hauptprozess ausführen und die Adresse der AI-SCHOOL-Ansicht lesen
  const views = (app) => app.evaluate(({ webContents }) =>
    webContents.getAllWebContents().map((w) => ({ id: w.id, url: w.getURL() })));
  const contentUrl = async (app) => ((await views(app)).find((v) => v.url.startsWith("http")) || {}).url;
  const runIn = (app, match, js) => app.evaluate(({ webContents }, [m, code]) =>
    webContents.getAllWebContents().find((w) => w.getURL().includes(m)).executeJavaScript(code), [match, js]);

  let passed = 0;
  const check = (name) => { passed++; console.log("ok -", name); };

  /* --- Lauf 1: Sperren und Notausgang --- */
  let app = await launch();
  await waitFor(async () => (await views(app)).some((v) => v.url.endsWith("bar.html")), "Leiste geladen");
  await sleep(500);
  assert.strictEqual(await contentUrl(app), undefined); check("vor dem Start ist die AI-SCHOOL noch nicht geladen");

  await runIn(app, "bar.html", `[...document.querySelectorAll('#durations button')].find(b => b.textContent === '25 min').click()`);
  await waitFor(async () => (await contentUrl(app) || "").endsWith("/artifact/eins"), "AI-SCHOOL geladen");
  check("nach Klick auf 25 min wird die Startseite geladen");

  await runIn(app, "/artifact/eins", `new Promise(r => { if (document.readyState === 'complete') r(); else onload = r; })`);
  await runIn(app, "/artifact/eins", `document.getElementById('bad').click()`);
  await sleep(1200);
  assert.ok((await contentUrl(app)).endsWith("/artifact/eins"));
  const msg = await runIn(app, "bar.html", `document.getElementById('msg').textContent`);
  assert.match(msg, /youtube/); check("Link zu YouTube wird gesperrt und gemeldet");

  await runIn(app, "/artifact/eins", `document.getElementById('popup').click()`);
  await sleep(800);
  assert.strictEqual((await views(app)).filter((v) => v.url.startsWith("http")).length, 1);
  check("Popup-Fenster wird nicht geöffnet");

  await runIn(app, "/artifact/eins", `document.getElementById('good').click()`);
  await waitFor(async () => (await contentUrl(app) || "").endsWith("/artifact/zwei"), "Seite 2");
  check("erlaubter Link funktioniert");

  await app.evaluate(({ BaseWindow }) => BaseWindow.getAllWindows()[0].close());
  await sleep(600);
  assert.ok(await runIn(app, "bar.html", `document.getElementById('exit').open`));
  check("Fenster schließen wird während der Fokuszeit abgefangen");
  const barHeight = () => app.evaluate(({ BaseWindow }) => BaseWindow.getAllWindows()[0].contentView.children[1].getBounds().height);
  await sleep(300);
  assert.ok((await barHeight()) > 56); check("Dialog bekommt das ganze Fenster");
  assert.strictEqual(await runIn(app, "bar.html", `getComputedStyle(document.getElementById('start')).display`), "none");
  check("Startbildschirm ist während der Fokuszeit versteckt");
  await runIn(app, "bar.html", `document.getElementById('stay').click()`);
  await sleep(300);
  assert.strictEqual(await barHeight(), 56); check("'Weiterlernen' macht die Leiste wieder klein");
  await app.evaluate(({ BaseWindow }) => BaseWindow.getAllWindows()[0].close());
  await sleep(500);

  await runIn(app, "bar.html", `document.getElementById('phraseInput').value = 'falsch'; document.getElementById('abort').click()`);
  await sleep(500);
  assert.strictEqual(await runIn(app, "bar.html", `document.getElementById('wrong').hidden`), false);
  check("falscher Satz beendet nicht");

  const closed = new Promise((r) => app.once("close", r));
  await runIn(app, "bar.html", `document.getElementById('phraseInput').value = 'Ich breche ab'; document.getElementById('abort').click()`);
  await closed; check("richtiger Satz beendet die App (Notausgang)");

  /* --- Lauf 2: Fokuszeit läuft ab (3 Sekunden) --- */
  app = await launch();
  await waitFor(async () => (await views(app)).some((v) => v.url.endsWith("bar.html")), "Leiste geladen");
  await sleep(500);
  const stats = await runIn(app, "bar.html", `document.getElementById('stats').textContent`);
  assert.match(stats, /1 abgebrochen/); check("Statistik zählt den Abbruch");
  await runIn(app, "bar.html", `document.querySelector('#durations button').click()`);
  await sleep(4000);
  assert.match(await runIn(app, "bar.html", `document.getElementById('time').textContent`), /Geschafft/);
  check("nach Ablauf zeigt die Leiste 'Geschafft'");
  const closed2 = new Promise((r) => app.once("close", r));
  await runIn(app, "bar.html", `document.getElementById('quit').click()`);
  await closed2; check("nach Ablauf lässt sich normal beenden");

  server.close();
  console.log(`\n${passed} Prüfungen bestanden`);
})().catch((e) => { console.error("FEHLER:", e); process.exit(1); });
