// MetamIA Framework — estrazione statica della struttura di un prodotto (per le NRT).
//
// Dai file del repository (tracciati o nuovi non ignorati, presenti sul disco) ricava ciò che un aggiornamento tecnologico non deve perdere:
// pagine Next.js, route handler, endpoint del backend (FastAPI e Flask), tabelle del database,
// componenti dell'interfaccia, variabili d'ambiente lette dal codice.
// Deterministico: stesso commit = stessa struttura.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const PAGINA = /(^|\/)app\/(.*\/)?page\.(tsx|jsx|ts|js)$/;
const ROUTE = /(^|\/)app\/(.*\/)?route\.(ts|js)$/;
const ESCLUSI = /(^|\/)(node_modules|tests\/agnostico|tests\/nrt|\.next|__pycache__|\.venv|venv)\//;

function file(radice) {
  // file tracciati + nuovi non ignorati, solo se esistono davvero sul disco: una pagina cancellata e non ancora
  // committata deve risultare sparita (git ls-files da solo la elencherebbe ancora).
  return execFileSync("git", ["-C", radice, "ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8", maxBuffer: 64 << 20 })
    .split("\n").filter((f) => f && !ESCLUSI.test(f) && fs.existsSync(path.join(radice, f))).sort()
    .filter((f, i, a) => a[i - 1] !== f);
}

const leggi = (radice, f) => { try { return fs.readFileSync(path.join(radice, f), "utf8"); } catch { return ""; } };

function rottaNext(f, tipo) {
  const m = f.match(tipo === "pagina" ? PAGINA : ROUTE);
  const dentro = (m[2] || "").replace(/\/$/, "");
  const parti = dentro.split("/").filter((p) => p && !/^\(.*\)$/.test(p) && !p.startsWith("@"));
  return "/" + parti.join("/");
}

function endpointPython(radice, tracciati) {
  const py = tracciati.filter((f) => f.endsWith(".py") && !/(^|\/)tests?\//.test(f) && !/(^|\/)test_[^/]*\.py$/.test(f));
  const prefissoVar = {}; // nome variabile blueprint/router -> prefisso dichiarato alla creazione
  const registrazione = {}; // nome variabile -> prefisso dato alla registrazione
  const testi = Object.fromEntries(py.map((f) => [f, leggi(radice, f)]));
  for (const [f, t] of Object.entries(testi)) {
    for (const m of t.matchAll(/^(\w+)\s*=\s*(?:APIRouter|Blueprint)\(([^)]*)\)/gm)) {
      const p = m[2].match(/(?:url_)?prefix\s*=\s*["']([^"']*)["']/);
      prefissoVar[`${f}:${m[1]}`] = p ? p[1] : "";
    }
    for (const m of t.matchAll(/(?:register_blueprint|include_router)\(\s*(?:\w+\.)?(\w+)(?:\.\w+)?\s*(?:,\s*([^)]*))?\)/g)) {
      const p = (m[2] || "").match(/(?:url_)?prefix\s*=\s*["']([^"']*)["']/);
      if (p) registrazione[m[1]] = p[1];
    }
  }
  const out = [];
  for (const [f, t] of Object.entries(testi)) {
    const righe = t.split("\n");
    righe.forEach((riga, i) => {
      const m = riga.match(/^\s*@(\w+)\.(route|get|post|put|patch|delete|api_route)\(\s*["']([^"']*)["']([^)]*)?/);
      if (!m) return;
      const [, variabile, verbo, percorso, resto = ""] = m;
      const chiave = `${f}:${variabile}`;
      const ammesso = variabile === "app" || chiave in prefissoVar || ["router", "bp", "api"].includes(variabile);
      if (!ammesso) return;
      let metodi = [verbo.toUpperCase()];
      if (verbo === "route" || verbo === "api_route") {
        const mm = (resto + righe.slice(i + 1, i + 3).join(" ")).match(/methods\s*=\s*\[([^\]]*)\]/);
        metodi = mm ? [...mm[1].matchAll(/["'](\w+)["']/g)].map((x) => x[1].toUpperCase()) : ["GET"];
      }
      const pref = (registrazione[variabile] || "") + (prefissoVar[chiave] || "");
      const completo = (pref + percorso).replace(/\/+/g, "/") || "/";
      const funz = (righe.slice(i + 1, i + 6).join("\n").match(/def\s+(\w+)/) || [])[1] || "";
      for (const metodo of metodi) out.push({ metodo, percorso: completo, file: f, funzione: funz, quadro: t.includes("fastapi") ? "fastapi" : "flask" });
    });
  }
  return out.sort((a, b) => (a.percorso + a.metodo).localeCompare(b.percorso + b.metodo));
}

export function estrai(radice) {
  const tracciati = file(radice);
  const pagine = tracciati.filter((f) => PAGINA.test(f)).map((f) => ({ percorso: rottaNext(f, "pagina"), file: f }));
  const routeHandler = tracciati.filter((f) => ROUTE.test(f)).flatMap((f) => {
    const t = leggi(radice, f);
    const metodi = [...t.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
    const alias = [...t.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/\b(?:as\s+)?(GET|POST|PUT|PATCH|DELETE)\b/g)].map((x) => x[1]));
    return [...new Set([...metodi, ...alias])].map((metodo) => ({ metodo, percorso: rottaNext(f, "route"), file: f }));
  });
  const tabelle = new Set();
  for (const f of tracciati) {
    if (!/\.(py|sql|ts)$/.test(f) || /(^|\/)tests?\//.test(f)) continue;
    const t = leggi(radice, f);
    for (const m of t.matchAll(/__tablename__\s*=\s*["'](\w+)["']/g)) tabelle.add(m[1]);
    for (const m of t.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?\w+"?\.)?"?(\w+)"?/gi)) tabelle.add(m[1].toLowerCase());
    for (const m of t.matchAll(/(?:pgTable|sqliteTable)\(\s*["'](\w+)["']/g)) tabelle.add(m[1]);
  }
  const componenti = tracciati.filter((f) => /(^|\/)components\/.*\.(tsx|jsx)$/.test(f));
  const variabili = new Set();
  for (const f of tracciati) {
    if (!/\.(py|ts|tsx|js|mjs)$/.test(f) || /(^|\/)tests?\//.test(f)) continue;
    const t = leggi(radice, f);
    for (const m of t.matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) variabili.add(m[1]);
    for (const m of t.matchAll(/os\.(?:environ\.get|getenv|environ\[)\(?\s*["']([A-Z][A-Z0-9_]+)["']/g)) variabili.add(m[1]);
  }
  const avviatori = tracciati.filter((f) => /^(avvia|ferma)-.*\.bat$|^docker-compose\.ya?ml$|(^|\/)Dockerfile$/.test(f));
  return {
    pagine: pagine.sort((a, b) => a.percorso.localeCompare(b.percorso)),
    route_handler: routeHandler.sort((a, b) => (a.percorso + a.metodo).localeCompare(b.percorso + b.metodo)),
    endpoint_backend: endpointPython(radice, tracciati),
    tabelle: [...tabelle].sort(),
    componenti,
    variabili_ambiente: [...variabili].sort(),
    avviatori,
  };
}

// Uso diretto: node estrai.mjs <radice del repo>
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(estrai(path.resolve(process.argv[2] || ".")), null, 1));
}
