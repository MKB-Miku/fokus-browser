// Unit-Tests für die Erlaubt-Liste. Start: npm test
const test = require("node:test");
const assert = require("node:assert");
const { isAllowed } = require("../src/rules");
const cfg = require("../config.json");

const ok = (url) => assert.strictEqual(isAllowed(url, cfg.allowed), true, url);
const no = (url) => assert.strictEqual(isAllowed(url, cfg.allowed), false, url);

test("die AI-SCHOOL selbst ist erlaubt", () => {
  ok(cfg.startUrl);
  ok("https://claude.ai/artifact/8aQHbf6dKe1gySr8423pN6?x=1#top");
  ok("https://claude.ai/login?returnTo=/artifact/abc");
});

test("Ablenkungen sind gesperrt", () => {
  no("https://www.youtube.com/");
  no("https://claude.ai/new");          // normaler Claude-Chat ist auch Ablenkung
  no("https://claude.ai/");
  no("https://claude.ai/loginfalle");   // Präfix-Trick
});

test("Tricks mit der Adresse fallen auf", () => {
  no("http://claude.ai/artifact/abc");          // unverschlüsselt
  no("https://claude.ai.boese.de/artifact/x");  // fremde Domain mit ähnlichem Anfang
  no("https://claude.ai@boese.de/artifact/x");  // "Benutzername" vor dem @
  no("https://boese.de/https://claude.ai/artifact/x");
  no("javascript:alert(1)");
  no("kein url");
});

test("Wildcard *.domain", () => {
  const rules = [{ host: "*.example.com" }];
  assert.ok(isAllowed("https://example.com/", rules));
  assert.ok(isAllowed("https://a.b.example.com/x", rules));
  assert.ok(!isAllowed("https://badexample.com/", rules));
});
