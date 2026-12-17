// NRT di sicurezza statiche: controlli sul codice tracciato, a cricchetto rispetto alla baseline.
// Non sostituiscono Gitleaks, OSV-Scanner, Semgrep e Trivy della pipeline (SEC-05..08): bloccano le regressioni
// più gravi anche dove quegli strumenti non girano.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { test } from "@playwright/test";
import { REPO, SEGRETI, cricchetto } from "./comune.mjs";

// file tracciati + nuovi non ignorati che esistono sul disco: si controlla ciò che il prossimo commit conterrebbe,
// non solo ciò che è già nel repository (un Dockerfile o un segreto nuovi non devono sfuggire ai controlli).
const tracciati = [...new Set(execFileSync("git", ["-C", REPO, "ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8", maxBuffer: 64 << 20 })
  .split("\n").filter((f) => f && fs.existsSync(path.join(REPO, f))))];
const leggi = (f) => { try { return fs.readFileSync(path.join(REPO, f), "utf8"); } catch { return ""; } };
const testo = (f) => /\.(py|ts|tsx|js|mjs|cjs|json|ya?ml|toml|env|sh|bat|ps1|txt|md|sql|cfg|ini)$|(^|\/)(Dockerfile|\.env[^/]*)$/.test(f)
  && !/(^|\/)(node_modules|tests\/nrt|tests\/agnostico)\//.test(f) && !/package-lock\.json$/.test(f);

const DOCKERFILE = tracciati.filter((f) => /(^|\/)Dockerfile$/.test(f));
const COMPOSE = tracciati.filter((f) => /(^|\/)(docker-)?compose[^/]*\.ya?ml$/.test(f) && !f.includes("tests/"));
const PACKAGE = tracciati.filter((f) => /(^|\/)package\.json$/.test(f) && !/(^|\/)(tests|packages)\//.test(f));
const REQUIREMENTS = tracciati.filter((f) => /(^|\/)requirements[^/]*\.txt$/.test(f));

test.describe("sicurezza statica", () => {
  test("nessun file .env tracciato da git", () => {
    const env = tracciati.filter((f) => /(^|\/)\.env(\.[^/]*)?$/.test(f) && !/\.example$|\.sample$|\.template$|\.docker\.example$/.test(f));
    cricchetto("sicurezza-statica", "env-tracciati", env.length === 0, env.join(", "));
  });

  for (const [nome, rx] of SEGRETI) {
    test(`nessun segreto nei file tracciati: ${nome}`, () => {
      const trovati = tracciati.filter(testo).filter((f) => rx.test(leggi(f)));
      cricchetto("sicurezza-statica", `segreti-${nome}`, trovati.length === 0, trovati.slice(0, 5).join(", "));
    });
  }

  test(".gitignore esclude i file .env", () => {
    const gi = leggi(".gitignore");
    cricchetto("sicurezza-statica", "gitignore-env", /^\s*\.env/m.test(gi) || /^\s*\*\.env/m.test(gi), "aggiungi .env* a .gitignore");
  });

  for (const p of PACKAGE) {
    const dir = path.dirname(p) === "." ? "" : path.dirname(p) + "/";
    test(`lockfile npm presente: ${p}`, () => {
      cricchetto("sicurezza-statica", `lockfile-${p}`, tracciati.includes(`${dir}package-lock.json`), "senza lockfile ogni build installa versioni diverse (INF-03)");
    });
    test(`dipendenze npm fissate: ${p}`, () => {
      const d = JSON.parse(leggi(p) || "{}");
      const lock = tracciati.includes(`${dir}package-lock.json`);
      const aperte = Object.entries({ ...d.dependencies, ...d.devDependencies }).filter(([, v]) => !lock && !/^\d+\.\d+\.\d+/.test(v) && !/^(file|workspace):/.test(v));
      cricchetto("sicurezza-statica", `npm-fissate-${p}`, aperte.length === 0, `${aperte.length} range aperti senza lockfile`);
    });
  }

  for (const r of REQUIREMENTS) {
    test(`dipendenze Python fissate con ==: ${r}`, () => {
      const righe = leggi(r).split("\n").map((x) => x.split("#")[0].trim()).filter((x) => x && !x.startsWith("-") && !x.includes("git+"));
      const aperte = righe.filter((x) => !/==/.test(x));
      cricchetto("sicurezza-statica", `pip-fissate-${r}`, aperte.length === 0, aperte.slice(0, 6).join(", "));
    });
  }

  test("installazioni senza --legacy-peer-deps", () => {
    const usi = tracciati.filter((f) => /(^|\/)(Dockerfile|[^/]*\.(sh|bat|ps1|ya?ml|json))$/.test(f) && !f.includes("tests/") && leggi(f).includes("--legacy-peer-deps"));
    cricchetto("sicurezza-statica", "legacy-peer-deps", usi.length === 0, usi.join(", "));
  });

  for (const d of DOCKERFILE) {
    test(`container senza root: ${d}`, () => {
      cricchetto("sicurezza-statica", `utente-non-root-${d}`, /^\s*USER\s+(?!root\b)\S+/m.test(leggi(d)), "aggiungi un USER non root");
    });
    test(`immagine base con tag fissato: ${d}`, () => {
      const from = [...leggi(d).matchAll(/^\s*FROM\s+(?:--platform=\S+\s+)?(\S+)/gim)].map((m) => m[1]).filter((i) => !/^\w+$/.test(i));
      const mobili = from.filter((i) => !i.includes(":") || /:latest$/.test(i));
      cricchetto("sicurezza-statica", `tag-fissato-${d}`, mobili.length === 0, mobili.join(", "));
    });
    test(`nessun avvio in modalità sviluppo: ${d}`, () => {
      const t = leggi(d);
      cricchetto("sicurezza-statica", `no-dev-${d}`, !/--reload\b|flask\s+run\s+--debug|FLASK_DEBUG=1|npm run dev|next dev/.test(t), "il container di esercizio non deve girare in modalità sviluppo");
    });
  }

  for (const c of COMPOSE) {
    test(`porte esposte solo in locale: ${c}`, () => {
      const porte = [...leggi(c).matchAll(/^\s*-?\s*\[?\s*["']?([^"'\s\]]*:\d+:\d+|\d+:\d+)["']?/gm)].map((m) => m[1]);
      const aperte = porte.filter((p) => !/^(127\.0\.0\.1|\$\{[A-Z_]+:-127\.0\.0\.1\}):/.test(p));
      cricchetto("sicurezza-statica", `porte-locali-${c}`, aperte.length === 0, aperte.join(", "));
    });
    test(`immagini del compose con tag fissato: ${c}`, () => {
      const img = [...leggi(c).matchAll(/^\s*image:\s*["']?(\S+?)["']?\s*$/gm)].map((m) => m[1]);
      const mobili = img.filter((i) => !i.includes(":") || /:(latest|pg\d+)$/.test(i));
      cricchetto("sicurezza-statica", `compose-tag-${c}`, mobili.length === 0, mobili.join(", "));
    });
  }

  test("CORS non aperto a ogni origine", () => {
    const aperti = tracciati.filter((f) => f.endsWith(".py") && !f.includes("tests/")).filter((f) => {
      const t = leggi(f);
      return /\bCORS\(\s*app\s*\)/.test(t) || /allow_origins\s*=\s*\[\s*["']\*["']\s*\]/.test(t) || /origins\s*=\s*["']\*["']/.test(t);
    });
    cricchetto("sicurezza-statica", "cors-aperto", aperti.length === 0, aperti.join(", "));
  });

  test("nessuna modalità debug nel codice di esercizio", () => {
    const debug = tracciati.filter((f) => f.endsWith(".py") && !f.includes("tests/")).filter((f) => /\.run\([^)]*debug\s*=\s*True/.test(leggi(f)));
    cricchetto("sicurezza-statica", "debug-true", debug.length === 0, debug.join(", "));
  });

  test("intestazioni di sicurezza dichiarate nel frontend (SEC-10)", () => {
    const cfg = tracciati.filter((f) => /(^|\/)next\.config\.(ts|mjs|js)$/.test(f));
    const ok = cfg.some((f) => /async\s+headers\s*\(|headers\s*:\s*async/.test(leggi(f)) && /Content-Security-Policy/i.test(leggi(f)));
    cricchetto("sicurezza-statica", "csp-next-config", ok, cfg.join(", ") || "next.config assente");
  });

  test("verifica del token nel backend (SEC-01)", () => {
    const ok = tracciati.some((f) => f.endsWith(".py") && /jwt\.decode\(|PyJWKClient|jwks/i.test(leggi(f)));
    cricchetto("sicurezza-statica", "verifica-jwt", ok, "nessuna verifica JWT trovata");
  });

  test("limiti di richieste nel backend (SEC-11)", () => {
    const ok = tracciati.some((f) => f.endsWith(".py") && /slowapi|Limiter\(|flask_limiter/.test(leggi(f)));
    cricchetto("sicurezza-statica", "rate-limit", ok, "nessun limitatore di richieste");
  });

  test("pipeline di sicurezza in CI (SEC-05..09)", () => {
    const wf = tracciati.filter((f) => f.startsWith(".github/workflows/")).map(leggi).join("\n");
    const strumenti = ["gitleaks", "osv-scanner", "semgrep", "trivy", "zap"].filter((s) => wf.toLowerCase().includes(s));
    cricchetto("sicurezza-statica", "ci-sicurezza", strumenti.length === 5, `presenti: ${strumenti.join(", ") || "nessuno"}`);
  });
});
