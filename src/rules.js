// Regeln: Welche Adresse darf der Fokus-Browser öffnen?
// Bewusst ohne Electron geschrieben: So lässt sich die Logik mit normalem Node testen.

// "claude.ai" passt nur genau auf claude.ai.
// "*.example.com" passt auf example.com und alle Subdomains (a.example.com, b.a.example.com).
function hostMatches(pattern, host) {
  if (pattern.startsWith("*.")) {
    const base = pattern.slice(2);
    return host === base || host.endsWith("." + base);
  }
  return host === pattern;
}

// "/login" passt auf /login und /login/irgendwas, aber NICHT auf /loginfalle.
// "/artifact/" (mit Schrägstrich am Ende) passt auf alles darunter.
function pathMatches(prefix, pathname) {
  const bare = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;
  return pathname === bare || pathname.startsWith(bare + "/");
}

// Erlaubt-Liste ("Allowlist"): Alles ist verboten, außer es steht ausdrücklich in der Liste.
// Das ist sicherer als eine Sperrliste, weil man nie alle Ablenkungs-Seiten aufzählen könnte.
function isAllowed(rawUrl, rules) {
  let url;
  try {
    url = new URL(rawUrl); // Der URL-Parser zerlegt die Adresse sauber (Tricks wie https://claude.ai@boese.de fallen so auf).
  } catch {
    return false;
  }
  return rules.some((rule) => {
    const protocol = rule.protocol || "https:"; // Standard: nur verschlüsselte Verbindungen
    if (url.protocol !== protocol) return false;
    if (!hostMatches(rule.host, url.hostname)) return false;
    if (rule.port && url.port !== String(rule.port)) return false;
    if (!rule.paths) return true; // keine Pfadliste = ganze Domain erlaubt
    return rule.paths.some((p) => pathMatches(p, url.pathname));
  });
}

module.exports = { isAllowed, hostMatches, pathMatches };
