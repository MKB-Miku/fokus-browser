// Ablauf: liest deinen Projektordner (z. B. in deinem Obsidian-Vault) und fasst zusammen, wo du stehst.
// Reine Lese-Logik: Diese Datei ändert nie etwas in deinem Projekt.
//
// Erwartet im Projektordner (alles optional):
//   Plan.md          Schritte als Checkboxen:  "- [x] Erledigt"  /  "- [ ] Offen"
//   Devlog.md        Einträge mit Überschrift: "## 2026-12-16 Import-Test"  (neueste unten oder oben, egal)
//   06 Aufnahmen/    Videos und Bilder zur Abnahme
const fs = require("node:fs");
const path = require("node:path");

const MEDIA = /\.(mp4|mov|webm|mkv|png|jpe?g|gif)$/i;

// "- [x] Text" → { done: true, text: "Text" }. Auch "*" und "+" als Aufzählungszeichen.
function parsePlan(md) {
  const steps = [];
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^\s*[-*+]\s+\[( |x|X)\]\s+(.+?)\s*$/);
    if (m) steps.push({ done: m[1] !== " ", text: m[2] });
  }
  return steps;
}

// Jede "## Überschrift" ist ein Eintrag; dazu die erste Textzeile darunter als Vorschau.
// Sortiert nach Datum am Anfang der Überschrift (neueste zuerst), sonst nach Reihenfolge im Text.
function parseDevlog(md, max = 3) {
  const entries = [];
  let cur = null;
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) { cur = { title: h[1], preview: "" }; entries.push(cur); continue; }
    if (cur && !cur.preview && line.trim() && !line.startsWith("#")) cur.preview = line.trim();
  }
  const date = (e) => (e.title.match(/^\d{4}-\d{2}-\d{2}/) || [""])[0];
  const dated = entries.every((e) => date(e));
  const sorted = dated ? entries.sort((a, b) => date(b).localeCompare(date(a))) : entries.reverse();
  return sorted.slice(0, max);
}

const read = (file) => { try { return fs.readFileSync(file, "utf8"); } catch { return null; } };

function readAblauf(dir) {
  if (!dir) return { configured: false };
  if (!fs.existsSync(dir)) return { configured: true, missing: true, dir };

  const plan = read(path.join(dir, "Plan.md"));
  const devlog = read(path.join(dir, "Devlog.md"));

  let media = [];
  try {
    const mdir = path.join(dir, "06 Aufnahmen");
    media = fs.readdirSync(mdir)
      .filter((f) => MEDIA.test(f))
      .map((f) => ({ name: f, mtime: fs.statSync(path.join(mdir, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, 3);
  } catch {}

  return {
    configured: true,
    dir,
    steps: plan === null ? null : parsePlan(plan),
    devlog: devlog === null ? null : parseDevlog(devlog),
    media,
  };
}

module.exports = { parsePlan, parseDevlog, readAblauf };
