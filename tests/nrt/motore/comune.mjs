// MetamIA Framework — funzioni comuni delle NRT (non regressione a ogni refresh tecnologico).
//
// Baseline: ogni test confronta l'esito di oggi con quello registrato in tests/nrt/baseline/.
// Con NRT_AGGIORNA=1 i test registrano la baseline invece di confrontarla.
// Controlli «a cricchetto» (sicurezza e qualità): ciò che passava nella baseline deve continuare a passare;
// ciò che non passava è un obiettivo aperto, annotato ma non bloccante, finché non viene raggiunto.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";

export const CARTELLA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REPO = path.resolve(CARTELLA, "../..");
export const PIANO = JSON.parse(fs.readFileSync(path.join(CARTELLA, "piano.json"), "utf8"));
export const AGGIORNA = process.env.NRT_AGGIORNA === "1";
export const URL_APP = (process.env.NRT_URL || PIANO.url).replace(/\/$/, "");
export const URL_BACKEND = (process.env.NRT_BACKEND || PIANO.backend || "").replace(/\/$/, "");
/** Token della sessione NRT (accesso fatto da esegui.mjs, piano.accesso): va solo al backend, mai a host esterni. */
export const intestazioni = (base) => (base === URL_BACKEND && process.env.NRT_TOKEN ? { Authorization: `Bearer ${process.env.NRT_TOKEN}` } : {});
const BASE = path.join(CARTELLA, "baseline");

export const slug = (s) => s.replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 120) || "radice";

export function leggiBaseline(categoria, nome) {
  const f = path.join(BASE, categoria, `${slug(nome)}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : undefined;
}

export function scriviBaseline(categoria, nome, dati) {
  const f = path.join(BASE, categoria, `${slug(nome)}.json`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(dati, null, 1) + "\n");
}

/** In aggiornamento registra e termina; altrimenti restituisce la baseline (o fallisce se manca). */
export function baseline(categoria, nome, attuale) {
  if (AGGIORNA) {
    scriviBaseline(categoria, nome, attuale);
    return null;
  }
  const b = leggiBaseline(categoria, nome);
  if (b === undefined) throw new Error(`Baseline mancante (${categoria}/${slug(nome)}): registrala con «node tests/nrt/motore/esegui.mjs --aggiorna-baseline» sulla versione buona`);
  return b;
}

/** Controllo a cricchetto: superato in baseline => deve restare superato; non superato => obiettivo aperto. */
export function cricchetto(categoria, nome, superato, dettaglio) {
  if (AGGIORNA) {
    scriviBaseline(categoria, nome, { superato, dettaglio });
    return;
  }
  const b = leggiBaseline(categoria, nome);
  if (b === undefined) throw new Error(`Baseline mancante (${categoria}/${slug(nome)})`);
  if (b.superato) {
    expect(superato, `Regressione: «${nome}» passava nella baseline e ora no. ${dettaglio || ""}`).toBe(true);
  } else if (superato) {
    test.info().annotations.push({ type: "obiettivo raggiunto", description: `${nome}: ora passa, aggiorna la baseline per bloccarlo` });
  } else {
    test.info().annotations.push({ type: "obiettivo aperto", description: `${nome}: ${dettaglio || "non ancora soddisfatto"}` });
  }
}

/** Forma di un JSON: tipi e chiavi, senza i valori. Gli array prendono la forma del primo elemento. */
export function forma(v, prof = 0) {
  if (v === null) return "null";
  if (Array.isArray(v)) return v.length ? [forma(v[0], prof + 1)] : [];
  if (typeof v === "object") {
    if (prof > 6) return "object";
    return Object.fromEntries(Object.keys(v).sort().map((k) => [k, forma(v[k], prof + 1)]));
  }
  return typeof v;
}

/** Differenze di contratto: campi della baseline spariti o con tipo cambiato (i campi nuovi sono ammessi). */
export function differenzeForma(base, ora, percorso = "$") {
  const diff = [];
  if (Array.isArray(base)) {
    if (!Array.isArray(ora)) return [`${percorso}: era un array, ora ${typeof ora}`];
    if (base.length && ora.length) diff.push(...differenzeForma(base[0], ora[0], `${percorso}[0]`));
    return diff;
  }
  if (base && typeof base === "object") {
    if (!ora || typeof ora !== "object" || Array.isArray(ora)) return [`${percorso}: era un oggetto, ora ${Array.isArray(ora) ? "array" : typeof ora}`];
    for (const k of Object.keys(base)) {
      if (!(k in ora)) diff.push(`${percorso}.${k}: campo sparito`);
      else diff.push(...differenzeForma(base[k], ora[k], `${percorso}.${k}`));
    }
    return diff;
  }
  if (base !== ora && !(base === "null" || ora === "null")) diff.push(`${percorso}: tipo ${base} → ${ora}`);
  return diff;
}

export const TRACCIA_ERRORE = /Traceback \(most recent call last\)|Werkzeug Debugger|at Object\.<anonymous>|at async |node_modules\/|File "\/[^"]+\.py", line \d+/;

export const SEGRETI = [
  ["chiave OpenAI", /\bsk-(?:proj-)?[A-Za-z0-9_\-]{24,}/],
  ["chiave Anthropic", /\bsk-ant-[A-Za-z0-9_\-]{20,}/],
  ["chiave Groq", /\bgsk_[A-Za-z0-9]{20,}/],
  ["chiave Google", /\bAIza[0-9A-Za-z_\-]{35}/],
  ["chiave Tavily", /\btvly-[A-Za-z0-9]{20,}/],
  ["chiave AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["chiave privata", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["token GitHub", /\bgh[pousr]_[A-Za-z0-9]{36,}/],
  ["chiave Stripe", /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}/],
  ["service role Supabase", /service_role[^\n]{0,80}eyJ[A-Za-z0-9_\-]{20,}/],
];

/** Sostituisce {x}, <x>, [x] con i valori dati; undefined se ne manca uno. */
export function riempi(percorso, valori) {
  let ok = true;
  const out = percorso.replace(/\{(\w+)(?::\w+)?\}|<(?:\w+:)?(\w+)>|\[(?:\.\.\.)?(\w+)\]/g, (_, a, b, c) => {
    const k = a || b || c;
    if (valori[k] === undefined) { ok = false; return ""; }
    return encodeURIComponent(valori[k]);
  });
  return ok ? out : undefined;
}

export const parametrico = (p) => /\{\w+(?::\w+)?\}|<(?:\w+:)?\w+>|\[(?:\.\.\.)?\w+\]/.test(p);
