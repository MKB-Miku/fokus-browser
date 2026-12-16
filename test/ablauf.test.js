// Unit-Tests für den Ablauf (Projektordner lesen). Start: npm test
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parsePlan, parseDevlog, readAblauf } = require("../src/ablauf");

test("Plan: Checkboxen werden erkannt, normale Zeilen ignoriert", () => {
  const steps = parsePlan("# Plan\n- [x] Import-Test\n  * [ ] Blocking\n- kein Schritt\n+ [X] Ordner\r\n");
  assert.deepStrictEqual(steps, [
    { done: true, text: "Import-Test" },
    { done: false, text: "Blocking" },
    { done: true, text: "Ordner" },
  ]);
});

test("Devlog: neueste Einträge zuerst, mit Vorschau", () => {
  const md = "# Devlog\n## 2026-12-14 Start\nOrdner angelegt.\n## 2026-12-16 Import\n\nRig klappt.\n## 2026-12-15 Refs\nSchwert-Refs.";
  const e = parseDevlog(md, 2);
  assert.deepStrictEqual(e, [
    { title: "2026-12-16 Import", preview: "Rig klappt." },
    { title: "2026-12-15 Refs", preview: "Schwert-Refs." },
  ]);
});

test("Devlog ohne Datum: letzte Einträge im Text zuerst", () => {
  assert.deepStrictEqual(parseDevlog("## A\n## B\n").map((x) => x.title), ["B", "A"]);
});

test("readAblauf: ohne Ordner, fehlender Ordner, echter Ordner", () => {
  assert.deepStrictEqual(readAblauf(""), { configured: false });
  assert.strictEqual(readAblauf("/gibt/es/nicht").missing, true);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ablauf-"));
  fs.writeFileSync(path.join(dir, "Plan.md"), "- [x] Eins\n- [ ] Zwei");
  fs.mkdirSync(path.join(dir, "06 Aufnahmen"));
  fs.writeFileSync(path.join(dir, "06 Aufnahmen", "test1.mp4"), "");
  fs.writeFileSync(path.join(dir, "06 Aufnahmen", "notiz.txt"), "");
  const a = readAblauf(dir);
  assert.strictEqual(a.steps.length, 2);
  assert.strictEqual(a.devlog, null); // keine Devlog.md → null, nicht leer
  assert.deepStrictEqual(a.media.map((m) => m.name), ["test1.mp4"]);
});
