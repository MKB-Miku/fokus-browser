// Fokus-Browser für AI-SCHOOL – Hauptprozess (Main Process)
//
// Electron hat zwei Arten von Prozessen:
//  - den Hauptprozess (diese Datei): Node.js, steuert Fenster, darf alles
//  - Renderer-Prozesse: je eine Webseite (unsere Leiste bar.html und die AI-SCHOOL), wie Tabs im Browser
// Die Webseiten dürfen aus Sicherheitsgründen NICHT direkt auf Node zugreifen.
// Sie reden nur über IPC ("Inter-Process Communication", Nachrichten) mit dem Hauptprozess.

const { app, BaseWindow, WebContentsView, ipcMain, Menu } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { loadConfig } = require("./config");
const { isAllowed } = require("./rules");
const { readAblauf } = require("./ablauf");

const SETUP = process.argv.includes("--setup"); // Einrichtungsmodus: normales Fenster, keine Sperren (zum Anmelden)
const BAR_HEIGHT = 56;
const config = loadConfig();

let win, bar, content;
let phase = "start"; // start = Dauer wählen, focus = Fokuszeit läuft, done = geschafft
let endsAt = null;
let timer = null;
let allowClose = false;
let overlay = false; // true = Leiste liegt gerade über allem (Notausgang-Dialog)

/* ---------- kleine Statistik (liegt im Benutzerordner der App) ---------- */
const statsFile = () => path.join(app.getPath("userData"), "stats.json");
function readStats() {
  try { return JSON.parse(fs.readFileSync(statsFile(), "utf8")); }
  catch { return { done: 0, aborted: 0, minutes: 0 }; }
}
function addStat(key, minutes = 0) {
  const s = readStats();
  s[key] += 1;
  s.minutes += minutes;
  fs.writeFileSync(statsFile(), JSON.stringify(s, null, 2));
}

/* ---------- Layout: Leiste oben, AI-SCHOOL darunter ---------- */
function layout() {
  const { width, height } = win.getContentBounds();
  if ((phase === "start" && !SETUP) || overlay) {
    // Startbildschirm oder Notausgang-Dialog: Die Leiste füllt das ganze Fenster.
    // Vor dem Start ist die AI-SCHOOL noch versteckt.
    bar.setBounds({ x: 0, y: 0, width, height });
    content.setVisible(phase !== "start");
  } else {
    bar.setBounds({ x: 0, y: 0, width, height: BAR_HEIGHT });
    content.setBounds({ x: 0, y: BAR_HEIGHT, width, height: height - BAR_HEIGHT });
    content.setVisible(true);
  }
}

function sendState(extra = {}) {
  bar.webContents.send("state", {
    phase, endsAt, setup: SETUP,
    durations: config.durations,
    phrase: config.emergencyPhrase,
    stats: readStats(),
    ablauf: readAblauf(config.projectDir), // dein Projektstand aus dem Projektordner (nur lesen)
    ...extra,
  });
}

/* ---------- Der Türsteher: jede Navigation wird geprüft ---------- */
function guard(wc) {
  const allowed = (url) => SETUP || isAllowed(url, config.allowed);
  const block = (event, url) => {
    if (allowed(url)) return;
    event.preventDefault(); // Navigation abbrechen, bevor sie passiert
    let host = url;
    try { host = new URL(url).hostname || url; } catch {}
    sendState({ blocked: host });
  };
  wc.on("will-navigate", block);   // Klick auf Link, location.href = ...
  wc.on("will-redirect", block);   // Server leitet weiter (z. B. zur Anmeldung)
  // Neue Fenster / target="_blank": nie ein zweites Fenster öffnen.
  // Erlaubte Adressen laden wir stattdessen im selben Bereich.
  wc.setWindowOpenHandler(({ url }) => {
    if (allowed(url)) wc.loadURL(url);
    else sendState({ blocked: url });
    return { action: "deny" };
  });
}

/* ---------- Fokuszeit ---------- */
function startFocus(minutes) {
  if (phase === "focus" || !config.durations.includes(minutes)) return; // nur Werte aus der Konfiguration annehmen
  phase = "focus";
  endsAt = Date.now() + minutes * 60_000;
  clearTimeout(timer);
  timer = setTimeout(() => {
    phase = "done";
    addStat("done", minutes);
    sendState();
  }, minutes * 60_000);
  layout();
  if (!content.webContents.getURL()) content.webContents.loadURL(config.startUrl);
  sendState();
}

function tryQuit() {
  if (phase === "focus") return sendState({ exitBlocked: true });
  allowClose = true;
  app.quit();
}

/* ---------- Programmstart ---------- */
function createWindow() {
  Menu.setApplicationMenu(null); // kein Menü = keine versteckten Tastenkürzel (z. B. Entwicklertools)

  win = new BaseWindow({
    width: 1280, height: 800,
    kiosk: !SETUP,          // Kiosk-Modus: Vollbild, keine Fensterleiste, Esc/F11 verlassen ihn nicht
    backgroundColor: "#111111",
    title: SETUP ? "AI-SCHOOL Fokus-Browser (Einrichtung)" : "AI-SCHOOL Fokus-Browser",
  });

  // Gemeinsame, sichere Grundeinstellungen für beide Webseiten
  const secure = {
    contextIsolation: true, // Webseite und Preload-Skript haben getrennte JavaScript-Welten
    nodeIntegration: false, // Webseite bekommt keinen Zugriff auf Node.js
    sandbox: true,
    devTools: SETUP,        // Entwicklertools nur im Einrichtungsmodus
  };

  bar = new WebContentsView({ webPreferences: { ...secure, preload: path.join(__dirname, "preload.js") } });
  // "persist:" = Anmeldung (Cookies) wird gespeichert und bleibt nach dem Neustart erhalten.
  content = new WebContentsView({ webPreferences: { ...secure, partition: "persist:aischool" } });

  win.contentView.addChildView(content);
  win.contentView.addChildView(bar);
  guard(content.webContents);
  guard(bar.webContents); // auch unsere eigene Leiste darf nirgendwohin navigieren

  bar.webContents.loadFile(path.join(__dirname, "bar.html"));
  bar.webContents.on("did-finish-load", () => sendState());
  if (SETUP) content.webContents.loadURL(config.startUrl);

  layout();
  win.on("resize", layout);

  // Alt+F4, Cmd+Q, Klick aufs X: Während der Fokuszeit wird das Schließen abgefangen.
  win.on("close", (e) => {
    if (!allowClose && phase === "focus" && !SETUP) {
      e.preventDefault();
      sendState({ exitBlocked: true });
    }
  });
  win.on("closed", () => app.quit());

  if (!SETUP && !isAllowed(config.startUrl, config.allowed)) {
    console.warn("Achtung: startUrl ist laut config.json selbst nicht erlaubt.");
  }
}

/* ---------- Nachrichten von der Leiste ---------- */
ipcMain.on("start", (_e, minutes) => startFocus(Number(minutes)));
ipcMain.on("home", () => content.webContents.loadURL(config.startUrl));
ipcMain.on("overlay", (_e, on) => { overlay = Boolean(on); layout(); });
ipcMain.on("quit", () => tryQuit());
ipcMain.on("refresh", () => sendState()); // Ablauf neu einlesen
ipcMain.on("emergency", (_e, text) => {
  // Notausgang: absichtlich etwas Aufwand (Satz abtippen), damit Abbrechen eine bewusste Entscheidung ist.
  if (phase !== "focus" || String(text).trim() !== config.emergencyPhrase) return sendState({ wrongPhrase: true });
  addStat("aborted");
  allowClose = true;
  app.quit();
});

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
