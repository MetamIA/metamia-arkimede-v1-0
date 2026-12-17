// MetamIA Framework — elenco degli endpoint GET della baseline e risoluzione dei parametri di percorso (NRT).
import fs from "node:fs";
import path from "node:path";
import { CARTELLA, PIANO, URL_APP, URL_BACKEND, intestazioni, riempi } from "./comune.mjs";

const STRUTTURA = JSON.parse(fs.readFileSync(path.join(CARTELLA, "baseline/struttura.json"), "utf8"));
const ESCLUSI = new RegExp((PIANO.api?.escludi || ["stream", "sse", "eventi", "events", "ws$"]).join("|"), "i");
export const TIMEOUT = PIANO.api?.timeout_ms || 20000;

export function endpointGet() {
  const visti = new Set();
  const out = [];
  for (const e of [...STRUTTURA.route_handler.map((r) => ({ ...r, dove: "next" })), ...STRUTTURA.endpoint_backend.map((r) => ({ ...r, dove: "backend" }))]) {
    if (e.metodo !== "GET" || e.percorso.includes("[...") || ESCLUSI.test(e.percorso)) continue;
    const norm = e.percorso.replace(/\{(\w+)(?::\w+)?\}|<(?:\w+:)?(\w+)>|\[(\w+)\]/g, ":p");
    if (visti.has(norm)) continue;
    visti.add(norm);
    const base = e.percorso.startsWith("/api") || e.dove === "next" ? URL_APP : URL_BACKEND;
    if (!base) continue;
    out.push({ ...e, base });
  }
  return out;
}

async function primoElemento(request, base, url) {
  const r = await request.get(url, { headers: intestazioni(base), timeout: TIMEOUT, failOnStatusCode: false }).catch(() => null);
  if (!r || !r.ok() || !(r.headers()["content-type"] || "").includes("json")) return undefined;
  let d = await r.json().catch(() => undefined);
  if (d && !Array.isArray(d) && typeof d === "object") d = Object.values(d).find(Array.isArray);
  return Array.isArray(d) && d.length && typeof d[0] === "object" ? d[0] : undefined;
}

/** Valori dei parametri di percorso: da piano.parametri o dal primo elemento della lista «madre». */
export async function risolviParametri(request, base, percorso) {
  const valori = {};
  const rx = /\{(\w+)(?::\w+)?\}|<(?:\w+:)?(\w+)>|\[(?:\.\.\.)?(\w+)\]/g;
  let m;
  while ((m = rx.exec(percorso))) {
    const nome = m[1] || m[2] || m[3];
    if (valori[nome] !== undefined) continue;
    const conf = PIANO.parametri?.[nome];
    if (conf?.valore !== undefined) { valori[nome] = conf.valore; continue; }
    const madre = conf?.da || riempi(percorso.slice(0, m.index).replace(/\/$/, ""), valori);
    if (!madre) return undefined;
    const el = await primoElemento(request, base, base + madre);
    if (!el) return undefined;
    const campi = [conf?.campo, nome, nome.replace(/_?id$/i, "") + "_id", "id", "uuid", "slug", "codice", "ticker", "simbolo"].filter(Boolean);
    const c = campi.find((k) => el[k] !== undefined && el[k] !== null && typeof el[k] !== "object");
    if (!c) return undefined;
    valori[nome] = el[c];
  }
  return valori;
}


const rxModello = (m) => new RegExp("^" + m.replace(/[.*+?^$()|\\]/g, "\\$&").replace(/\/\[\[?\.\.\.\w+\]\]?/g, "(?:/.*)?").replace(/\[\w+\]/g, "[^/]+") + "/?$");

/** Modello di pagina (es. /project/[id]/gantt) a cui corrisponde un percorso concreto; il percorso stesso se nessuno corrisponde. */
export function modelloPagina(url) {
  const p = url.split(/[?#]/)[0];
  const cand = STRUTTURA.pagine.map((x) => x.percorso).filter((m) => rxModello(m).test(p));
  return cand.sort((a, b) => (a.match(/\[/g) || []).length - (b.match(/\[/g) || []).length)[0] || p;
}

/** Pagine con i parametri risolti (in ordine di percorso): base per scegliere da dove partire nella navigazione. */
export async function pagineConcrete(request) {
  const out = [];
  for (const p of [...STRUTTURA.pagine].sort((a, b) => a.percorso.localeCompare(b.percorso))) {
    if (!/\[/.test(p.percorso)) { out.push(p.percorso); continue; }
    if (p.percorso.includes("[...")) continue;
    const madre = PIANO.pagine?.[p.percorso.split("/[")[0]];
    const valori = madre ? await risolviParametri(request, URL_APP, madre.api + p.percorso.slice(p.percorso.indexOf("/["))) : undefined;
    if (valori) out.push(riempi(p.percorso, valori));
  }
  return out;
}
