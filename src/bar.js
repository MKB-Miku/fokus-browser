// Logik der Leiste. Sie läuft in einer abgeschotteten Webseite und kennt nur window.fokus aus preload.js.
const $ = (id) => document.getElementById(id);
let state = null;
let msgTimer = null;

function fmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function showMsg(text) {
  $("msg").textContent = text;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => ($("msg").textContent = ""), 6000);
}

// Hilfsfunktion: Liste mit Textzeilen füllen. textContent statt innerHTML, damit nichts aus deinen
// Notizen als HTML ausgeführt wird.
function fillList(ul, items, make) {
  ul.replaceChildren(...items.map((it) => {
    const li = document.createElement("li");
    make(li, it);
    return li;
  }));
}

function renderAblauf(a) {
  const info = $("ablaufInfo");
  const lists = [$("steps"), $("devlog"), $("media")];
  lists.forEach((ul) => ul.replaceChildren());
  $("progress").hidden = $("devlogHead").hidden = $("mediaHead").hidden = true;

  if (!a.configured) return (info.textContent = "Noch kein Projektordner eingestellt (config.json → projectDir).");
  if (a.missing) return (info.textContent = `Projektordner nicht gefunden: ${a.dir}`);

  if (a.steps === null) info.textContent = "Keine Plan.md im Projektordner.";
  else if (!a.steps.length) info.textContent = "Plan.md hat noch keine Checkboxen (- [ ] Schritt).";
  else {
    const done = a.steps.filter((x) => x.done).length;
    info.textContent = `${done} von ${a.steps.length} Schritten erledigt`;
    $("progress").hidden = false;
    $("progressFill").style.width = `${Math.round((done / a.steps.length) * 100)}%`;
    fillList($("steps"), a.steps, (li, x) => {
      li.textContent = (x.done ? "✓ " : "○ ") + x.text;
      if (x.done) li.className = "done";
    });
  }
  if (a.devlog && a.devlog.length) {
    $("devlogHead").hidden = false;
    fillList($("devlog"), a.devlog, (li, e) => {
      const b = document.createElement("strong");
      b.textContent = e.title;
      li.append(b, e.preview ? ` – ${e.preview}` : "");
    });
  }
  if (a.media.length) {
    $("mediaHead").hidden = false;
    fillList($("media"), a.media, (li, m) => {
      li.textContent = `${m.name} (${new Date(m.mtime).toLocaleDateString("de-DE")})`;
    });
  }
}

function render() {
  const s = state;
  $("start").hidden = !(s.phase === "start" && !s.setup);
  $("bar").hidden = !$("start").hidden;
  const t = $("time");
  if (s.setup) t.textContent = "Einrichtung: hier anmelden, dann schließen";
  else if (s.phase === "focus") t.textContent = "noch " + fmt(s.endsAt - Date.now());
  else if (s.phase === "done") { t.textContent = "Geschafft! Du kannst beenden."; t.classList.add("done"); }
}

window.fokus.onState((s) => {
  const first = !state;
  state = s;
  if (first) {
    // Dauer-Knöpfe einmal aufbauen
    for (const m of s.durations) {
      const b = document.createElement("button");
      b.textContent = `${m} min`;
      b.onclick = () => window.fokus.start(m);
      $("durations").append(b);
    }
    $("phrase").textContent = s.phrase;
  }
  const st = s.stats;
  $("stats").textContent = `Bisher: ${st.done} Fokuszeiten geschafft (${st.minutes} min), ${st.aborted} abgebrochen.`;
  if (s.ablauf) renderAblauf(s.ablauf);
  if (s.blocked) showMsg(`Gesperrt: ${s.blocked}`);
  if (s.exitBlocked && !$("exit").open) {
    $("wrong").hidden = true;
    $("phraseInput").value = "";
    window.fokus.overlay(true); // die Leiste ist nur 56 px hoch – für den Dialog braucht sie das ganze Fenster
    $("exit").showModal();
  }
  if (s.wrongPhrase) $("wrong").hidden = false;
  if (s.phase === "done" && $("exit").open) $("exit").close();
  render();
});

setInterval(() => state && render(), 1000);

$("quit").onclick = () => window.fokus.quit();
$("refresh").onclick = () => window.fokus.refresh();
$("quitStart").onclick = () => window.fokus.quit();
$("home").onclick = () => window.fokus.home();
$("exit").addEventListener("close", () => window.fokus.overlay(false));
$("stay").onclick = () => $("exit").close();
$("abort").onclick = () => window.fokus.emergency($("phraseInput").value);
// Einfügen ist gesperrt: Erst das Abtippen macht den Abbruch zu einer bewussten Entscheidung.
$("phraseInput").addEventListener("paste", (e) => e.preventDefault());
