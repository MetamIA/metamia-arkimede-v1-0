#!/usr/bin/env node
// MetamIA Framework — avvio delle NRT di un prodotto.
//
//   node tests/nrt/motore/esegui.mjs                      tutte le NRT (statiche + applicazione avviata)
//   node tests/nrt/motore/esegui.mjs --statico            solo struttura e sicurezza statica (senza avviare l'app)
//   node tests/nrt/motore/esegui.mjs --aggiorna-baseline  registra la baseline sulla versione buona
//   opzioni: --url http://localhost:3000  --backend http://localhost:8000  --solo <testo nel titolo>
//
// Prodotti con login (piano.accesso): prima delle prove sull'applicazione entra con NRT_EMAIL e NRT_PASSWORD
// tramite il BFF, salva i cookie della sessione per il browser (NRT_STATO) e passa il token alle sole chiamate
// dirette al backend (NRT_TOKEN, comune.mjs). Le prove di sicurezza usano invece contesti senza sessione.
import path from "node:path";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cartella = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = process.argv.slice(2);
const val = (k) => { const i = arg.indexOf(k); return i >= 0 ? arg[i + 1] : undefined; };
const env = { ...process.env };
if (val("--url")) env.NRT_URL = val("--url");
if (val("--backend")) env.NRT_BACKEND = val("--backend");
if (val("--solo")) env.NRT_SOLO = val("--solo");
const aggiorna = arg.includes("--aggiorna-baseline");
const progetti = arg.includes("--statico") ? ["statico"] : ["statico", "applicazione", "raffica"];
if (!fs.existsSync(path.join(cartella, "node_modules/@playwright/test"))) {
  console.error("Installa una volta le dipendenze: cd tests/nrt && npm ci (o npm install) && npx playwright install chromium");
  process.exit(2);
}
const cli = path.join(cartella, "node_modules/@playwright/test/cli.js");

const piano = JSON.parse(fs.readFileSync(path.join(cartella, "piano.json"), "utf8"));
if (piano.accesso && progetti.includes("applicazione")) {
  const { NRT_EMAIL: email, NRT_PASSWORD: password } = env;
  if (!email || !password) {
    console.error("Il prodotto richiede l'accesso (piano.accesso): imposta NRT_EMAIL e NRT_PASSWORD con un utente di prova.");
    process.exit(2);
  }
  const app = (env.NRT_URL || piano.url).replace(/\/$/, "");
  const r = await fetch(app + piano.accesso.api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) })
    .catch((e) => ({ ok: false, status: String(e) }));
  if (!r.ok) {
    console.error(`Accesso NRT non riuscito (${app}${piano.accesso.api}): ${r.status}`);
    process.exit(2);
  }
  const host = new URL(app).hostname;
  const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).filter((c) => c.includes("=") && !c.endsWith("="))
    .map((c) => { const i = c.indexOf("="); return { name: c.slice(0, i), value: c.slice(i + 1) }; });
  const stato = path.join(cartella, "esiti", ".stato-accesso.json");
  fs.mkdirSync(path.dirname(stato), { recursive: true });
  fs.writeFileSync(stato, JSON.stringify({ cookies: cookie.map((c) => ({ ...c, domain: host, path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" })), origins: [] }), { mode: 0o600 });
  env.NRT_STATO = stato;
  env.NRT_TOKEN = cookie.find((c) => c.name === (piano.accesso.cookie_token || "mm_sessione"))?.value || "";
  console.log(`Accesso NRT come ${email}`);
}
let stato = 0;
// in aggiornamento i progetti girano in sequenza: le prove dell'applicazione leggono la struttura appena registrata
for (const gruppo of aggiorna ? progetti.map((p) => [p]) : [progetti]) {
  const r = spawnSync(process.execPath, [cli, "test", "-c", path.join(cartella, "playwright.config.mjs"),
    ...gruppo.flatMap((p) => ["--project", p]), ...(aggiorna ? ["--update-snapshots", "--no-deps"] : []), ...(val("--solo") ? ["-g", val("--solo")] : [])],
  { cwd: cartella, stdio: "inherit", env: { ...env, ...(aggiorna ? { NRT_AGGIORNA: "1" } : {}) } });
  stato ||= r.status ?? 1;
}
process.exit(stato);
