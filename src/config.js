// Lädt config.json. Mit der Umgebungsvariable FOKUS_CONFIG kann man eine andere Datei angeben (z. B. für Tests).
const fs = require("node:fs");
const path = require("node:path");

function loadConfig() {
  const file = process.env.FOKUS_CONFIG || path.join(__dirname, "..", "config.json");
  const cfg = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!cfg.startUrl || !Array.isArray(cfg.allowed)) throw new Error("config.json braucht startUrl und allowed");
  cfg.durations = cfg.durations || [25, 45, 60, 90];
  cfg.emergencyPhrase = cfg.emergencyPhrase || "Ich breche meine Fokuszeit bewusst ab";
  cfg.projectDir = cfg.projectDir || ""; // optional: Projektordner für den Ablauf
  return cfg;
}

module.exports = { loadConfig };
