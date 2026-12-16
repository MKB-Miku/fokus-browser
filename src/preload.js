// Preload: läuft vor bar.html und baut eine kleine, kontrollierte Brücke zum Hauptprozess.
// Die Seite bekommt NUR diese sieben Funktionen – nicht das ganze ipcRenderer (das wäre zu mächtig).
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("fokus", {
  start: (minutes) => ipcRenderer.send("start", minutes),
  home: () => ipcRenderer.send("home"),
  quit: () => ipcRenderer.send("quit"),
  refresh: () => ipcRenderer.send("refresh"), // Ablauf aus dem Projektordner neu einlesen
  emergency: (text) => ipcRenderer.send("emergency", text),
  overlay: (on) => ipcRenderer.send("overlay", on), // Leiste kurz aufs ganze Fenster vergrößern (für den Dialog)
  onState: (fn) => ipcRenderer.on("state", (_e, s) => fn(s)),
});
