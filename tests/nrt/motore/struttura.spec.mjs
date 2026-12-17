// NRT di struttura: ciò che il prodotto offriva nella baseline deve esistere ancora dopo l'aggiornamento.
// Non richiede l'applicazione avviata: legge i file tracciati da git.
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { CARTELLA, REPO, AGGIORNA } from "./comune.mjs";
import { estrai } from "./estrai.mjs";

const FILE = path.join(CARTELLA, "baseline/struttura.json");
const ora = estrai(REPO);
if (AGGIORNA) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  // aggiornamento parziale (--solo): la struttura registrata si estende con le voci nuove ma non perde le vecchie,
  // così una prova mirata non cancella dalla baseline ciò che nel frattempo è sparito dal codice
  const prima = process.env.NRT_SOLO && fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : null;
  // la chiave di una voce è il suo indirizzo (metodo + percorso), non il file: una pagina spostata di cartella
  // resta la stessa pagina e la voce nuova sostituisce la vecchia invece di duplicarla
  const chiave = (x) => (x && typeof x === "object" && "percorso" in x ? `${x.metodo || ""} ${x.percorso}` : JSON.stringify(x));
  const unione = (a, b) => [...new Map([...a, ...b].map((x) => [chiave(x), x])).values()];
  const scritta = prima ? Object.fromEntries(Object.entries(ora).map(([k, v]) =>
    [k, Array.isArray(v) && Array.isArray(prima[k]) ? unione(prima[k], v) : v])) : ora;
  fs.writeFileSync(FILE, JSON.stringify(scritta, null, 1) + "\n");
}
const base = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : null;

test.describe("struttura", () => {
  test("baseline di struttura presente", () => {
    expect(base, "Manca baseline/struttura.json: node tests/nrt/motore/esegui.mjs --statico --aggiorna-baseline").toBeTruthy();
  });
  if (!base) return;

  const chiave = (e) => `${e.metodo} ${e.percorso}`;
  // Confronti robusti agli spostamenti di cartella previsti dalla struttura comune del framework:
  // - componenti: percorso da «components/» in poi (components/x.tsx = src/components/x.tsx = frontend/src/components/x.tsx);
  // - file di avvio: nome del file (Dockerfile alla radice = frontend/Dockerfile);
  // - route handler: se ora c'è il BFF catch-all (/api/[...path]) conta l'endpoint del backend con stesso metodo e percorso.
  const daComponents = (c) => c.slice(c.lastIndexOf("components/"));
  const parametri = (p) => p.replace(/\[(?:\.\.\.)?\w+\]|\{\w+(?::\w+)?\}|<(?:\w+:)?\w+>/g, "{}").replace(/\/$/, "");
  const bff = ora.route_handler.some((r) => /^\/api\/\[\.\.\.\w+\]$/.test(r.percorso));
  const backend = new Set(ora.endpoint_backend.map((e) => `${e.metodo} ${parametri(e.percorso)}`));
  for (const p of base.pagine) {
    test(`pagina ${p.percorso} esiste ancora`, () => {
      expect(ora.pagine.map((x) => x.percorso), `pagina sparita (era ${p.file})`).toContain(p.percorso);
    });
  }
  for (const r of base.route_handler) {
    test(`route handler ${chiave(r)} esiste ancora`, () => {
      if (!ora.route_handler.map(chiave).includes(chiave(r)) && bff && backend.has(`${r.metodo} ${parametri(r.percorso)}`)) {
        test.info().annotations.push({ type: "nota", description: "servito dal backend attraverso il BFF /api/[...path]" });
        return;
      }
      expect(ora.route_handler.map(chiave), `route sparita (era ${r.file})`).toContain(chiave(r));
    });
  }
  const titoli = new Set();
  for (const e of base.endpoint_backend) {
    const titolo = `endpoint ${chiave(e)} esiste ancora (${e.file})`;
    if (titoli.has(titolo)) continue;
    titoli.add(titolo);
    test(titolo, () => {
      expect(ora.endpoint_backend.map(chiave), `endpoint sparito (era ${e.file}:${e.funzione})`).toContain(chiave(e));
    });
  }
  for (const t of base.tabelle) {
    test(`tabella ${t} esiste ancora`, () => {
      expect(ora.tabelle, "tabella sparita dallo schema").toContain(t);
    });
  }
  for (const a of base.avviatori) {
    test(`file di avvio ${a} esiste ancora`, () => {
      expect(ora.avviatori.map((x) => path.basename(x))).toContain(path.basename(a));
    });
  }
  test("componenti dell'interfaccia", () => {
    const presenti = new Set(ora.componenti.map(daComponents));
    const spariti = base.componenti.filter((c) => !presenti.has(daComponents(c)));
    expect(spariti, "componenti rimossi o rinominati: verifica che la funzione sia ancora presente").toEqual([]);
  });
  test("variabili d'ambiente lette dal codice", () => {
    const sparite = base.variabili_ambiente.filter((v) => !ora.variabili_ambiente.includes(v));
    if (sparite.length) test.info().annotations.push({ type: "nota", description: `variabili non più lette: ${sparite.join(", ")} (aggiorna .env.example)` });
    const nuove = ora.variabili_ambiente.filter((v) => !base.variabili_ambiente.includes(v));
    if (nuove.length) test.info().annotations.push({ type: "nota", description: `nuove variabili: ${nuove.join(", ")}` });
  });
});
