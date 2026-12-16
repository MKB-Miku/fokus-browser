# AI-SCHOOL Fokus-Browser

Ein kleiner, abgesperrter Browser: Er öffnet **nur** deine AI-SCHOOL, im Vollbild, mit Timer.
Bis die Fokuszeit um ist, kannst du nicht zu YouTube, Instagram oder dem normalen Claude-Chat wechseln,
und das Fenster lässt sich nicht einfach schließen.

## Einmalig einrichten

Du brauchst **Node.js** (LTS-Version von nodejs.org). Dann im Terminal in diesem Ordner:

```
npm install        # lädt Electron (ca. 100 MB, einmalig)
npm run setup      # normales Fenster ohne Sperren: bei claude.ai anmelden, dann Fenster schließen
```

Die Anmeldung wird gespeichert. Danach startest du immer so:

```
npm start
```

Tipp zur Anmeldung: Am zuverlässigsten ist die Anmeldung per **E-Mail-Code**. „Mit Google anmelden“
kann in selbst gebauten Browsern von Google blockiert werden („Browser nicht sicher“).

## So funktioniert's

1. Startbildschirm: Du wählst 25, 45, 60 oder 90 Minuten.
2. Die AI-SCHOOL öffnet sich im Vollbild, oben eine Leiste mit Restzeit.
3. Jeder Link zu einer nicht erlaubten Seite wird gestoppt („Gesperrt: …“). Popups öffnen sich nicht.
4. Schließen (X, Alt+F4, Cmd+Q, „Beenden“) wird abgefangen. Notausgang: einen Satz abtippen (Einfügen gesperrt).
5. Ist die Zeit um, steht oben „Geschafft!“ und du kannst normal beenden.
6. Auf dem Startbildschirm siehst du, wie viele Fokuszeiten du geschafft oder abgebrochen hast.

## Aufbau (was macht welche Datei?)

| Datei | Aufgabe |
|---|---|
| `src/main.js` | Hauptprozess: Fenster, Kiosk-Modus, Timer, „Türsteher“ für jede Navigation, Schließen abfangen |
| `src/ablauf.js` | Liest Plan.md, Devlog.md und Aufnahmen aus dem Projektordner (nur lesen) |
| `src/rules.js` | Reine Logik: Ist diese Adresse erlaubt? (Erlaubt-Liste) |
| `src/config.js` | Liest `config.json` |
| `src/preload.js` | Sichere Brücke zwischen Leiste und Hauptprozess (nur 6 Funktionen) |
| `src/bar.html/.css/.js` | Startbildschirm, Leiste oben, Notausgang-Dialog |
| `config.json` | Startadresse, erlaubte Seiten, Zeiten, Notausgang-Satz |
| `test/` | 8 Unit-Tests (Regeln und Ablauf), 14 Prüfungen mit dem echten Programm |

## Einstellungen (`config.json`)

```json
{
  "startUrl": "https://claude.ai/artifact/8aQHbf6dKe1gySr8423pN6",
  "allowed": [
    { "host": "claude.ai", "paths": ["/artifact/", "/login", "/magic-link"] }
  ],
  "durations": [25, 45, 60, 90],
  "emergencyPhrase": "Ich breche meine Fokuszeit bewusst ab"
}
```

- `host`: genaue Domain, oder `*.domain.de` für die Domain mit allen Subdomains.
- `paths` (optional): nur diese Bereiche. `/login` erlaubt `/login` und `/login/...`, aber nicht `/loginxyz`.
- Willst du z. B. Wikipedia zum Nachschlagen erlauben: `{ "host": "de.wikipedia.org" }` hinzufügen.

## Ablauf: dein Projektstand auf dem Startbildschirm

Trägst du in `config.json` einen Projektordner ein, zeigt der Startbildschirm, wo du gerade stehst:

```json
"projectDir": "C:/Users/DEINNAME/Obsidian/Mikora Motion"
```

Gelesen wird (alles optional, die App ändert nichts im Ordner):

| Datei im Projektordner | Was angezeigt wird |
|---|---|
| `Plan.md` | Checkboxen `- [x] erledigt` / `- [ ] offen` als Fortschrittsbalken und Liste |
| `Devlog.md` | die 3 neuesten Einträge mit `## 2026-12-16 Titel` und der ersten Zeile darunter |
| `06 Aufnahmen/` | die 3 neuesten Videos oder Bilder (nur Name und Datum) |

Mit „Aktualisieren“ liest die App den Ordner neu ein, zum Beispiel nachdem du in Obsidian etwas abgehakt hast.
Unter Windows im Pfad `/` statt `\` verwenden (oder `\\`), sonst ist die JSON-Datei ungültig.

## Ehrliche Grenzen

- **Andere Programme kann diese App nicht sperren.** Alt+Tab, die Windows-Taste, Strg+Alt+Entf und der
  Task-Manager funktionieren weiter. Das kann keine normale App verhindern, nur das Betriebssystem:
  - Windows: „Zugewiesener Zugriff“ (Kiosk-Konto) oder Fokus-Apps wie Cold Turkey
  - macOS: Bildschirmzeit → App-Limits / Nur erlaubte Websites
- Gesperrt wird **Navigation** (Seite wechseln, Popups). Was die AI-SCHOOL-Seite selbst an Inhalten
  nachlädt, wird nicht gefiltert, sonst würde claude.ai nicht funktionieren.
- Wenn deine Anmeldung abläuft und die Anmeldeseite einen nicht erlaubten Weg nimmt: `npm run setup`.
- Mit einem echten claude.ai-Konto konnte ich es nicht testen (meine Testumgebung kommt nicht an claude.ai).
  Getestet ist alles mit einer lokalen Testseite.

## Tests

```
npm test            # Regeln (schnell, ohne Fenster)
npm run test:e2e    # startet den echten Fokus-Browser und klickt sich durch
```
